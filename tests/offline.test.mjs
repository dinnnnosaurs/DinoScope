import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/scheduler/task-manager/';
function environment({ offline = false, failInstall = false } = {}) {
  const handlers = {}, stores = new Map(), network = [], deleted = [];
  let claims = 0, skips = 0;
  function getStore(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const data = stores.get(name);
    return {
      async addAll(requests) {
        if (failInstall) throw new Error('Asset missing');
        for (const req of requests) data.set(req.url, new Response(`cached:${new URL(req.url).pathname}`));
      },
      async match(key) { return data.get(typeof key === 'string' ? key : key.url)?.clone(); },
      async put(key, response) { data.set(typeof key === 'string' ? key : key.url, response); },
    };
  }
  vm.runInNewContext(source, {
    URL, Request, Response, Set, Promise,
    self: { registration: { scope }, addEventListener: (type, handler) => { handlers[type] = handler; }, clients: { claim: async () => { claims++; } }, skipWaiting: async () => { skips++; } },
    caches: { open: async name => getStore(name), keys: async () => [...stores.keys()], delete: async name => { deleted.push(name); return stores.delete(name); } },
    fetch: async request => { network.push(request.url); if (offline) throw new Error('Network unavailable'); return new Response('network response'); },
  });
  async function lifecycle(type) { let pending; handlers[type]({ waitUntil(p) { pending = p; } }); await pending; }
  async function request(url, options = {}) {
    let response; const pending = [];
    handlers.fetch({ request: { url, method: 'GET', mode: 'cors', ...options }, respondWith(p) { response = p; }, waitUntil(p) { pending.push(p); } });
    const resolved = await response; await Promise.all(pending); return resolved;
  }
  async function message(data, url) { let pending; handlers.message({ data, source: { url }, waitUntil(p) { pending = p; } }); await pending; }
  return { stores, deleted, network, lifecycle, request, message, claims: () => claims, skips: () => skips };
}

test('the complete app shell can reload with its server unavailable', async () => {
  const env = environment({ offline: true });
  await env.lifecycle('install'); await env.lifecycle('activate');
  const page = await env.request(scope + '?desktop=true', { mode: 'navigate' });
  assert.match(await page.text(), /task-manager\/index.html$/);
  for (const asset of ['app.js', 'desktop.js', 'model.js', 'styles.css', 'manifest.webmanifest', 'icons/icon-512.png']) {
    const response = await env.request(scope + asset);
    assert.equal(response.status, 200); assert.match(await response.text(), /cached:/);
  }
  assert.equal(env.network.length, 0); assert.equal(env.claims(), 1);
});
test('the worker leaves other sites, sibling pages, POST requests, and unknown files untouched', async () => {
  const env = environment(); await env.lifecycle('install');
  for (const [url, options] of [
    ['https://other.test/app.js', {}], ['https://example.test/scheduler/index.html', { mode: 'navigate' }],
    [scope + 'private-data.json', {}], [scope + 'app.js', { method: 'POST' }],
  ]) assert.equal(await env.request(url, options), undefined);
  assert.equal(env.network.length, 0);
});
test('updates remove only old caches owned by this app', async () => {
  const env = environment(); await env.lifecycle('install');
  const ownedOld='kampus-kos-shell-'+encodeURIComponent(new URL(scope).pathname)+'-old';
  const otherScope='kampus-kos-shell-'+encodeURIComponent('/other-app/')+'-old';
  env.stores.set('scheduler-data', new Map()); env.stores.set('other-app-cache', new Map()); env.stores.set(ownedOld, new Map()); env.stores.set(otherScope,new Map());
  await env.lifecycle('activate');
  assert.deepEqual(env.deleted, [ownedOld]); assert(env.stores.has(otherScope));
  assert(env.stores.has('scheduler-data')); assert(env.stores.has('other-app-cache'));
});
test('an incomplete offline download cannot replace the previously installed version', async () => {
  const env = environment({ failInstall: true }); env.stores.set('kampus-kos-shell-working', new Map());
  await assert.rejects(env.lifecycle('install'), /Asset missing/);
  assert.deepEqual([...env.stores.keys()], ['kampus-kos-shell-working']); assert.equal(env.skips(), 0);
});
test('updates activate only on an explicit message from a page within this app', async () => {
  const env = environment();
  await env.message({ type: 'ACTIVATE_UPDATE' }, 'https://other.test/app');
  await env.message({ type: 'ACTIVATE_UPDATE' }, 'https://example.test/scheduler/');
  await env.message({ type: 'OTHER' }, scope);
  assert.equal(env.skips(), 0);
  await env.message({ type: 'ACTIVATE_UPDATE' }, scope + '#tasks'); assert.equal(env.skips(), 1);
});
test('the install manifest stays within the app scope and references real PNG icons', async () => {
  const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.display, 'standalone'); assert.equal(manifest.id, './'); assert.equal(manifest.scope, './');
  for (const item of manifest.icons) {
    const bytes = await readFile(new URL('../' + item.src.replace('./', ''), import.meta.url));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20), item.sizes);
  }
  assert(manifest.shortcuts.every(s => new URL(s.url, scope).pathname.startsWith(new URL(scope).pathname)));
});
