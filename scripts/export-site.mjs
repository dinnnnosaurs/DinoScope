import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { siteAssets } from './site-assets.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'dist');
for(const name of [...siteAssets,'sw.js']) {
  const destination=path.join(target,name);
  await mkdir(path.dirname(destination),{recursive:true});
  await copyFile(path.join(root,name),destination);
}
console.log(`Static site exported: ${siteAssets.length+1} application files.`);
