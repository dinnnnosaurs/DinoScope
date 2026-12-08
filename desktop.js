// The desktop app uses the browser's installation and sandbox; no native code is loaded.
export function createDesktopController({ notify = () => {} } = {}) {
  let promptEvent = null;
  let registration = null;
  let ready = false;
  let failed = false;
  let started = false;
  let updateRequested = false;
  let reloading = false;
  let updateDismissed = false;
  const watchedRegistrations = new WeakSet();
  const nativeHost=Boolean(window.chrome?.webview&&new URLSearchParams(location.search).get('native')==='1');
  const standalone = matchMedia('(display-mode: standalone)');
  let installed = standalone.matches || nativeHost;
  const dialog = () => document.querySelector('#desktop-dialog');

  function statusText() {
    if (ready) return 'Siap dipakai tanpa internet';
    if (!navigator.onLine) return 'Sambungkan internet untuk menyiapkan aplikasi';
    if (failed) return 'Persiapan offline belum selesai. Coba periksa kembali.';
    return 'Menyiapkan penggunaan tanpa internet…';
  }
  function refreshUI() {
    document.querySelectorAll('[data-desktop-label]').forEach(el => { el.textContent = installed ? 'Aplikasi desktop' : 'Pasang aplikasi'; });
    document.querySelectorAll('[data-desktop-offline]').forEach(el => { el.hidden = navigator.onLine; });
    const status = document.querySelector('#desktop-readiness');
    if (status) { status.textContent = statusText(); status.classList.toggle('ready', ready); }
    const nativeButton = document.querySelector('[data-desktop-action="native-install"]');
    if (nativeButton) { nativeButton.hidden = installed || !promptEvent; nativeButton.disabled = !ready; }
    const instructions = document.querySelector('#desktop-manual-install');
    if (instructions) instructions.hidden = installed || Boolean(promptEvent);
    const update = document.querySelector('#desktop-update');
    if (update) {
      update.hidden = !registration?.waiting || updateDismissed;
      if (!update.hidden) update.innerHTML = '<span><strong>Pembaruan siap</strong><small>Simpan pekerjaanmu sebelum memperbarui.</small></span><button class="btn primary small" data-desktop-action="apply-update">Perbarui</button><button class="icon-btn" data-desktop-action="dismiss-update" aria-label="Ingatkan nanti">×</button>';
    }
  }
  function showDialog() {
    const d = dialog();
    if (!d) return;
    d.innerHTML = `<div class="dialog-head"><h2 id="desktop-dialog-title">${installed ? 'Aplikasi desktop' : 'Pasang di desktop'}</h2><button class="icon-btn" data-close="desktop-dialog" aria-label="Tutup">×</button></div><div class="dialog-body"><div class="desktop-intro"><img src="./icons/icon-192.png" alt="" width="56" height="56"><div><h3>DinoScope</h3><p>Dinosaurus Boleh Punah, Rencanamu Jangan</p></div></div><p class="desktop-lead">${installed ? 'Aplikasi sedang dibuka dalam jendelanya sendiri. Kamu bisa membukanya lagi dari ikon aplikasi.' : 'Buka dari ikon aplikasi dengan jendela sendiri, seperti aplikasi desktop lainnya.'}</p><div class="desktop-readiness" id="desktop-readiness" role="status"></div><ul class="desktop-benefits"><li>Tugas, catatan, dan keuangan tetap tersimpan di perangkat ini.</li><li>Bisa digunakan tanpa internet setelah status di atas menyatakan siap.</li><li>Ekspor cadangan tetap tersedia di Pengaturan & cadangan.</li></ul><div id="desktop-manual-install" class="desktop-instructions"><strong>Pasang melalui Chrome atau Edge</strong><ol><li>Buka aplikasi ini dengan Chrome atau Microsoft Edge.</li><li>Klik ikon pemasangan di sebelah kanan bilah alamat browser.</li><li>Pilih <b>Instal / Install</b>, lalu buka dari ikon aplikasi.</li></ol><p>Nama menu dapat berbeda sesuai bahasa browser. Jika ikon belum muncul, buka menu browser dan cari pilihan untuk memasang halaman sebagai aplikasi.</p></div>${!nativeHost?'<div class="desktop-windows"><h3>Dynamic Island untuk Windows</h3><p>Ingin widget yang melayang di atas aplikasi lain? Gunakan paket Windows 64-bit.</p><a class="btn primary" href="https://github.com/dinnnnosaurs/DinoScope/releases/latest/download/DinoScope-Windows-x64.zip" target="_blank" rel="noopener">Unduh Windows (.zip)</a><small>Ekstrak seluruh ZIP, lalu buka DinoScopeIsland.exe. Paket belum ditandatangani digital; sumber dan SHA-256 tersedia pada halaman rilis.</small></div>':''}<p class="hint">Pemasangan menggunakan fasilitas browser. Tidak diperlukan izin administrator, kamera, mikrofon, atau akses ke seluruh berkas komputer. Pembaruan disediakan dari alamat aplikasi yang sama.</p></div><div class="dialog-foot"><button class="btn" data-desktop-action="check-update">Periksa kembali</button><button class="btn primary" data-desktop-action="native-install" hidden>Pasang sekarang</button><button class="btn" data-close="desktop-dialog">Tutup</button></div>`;
    refreshUI();
    if (!d.open) d.showModal();
  }
  function watchInstalling(worker) {
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') { updateDismissed = false; refreshUI(); }
      if (worker.state === 'redundant' && !ready) { failed = true; refreshUI(); }
    });
  }
  function watchRegistration(current) {
    if (watchedRegistrations.has(current)) return;
    watchedRegistrations.add(current);
    watchInstalling(current.installing);
    current.addEventListener('updatefound', () => watchInstalling(current.installing));
  }
  async function start() {
    if (started) return;
    started = true;
    if(nativeHost){ready=true;refreshUI();return;}
    if (!('serviceWorker' in navigator) || !window.isSecureContext) { failed = true; refreshUI(); return; }
    try {
      const expectedScope = new URL('./', location.href).href;
      const existing = await navigator.serviceWorker.getRegistration('./');
      if (existing?.scope === expectedScope && existing.active) {
        registration = existing;
        ready = true;
        watchRegistration(existing);
        refreshUI();
      }
      registration = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
      watchRegistration(registration);
      refreshUI();
      const activeRegistration = await navigator.serviceWorker.ready;
      if (activeRegistration.scope === registration.scope) { ready = true; failed = false; refreshUI(); }
    } catch { failed = true; refreshUI(); }
  }
  async function checkUpdate() {
    if(nativeHost){notify('Versi Windows diperbarui dengan paket baru dari repositori DinoScope.');return;}
    if (!navigator.onLine) { notify('Sambungkan internet untuk memeriksa pembaruan. Aplikasi yang sudah siap offline tetap bisa dipakai.'); return; }
    if (!registration) { started = false; start(); return; }
    try { await registration.update(); refreshUI(); notify(registration.waiting ? 'Pembaruan siap. Simpan pekerjaan sebelum memperbarui.' : 'Pemeriksaan selesai. Pembaruan akan ditampilkan ketika siap.'); }
    catch { failed = !ready; refreshUI(); notify('Pembaruan belum dapat diperiksa. Coba lagi saat koneksi tersedia.'); }
  }
  async function install() {
    if (!promptEvent || !ready) { showDialog(); return; }
    const pending = promptEvent;
    promptEvent = null;
    dialog()?.close();
    try {
      await pending.prompt();
      const choice = await pending.userChoice;
      if (choice.outcome === 'dismissed') notify('Pemasangan dibatalkan. Kamu tetap bisa memakai aplikasi di browser.');
    } catch { notify('Gunakan ikon pemasangan pada bilah alamat Chrome atau Edge.'); }
    refreshUI();
  }
  function applyUpdate() {
    if (!registration?.waiting) return;
    const editorOpen = document.querySelector('dialog[open]:not(#desktop-dialog)') || document.body.classList.contains('material-uploading');
    const shoppingDraft = document.querySelector('#shop-title')?.value.trim() || document.querySelector('#shop-quantity')?.value.trim() || Number(document.querySelector('#shop-amount')?.value || 0);
    if (editorOpen || shoppingDraft) { notify('Simpan atau batalkan suntingan yang masih terbuka, lalu tekan Perbarui lagi.'); return; }
    updateRequested = true;
    dialog()?.close();
    registration.waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; refreshUI(); });
  window.addEventListener('appinstalled', () => { installed = true; promptEvent = null; refreshUI(); notify('DinoScope sudah terpasang. Buka kembali melalui ikon aplikasi.'); });
  standalone.addEventListener('change', event => { installed = event.matches; refreshUI(); });
  window.addEventListener('online', refreshUI);
  window.addEventListener('offline', refreshUI);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested && !reloading) { reloading = true; location.reload(); }
    else refreshUI();
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-desktop-action]');
    if (!button) return;
    event.preventDefault();
    const action = button.dataset.desktopAction;
    if (action === 'install') showDialog();
    if (action === 'native-install') install();
    if (action === 'check-update') checkUpdate();
    if (action === 'apply-update') applyUpdate();
    if (action === 'dismiss-update') { updateDismissed = true; refreshUI(); }
  });
  return { start, refreshUI };
}
