import { createNotesController } from './notes.js';
import { createBackupArchive, parseBackupFile, rekeyImportedMaterials, writeMaterials, deleteMaterials, MAX_ARCHIVE_SIZE } from './material-store.js';
import { DEFAULT_DURATIONS, validateDurations, freshTimer } from './timer-model.js';
import { createIslandController } from './island.js';
import { createDesktopController } from './desktop.js';
import { STATUSES, PRIORITIES, COLORS, uid, todayISO, offsetDate, createInitialState, validateState, createBackup, parseBackup, filteredTasks, removeSamples, billDue, billPaid, financeSummary, taskProgressSummary } from './model.js';

const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = value => JSON.parse(JSON.stringify(value));
const STORAGE = 'kampus-kos:workspace:v1', TIMER_STORAGE = 'kampus-kos:timer:v1', TIMER_SETTINGS = 'dinoscope:timer-durations:v1';
const TAGLINE = 'Dinosaurus Boleh Punah, Rencanamu Jangan';
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const PATHS = {
  desktop: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-5 0h10m-5-14v5m-2-2 2 2 2-2"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
  tasks: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="m7 9 1 1 2-2m-3 7 1 1 2-2m3-5h4m-4 6h4M8 2v4m8-4v4"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16M6 8v4m6-4v7m6-7v2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-13 4h.01m4 0h.01m4 0h.01"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8m-8 4h5"/>',
  wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8H5a2 2 0 0 1 0-4"/><path d="M21 12h-6v5h6m-3-2.5h.01"/>',
  bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 7h6m-6 4h6m-6 4h3"/>',
  shopping: '<path d="M3 3h2l3 12h10l3-9H6m2 9-1 3h12"/><circle cx="9" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2M9 2h6m-3 0v4m6 1 2-2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  flag: '<path d="M4 22V3c5-4 10 4 16 0v12c-6 4-11-4-16 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  settings: '<path d="M12 3 9 5H5v4l-2 3 2 3v4h4l3 2 3-2h4v-4l2-3-2-3V5h-4z"/><circle cx="12" cy="12" r="3"/>',
  export: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  import: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  edit: '<path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14z"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  book: '<path d="M12 5C8 2 4 3 2 4v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-2-7-2-10 1zm0 0v15"/>',
  spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="2.5"/>',
  cloud: '<path d="M7 18H5a4 4 0 0 1-1-8 7 7 0 0 1 13-2 5 5 0 0 1 2 10h-2m-8-2 3 3 5-6"/>',
  pause: '<path d="M8 5v14m8-14v14"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] || PATHS.tasks}</svg>`;
const money = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const localDate = iso => new Date(`${iso}T12:00:00`);
const dateLabel = (iso, full = false) => iso ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: full ? 'long' : 'short', ...(full ? { year: 'numeric' } : {}) }).format(localDate(iso)) : 'Tanpa tenggat';
const monthLabel = month => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(localDate(`${month}-01`));
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const statusPill = status => `<span class="pill ${STATUSES[status].color}"><span class="status-dot"></span>${STATUSES[status].label}</span>`;
const priorityPill = priority => `<span class="pill ${PRIORITIES[priority].color}">${icon('flag')}${PRIORITIES[priority].label}</span>`;
const projectTag = id => { const p = state.projects.find(x => x.id === id); return p ? `<span class="tag ${p.color}">${esc(p.name)}</span>` : '<span class="tag gray">Tanpa proyek</span>'; };
const options = (items, selected) => Object.entries(items).map(([value, item]) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(item.label || item)}</option>`).join('');
const empty = (title, desc, action = '', label = '', glyph = 'book') => `<div class="empty-state">${icon(glyph)}<h3>${title}</h3><p>${desc}</p>${action ? `<button class="btn primary" data-action="${action}">${icon('plus')}${label}</button>` : ''}</div>`;

let state, saveMode = 'local', corruptRaw = '', toastTimeout, undoAction = null;
try {
  const raw = localStorage.getItem(STORAGE);
  if (raw) { try { state = validateState(JSON.parse(raw)); if(JSON.parse(raw).schemaVersion===1)localStorage.setItem(STORAGE,JSON.stringify(state)); } catch { corruptRaw = raw; saveMode = 'recovery'; } }
  if (!state) { state = createInitialState(); if (!corruptRaw) localStorage.setItem(STORAGE, JSON.stringify(state)); }
} catch { state ||= createInitialState(); saveMode = 'temporary'; }
const allowedScopes = ['home', 'tasks', 'today', 'important', 'completed', 'schedule', 'notes', 'finance', 'bills', 'shopping', 'focus'];
const sidebarMedia=matchMedia('(max-width:760px)');
const desktop = createDesktopController({notify: message => toast(message)});
const island=createIslandController({
  notify:message=>toast(message),
  state:()=>state,
  timer:()=>({text:timerText(),seconds:timerSeconds(),duration:timer.duration,phase:timer.phase,running:timer.running}),
  completeTask:id=>updateTaskStatus(id,'done'),openTask:taskDialog,openClass:classDialog,openNote:noteDialog,
  openTransaction:transactionDialog,payBill,phase:changePhase,toggleTimer,resetTimer,editTimer:timerSettingsDialog,workspace:openWorkspace,
  navigate:scope=>{if(allowedScopes.includes(scope)){if($('dialog[open]'))toast('Simpan dan tutup suntingan sebelum berpindah halaman.');else setScope(scope);}},
  buyItem:id=>commit(s=>{const item=s.shopping.find(x=>x.id===id);if(item){item.checked=true;item.sample=false;}}),
  quickShopping:item=>commit(s=>{s.shopping.unshift(item);},'Barang ditambahkan.'),
  quickTask:title=>commit(s=>{const stamp=new Date().toISOString();s.tasks.unshift({id:uid(),title,description:'',projectId:'',status:'todo',priority:'medium',due:todayISO(),assignee:'Saya',subtasks:[],createdAt:stamp,updatedAt:stamp,completedAt:'',sample:false});},'Tugas ditambahkan.')
});

const ui = { scope: 'home', view: 'board', query: '', project: '', status: '', priority: '', sort: 'due', month: todayISO().slice(0, 7), calendarMonth: todayISO().slice(0, 7), taskMonth: todayISO().slice(0, 7), calendarDay: '', draftSubs: [], notePreview: false };
const notes = createNotesController({state:()=>state,commit,toast,confirm:confirmAction,icon,navigate:setScope,refresh:renderMain,workspace:openWorkspace,storageMode:()=>saveMode});
function routeFromHash() { let hash='';try{hash=decodeURIComponent(location.hash.slice(1));}catch{return 'home';}return allowedScopes.includes(hash) || (hash.startsWith('project:') && state.projects.some(p => p.id === hash.slice(8))) ? hash : 'home'; }
try { ui.scope = routeFromHash(); const v = localStorage.getItem('kampus-kos:view'); if (['board', 'list', 'calendar'].includes(v)) ui.view = v; } catch { /* Browser storage can be disabled. */ }
let durations={...DEFAULT_DURATIONS};
let timerTickTimeout;
try{const saved=localStorage.getItem(TIMER_SETTINGS);if(saved)durations=validateDurations(JSON.parse(saved));}catch{}
const timerDefault = phase => freshTimer(phase,durations,uid());
let timer = timerDefault('focus');
try {
  const saved = JSON.parse(localStorage.getItem(TIMER_STORAGE));
  if (saved && ['focus', 'short', 'long'].includes(saved.phase) && typeof saved.id === 'string' && saved.id.length < 120 && Number.isInteger(saved.duration) && saved.duration > 0 && saved.duration <= 10800 && Number.isFinite(saved.remaining) && saved.remaining >= 0 && saved.remaining <= saved.duration && Number.isFinite(saved.endAt) && typeof saved.running === 'boolean') timer = { ...saved, taskId: typeof saved.taskId === 'string' ? saved.taskId : '' };
} catch { /* A damaged timer never affects workspace data. */ }

function commit(change, message = '') {
  if (saveMode === 'recovery') { toast('Data lama belum bisa dibaca. Unduh data lama atau buat ruang baru melalui Pengaturan.'); return false; }
  try {
    let base = state;
    if (saveMode === 'local') {
      const raw = localStorage.getItem(STORAGE);
      if (raw) base = validateState(JSON.parse(raw));
    }
    const next = clone(base);
    change(next);
    next.updatedAt = new Date().toISOString();
    const valid = validateState(next);
    if (saveMode === 'local') localStorage.setItem(STORAGE, JSON.stringify(valid));
    state = valid;
    if (ui.scope.startsWith('project:') && !state.projects.some(p => p.id === ui.scope.slice(8))) ui.scope = 'tasks';
    render();
    if (message) toast(message);
    return true;
  } catch (error) {
    toast(error?.name === 'QuotaExceededError' ? 'Penyimpanan penuh. Ekspor data sebelum melanjutkan.' : `Perubahan belum tersimpan. ${error.message || 'Coba ekspor cadangan.'}`);
    return false;
  }
}
function toast(message, undo = null) {
  clearTimeout(toastTimeout); undoAction = undo;
  $('#toast-region').innerHTML = `<div class="toast"><span>${esc(message)}</span>${undo ? '<button id="undo-toast">Urungkan</button>' : ''}<button class="icon-btn" data-action="close-toast" aria-label="Tutup pemberitahuan">${icon('close')}</button></div>`;
  toastTimeout = setTimeout(() => { $('#toast-region').innerHTML = ''; undoAction = null; }, undo ? 12000 : 6500);
}
function download(name, content, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function exportData() {try{const backup=await createBackupArchive(state,durations);download(`dinoscope-${todayISO()}-${Date.now().toString().slice(-5)}.dinoscope`,backup,'application/octet-stream');toast('Cadangan lengkap, termasuk berkas materi, sudah diunduh.');return true;}catch(error){toast(`Cadangan belum dibuat. ${error.message}`);return false;}}
function confirmAction(title, text, label = 'Lanjutkan', danger = false) {
  const d = $('#confirm-dialog');
  d.innerHTML = `<form method="dialog"><div class="dialog-head"><h2 id="confirm-dialog-title">${esc(title)}</h2><button class="icon-btn" value="cancel" aria-label="Tutup">${icon('close')}</button></div><div class="dialog-body"><p>${esc(text)}</p></div><div class="dialog-foot"><button class="btn" value="cancel" autofocus>Batal</button><button class="btn ${danger ? 'danger' : 'primary'}" value="confirm">${esc(label)}</button></div></form>`;
  d.returnValue = ''; d.showModal();
  return new Promise(resolve => d.addEventListener('close', () => resolve(d.returnValue === 'confirm'), { once: true }));
}
function closeDialog(id) { $(`#${id}`)?.close(); }
function setScope(scope) {
  ui.scope = scope; ui.query = ''; ui.project = ''; ui.status = ''; ui.priority = ''; ui.calendarDay = '';
  history.replaceState(null, '', `#${scope}`);
  document.body.classList.remove('sidebar-open'); $('#sidebar-backdrop').hidden = true;
  render(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function samplePresent() { return ['tasks', 'projects', 'notes', 'classes', 'bills', 'transactions', 'shopping'].some(key => state[key].some(x => x.sample)); }
const scopeInfo = () => {
  const data = {
    home: ['Beranda', TAGLINE, 'home'],
    tasks: ['Semua tugas', 'Dari tugas kecil sampai proyek besar, atur satu per satu.', 'tasks'],
    today: ['Hari ini', 'Tugas hari ini dan tugas yang sudah melewati tenggat.', 'sun'],
    important: ['Prioritas utama', 'Dahulukan tugas dengan prioritas tinggi dan mendesak.', 'flag'],
    completed: ['Tugas selesai', 'Lihat kembali hal-hal yang sudah kamu tuntaskan.', 'check'],
    schedule: ['Jadwal mingguan', 'Kenali ritme mingguanmu. Sisakan ruang untuk istirahat.', 'calendar'],
    notes: ['Catatan', 'Kelompokkan catatan, dokumen, dan bahan bacaan berdasarkan judul.', 'note'],
    finance: ['Keuangan', 'Catat aliran uang, supaya akhir bulan lebih tenang.', 'wallet'],
    bills: ['Tagihan', 'Sewa, listrik, internet. Semua jatuh tempo dalam satu tempat.', 'bill'],
    shopping: ['Daftar belanja', 'Beli yang dibutuhkan, cek yang sudah didapatkan.', 'shopping'],
    focus: ['Waktunya fokus', 'Satu tugas. Satu sesi. Sedikit lebih dekat ke selesai.', 'timer'],
  };
  if (ui.scope.startsWith('project:')) { const p = state.projects.find(p => p.id === ui.scope.slice(8)); return [p?.name || 'Proyek', p?.description || 'Kelompokkan pekerjaan dan pantau perkembangannya.', 'book']; }
  return data[ui.scope] || data.home;
};
function navItem(scope, title, glyph, count = '') { return `<button class="nav-item ${ui.scope === scope ? 'active' : ''}" data-nav="${scope}" ${ui.scope === scope ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${title}</span>${count !== '' ? `<span class="nav-count">${count}</span>` : ''}</button>`; }
function syncSidebarAccess(){const sidebar=$('.sidebar');if(!sidebar)return;if(!sidebarMedia.matches){document.body.classList.remove('sidebar-open');$('#sidebar-backdrop').hidden=true;}const closed=sidebarMedia.matches&&!document.body.classList.contains('sidebar-open');sidebar.inert=closed;$('.mobile-menu')?.setAttribute('aria-expanded',String(sidebarMedia.matches&&!closed));}
function render() {
  const todayCount = state.tasks.filter(t => t.status !== 'done' && t.due && t.due <= todayISO()).length;
  const taskCount = state.tasks.filter(t => t.status !== 'done').length;
  const info = scopeInfo();
  $('#app').innerHTML = `<aside class="sidebar" id="main-navigation" aria-label="Navigasi utama"><div class="brand"><span class="brand-mark"><img src="./icons/icon-192.png" alt="" width="48" height="48"></span><div><div class="brand-name">DinoScope<span class="sr-only"> · ruang kerja pribadi</span></div><div class="brand-sub">${TAGLINE}</div></div></div><button class="workspace-button" data-action="settings"><span class="workspace-mini">✦</span><span>${esc(state.workspace)}</span>${icon('down')}</button><nav class="sidebar-scroll"><div class="nav-label">Ruang kerjamu</div>${navItem('home','Beranda','home')}${navItem('tasks','Semua tugas','tasks',taskCount || '')}${navItem('today','Hari ini','sun',todayCount || '')}${navItem('schedule','Jadwal mingguan','calendar')}${navItem('notes','Catatan','note')}<div class="nav-label project-label">Keuangan &amp; kebutuhan</div>${navItem('finance','Keuangan','wallet')}${navItem('bills','Tagihan','bill')}${navItem('shopping','Daftar belanja','shopping')}${navItem('focus','Timer fokus','timer')}<div class="nav-label project-label">Proyek<button class="icon-btn" data-action="new-project" aria-label="Tambah proyek">${icon('plus')}</button></div>${state.projects.map(p => `<button class="nav-item ${ui.scope === `project:${p.id}` ? 'active' : ''}" data-nav="project:${esc(p.id)}"><span class="project-dot ${p.color}"></span><span class="project-nav-name">${esc(p.name)}</span><span class="nav-count">${state.tasks.filter(t => t.projectId === p.id && t.status !== 'done').length || ''}</span></button>`).join('')}</nav><div class="sidebar-footer"><button class="nav-item" data-action="open-island">${icon('spark')}<span>Dynamic Island</span></button><button class="nav-item" data-desktop-action="install">${icon('desktop')}<span data-desktop-label>Pasang aplikasi</span></button><div class="desktop-network" data-desktop-offline hidden>Tanpa koneksi internet</div><button class="nav-item" data-action="settings">${icon('settings')}<span>Pengaturan & cadangan</span></button><div class="save-state">${icon(saveMode === 'local' ? 'check' : 'help')}<span>${saveMode === 'local' ? 'Tersimpan di browser ini' : saveMode === 'temporary' ? 'Mode sementara' : 'Data lama perlu dipulihkan'}</span></div></div></aside><div class="shell"><header class="topbar"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Buka navigasi" aria-controls="main-navigation" aria-expanded="false">${icon('menu')}</button><div class="breadcrumb"><span>${esc(state.workspace)}</span>${icon('chevron')}<b>${esc(info[0])}</b></div><label class="search">${icon('search')}<input id="global-search" type="search" aria-label="Cari di ruang kerja" placeholder="Cari sesuatu…" value="${esc(ui.query)}" maxlength="200"><kbd>/</kbd></label><div class="top-actions"><button class="icon-btn" data-action="export" aria-label="Ekspor cadangan data" title="Ekspor data">${icon('export')}</button><button class="icon-btn" data-action="help" aria-label="Bantuan">${icon('help')}</button><button class="avatar" data-action="settings" aria-label="Pengaturan ruang kerja">${esc(initials(state.workspace))}</button></div></header><main id="main" tabindex="-1"></main></div>`;
  syncSidebarAccess();renderMain();desktop.refreshUI();
}
function headerActions() {
  if(ui.scope==='notes')return notes.actions();
  if (ui.scope === 'home') return `<button class="btn" data-desktop-action="install">${icon('desktop')}<span data-desktop-label>Pasang aplikasi</span></button><button class="btn primary" data-action="new-task">${icon('plus')}Tugas baru</button>`;
  if (['home','tasks','today','important','completed'].includes(ui.scope) || ui.scope.startsWith('project:')) return `${ui.scope.startsWith('project:') ? `<button class="btn" data-action="edit-project">${icon('settings')}Proyek</button>` : ''}<button class="btn primary" data-action="new-task">${icon('plus')}Tugas baru</button>`;
  const map = { schedule: ['new-class','Jadwal baru'], notes: ['new-note','Catatan baru'], finance: ['new-transaction','Catat transaksi'], bills: ['new-bill','Tagihan baru'] };
  return map[ui.scope] ? `<button class="btn primary" data-action="${map[ui.scope][0]}">${icon('plus')}${map[ui.scope][1]}</button>` : '';
}
function renderMain() {
  const [title, desc, glyph] = scopeInfo();
  const date = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  $('#main').innerHTML = `<div class="page-header"><div>${ui.scope === 'home' ? `<div class="eyebrow">${esc(date)}</div>` : ''}<h1>${ui.scope === 'home' ? 'Halo, selamat datang' : icon(glyph) + esc(title)}</h1><p class="page-desc">${esc(desc)}</p></div><div class="page-actions">${headerActions()}</div></div>${saveMode !== 'local' ? `<div class="storage-banner">${icon('help')}<span>${saveMode === 'temporary' ? 'Browser tidak mengizinkan penyimpanan. Perubahan hanya tersimpan selama halaman terbuka. Ekspor untuk membuat cadangan.' : 'Data lama belum dapat dibaca dan tidak ditimpa. Buka Pengaturan untuk mengunduh data lama atau membuat ruang baru.'}</span><button data-action="settings">Pengaturan</button></div>` : ''}${samplePresent() ? '<div class="sample-banner">' + icon('spark') + '<span>Ini ruang contoh. Coba fiturnya, lalu isi dengan rencanamu sendiri.</span><button data-action="remove-samples">Hapus contoh</button></div>' : ''}<section id="view-body" aria-label="${esc(title)}"></section>`;
  renderContent();
}
function renderContent() {
  const scope = ui.scope;
  const views = { home: homeView, schedule: scheduleView, notes: notesView, finance: financeView, bills: billsView, shopping: shoppingView, focus: focusView };
  $('#view-body').innerHTML = views[scope] ? views[scope]() : tasksView();
  updateTimerDisplay();island.refresh();
}
function metric(label, value, foot, glyph, color = '', currency = false) { return `<div class="metric metric-${color || 'violet'}"><div class="metric-top"><span class="metric-icon ${color}">${icon(glyph)}</span>${label}</div><div class="metric-value ${currency ? 'money' : ''}">${value}</div><div class="metric-foot">${foot}</div></div>`; }
function budgetPanel() {
  const summary = financeSummary(state, todayISO().slice(0,7));
  const budget = state.monthlyBudget;
  return `<div class="panel"><div class="panel-head"><h2>${icon('wallet')}Anggaran bulan ini</h2><button class="text-btn" data-nav="finance">Lihat detail</button></div><div class="panel-body"><div class="budget-amount"><strong>${money(summary.expense)}</strong><span> / ${money(budget)}</span></div><progress max="${budget || 1}" value="${Math.min(summary.expense, budget || 1)}" aria-label="Anggaran terpakai"></progress><div class="budget-detail"><span>${budget ? Math.round(summary.expense / budget * 100) + '% terpakai' : 'Anggaran belum diatur'}</span><span>${budget >= summary.expense ? 'Sisa ' + money(budget - summary.expense) : 'Melebihi ' + money(summary.expense - budget)}</span></div></div><div class="focus-mini"><span class="focus-mini-icon">${icon('timer')}</span><div><h3>Ruang untuk fokus</h3><p>25 menit untuk satu hal penting.</p></div><button class="btn" data-nav="focus">Mulai fokus</button></div></div>`;
}
function taskPreview(t) { return `<div class="task-preview"><button class="check-btn ${t.status === 'done' ? 'done' : ''}" data-toggle-task="${esc(t.id)}" aria-label="${t.status === 'done' ? 'Buka kembali' : 'Selesaikan'} ${esc(t.title)}">${t.status === 'done' ? icon('check') : ''}</button><div class="task-preview-content"><button class="task-link" data-task="${esc(t.id)}">${esc(t.title)}</button><div class="task-preview-meta">${projectTag(t.projectId)}${statusPill(t.status)}</div></div><span class="mini-due ${t.due && t.due < todayISO() && t.status !== 'done' ? 'overdue' : ''}">${t.due === todayISO() ? 'Hari ini' : dateLabel(t.due)}</span></div>`; }
function homeView() {
  const today = todayISO(), day = (new Date().getDay() || 7);
  const active = filteredTasks(state, { scope:'tasks', sort:'due' }).filter(t => t.status !== 'done');
  const todayTasks = active.filter(t => t.due && t.due <= today);
  const classes = state.classes.filter(c => c.day === day).sort((a,b)=>a.start.localeCompare(b.start));
  const sum = financeSummary(state, today.slice(0,7));
  const unpaid = state.bills.filter(b => !billPaid(state,b.id,today.slice(0,7)));
  return `<div class="welcome-card"><div class="welcome-text"><div class="tag">DINOSCOPE</div><h2>${TAGLINE}</h2><p>Tugas, jadwal, keuangan, dan catatan dalam satu ruang.</p></div><div class="desk-art" aria-hidden="true"><div class="art-orbit"></div><img class="hero-dino" src="./icons/icon-512.png" alt="" width="145" height="145"><div class="art-note">${icon('check')}</div><div class="art-spark">${icon('spark')}</div><div class="art-dot"></div></div></div><div class="metrics">${metric('Perlu dikerjakan', active.length, `${todayTasks.length} perlu perhatian hari ini`, 'tasks')}${metric('Agenda hari ini', classes.length, classes.length ? 'Cek waktu dan lokasimu' : 'Ada ruang untuk belajar mandiri', 'calendar', 'blue')}${metric('Arus kas bulan ini', money(sum.balance), 'Pemasukan dikurangi pengeluaran', 'wallet', 'teal', true)}${metric('Tagihan belum lunas', unpaid.length, `${money(unpaid.reduce((s,b)=>s+b.amount,0))} bulan ini`, 'bill','amber')}</div><div class="home-grid"><div class="panel"><div class="panel-head"><h2>${icon('tasks')}Prioritas terdekat</h2><button class="text-btn" data-nav="tasks">Semua tugas</button></div>${active.length ? active.slice(0,4).map(taskPreview).join('') : '<p class="empty-small">Belum ada tugas aktif. Buat satu rencana untuk hari ini.</p>'}</div><div class="panel"><div class="panel-head"><h2>${icon('calendar')}Agenda hari ini</h2><button class="text-btn" data-nav="schedule">Jadwal</button></div>${classes.length ? classes.map(c=>`<div class="upcoming-class"><div class="class-time">${c.start}<br>${c.end}</div><div class="class-marker ${c.color}"></div><div class="class-info"><h3>${esc(c.title)}</h3><p>${esc(c.location || 'Lokasi belum diisi')}</p></div><button class="icon-btn" data-class="${esc(c.id)}" aria-label="Edit ${esc(c.title)}">${icon('edit')}</button></div>`).join('') : '<p class="empty-small">Tidak ada jadwal hari ini.<br>Gunakan waktumu dengan nyaman.</p>'}</div></div><div class="home-grid home-lower">${budgetPanel()}<div class="panel"><div class="panel-head"><h2>${icon('note')}Catatan terakhir</h2><button class="text-btn" data-nav="notes">Semua catatan</button></div>${state.notes.length ? [...state.notes].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,2).map(n=>`<div class="task-preview"><span class="metric-icon">${icon('note')}</span><div class="task-preview-content"><button class="task-link" data-note="${esc(n.id)}">${esc(n.title)}</button><p class="small muted">Diperbarui ${dateLabel(n.updatedAt.slice(0,10))}</p></div></div>`).join('') : '<p class="empty-small">Simpan ringkasan materi dan idemu di sini.</p>'}</div></div><div class="tool-links">${[['shopping','shopping','Belanja secukupnya',`${state.shopping.filter(s=>!s.checked).length} barang belum dibeli`,'amber'],['notes','note','Tangkap idemu','Tulis dulu, rapikan kemudian',''],['focus','timer','Fokus lebih nyaman','Satu sesi, satu langkah kecil','teal']].map(x=>`<button class="tool-link" data-nav="${x[0]}"><span class="metric-icon ${x[4]}">${icon(x[1])}</span><div><strong>${x[2]}</strong><p>${x[3]}</p></div></button>`).join('')}</div>`;
}
function setTaskMonth(month) {
  if (!/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(month)) return;
  ui.taskMonth = month; ui.calendarMonth = month; ui.calendarDay = ''; renderContent();
}
function monthlyProgressView() {
  const projectId = ui.scope.startsWith('project:') ? ui.scope.slice(8) : ui.project;
  const project = state.projects.find(p => p.id === projectId);
  const summary = taskProgressSummary(state, ui.taskMonth, projectId);
  const year = ui.taskMonth.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}`;
    const result = taskProgressSummary(state, month, projectId);
    const name = new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(localDate(`${month}-01`));
    return `<button class="month-progress ${month === ui.taskMonth ? 'selected' : ''} ${result.total ? 'has-tasks' : ''}" data-task-month="${month}" aria-pressed="${month === ui.taskMonth}" aria-label="${monthLabel(month)}: ${result.percent}%, ${result.completed} dari ${result.total} tugas selesai"><span>${name}</span><strong>${result.percent}%</strong><progress max="100" value="${result.percent}" aria-hidden="true"></progress></button>`;
  }).join('');
  return `<section class="monthly-progress" aria-labelledby="monthly-progress-title"><div class="monthly-progress-top"><div><div class="progress-kicker">${icon('spark')}PROGRES BULANAN DINOSCOPE</div><h2 id="monthly-progress-title">Progres tugas bulanan</h2><p>${project ? 'Proyek ' + esc(project.name) : 'Ringkasan seluruh tugas'} · berdasarkan bulan tenggat</p></div><div class="progress-month-control"><button class="icon-btn" data-task-month-step="-1" aria-label="Progres bulan sebelumnya" ${ui.taskMonth === '2000-01' ? 'disabled' : ''}>${icon('left')}</button><input type="month" class="month-select" id="task-month-picker" aria-label="Bulan progres tugas" min="2000-01" max="2100-12" value="${ui.taskMonth}"><button class="icon-btn" data-task-month-step="1" aria-label="Progres bulan berikutnya" ${ui.taskMonth === '2100-12' ? 'disabled' : ''}>${icon('chevron')}</button></div></div><div class="monthly-progress-body"><div class="progress-result"><strong>${summary.percent}<span>%</span></strong><div><b>${monthLabel(ui.taskMonth)}</b><p>${summary.total ? summary.remaining ? 'Satu per satu, kamu makin dekat.' : 'Semua tugas bulan ini sudah selesai!' : 'Belum ada tugas dengan tenggat bulan ini.'}</p></div></div><progress class="monthly-progress-bar" max="100" value="${summary.percent}" aria-label="Progres tugas ${monthLabel(ui.taskMonth)}"></progress><div class="progress-scale"><span>0%</span><span>100%</span></div><div class="progress-counts"><span><i class="progress-dot total"></i><b>${summary.total}</b> tugas</span><span><i class="progress-dot done"></i><b>${summary.completed}</b> selesai</span><span><i class="progress-dot remaining"></i><b>${summary.remaining}</b> tersisa</span></div></div><details class="year-progress"><summary>Lihat progres 12 bulan <span>${year}</span>${icon('down')}</summary><div class="month-progress-grid" aria-label="Progres bulanan tahun ${year}">${months}</div></details><p class="progress-help">Progres = jumlah tugas berstatus Selesai ÷ seluruh tugas dengan tenggat pada bulan tersebut.${summary.undated ? ` ${summary.undated} tugas tanpa tenggat belum masuk ringkasan.` : ''}</p></section>`;
}
function tasksView() {
  const tasks = filteredTasks(state,ui);
  return `${monthlyProgressView()}<div class="db-toolbar"><div class="view-tabs" role="tablist" aria-label="Tampilan tugas">${[['board','board','Papan'],['list','list','Daftar'],['calendar','calendar','Kalender']].map(x=>`<button class="view-tab ${ui.view === x[0] ? 'active' : ''}" role="tab" aria-selected="${ui.view === x[0]}" data-view="${x[0]}">${icon(x[1])}${x[2]}</button>`).join('')}</div><div class="db-tools"><button class="btn ghost" data-nav="important">${icon('flag')}Prioritas</button><button class="btn ghost" data-nav="completed" title="Tugas selesai" aria-label="Lihat tugas selesai">${icon('check')}</button></div></div><div class="filters">${!ui.scope.startsWith('project:') ? `<select class="filter-select" data-filter="project" aria-label="Filter proyek"><option value="">Semua proyek</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${ui.project===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>` : ''}<select class="filter-select" data-filter="status" aria-label="Filter status"><option value="">Semua status</option>${options(STATUSES,ui.status)}</select><select class="filter-select" data-filter="priority" aria-label="Filter prioritas"><option value="">Semua prioritas</option>${options(PRIORITIES,ui.priority)}</select><select class="filter-select" data-filter="sort" aria-label="Urutkan tugas">${options({due:'Tenggat terdekat',priority:'Prioritas tertinggi',title:'Nama A–Z',newest:'Terbaru'},ui.sort)}</select>${ui.query || ui.project || ui.status || ui.priority ? '<button class="text-btn" data-action="reset-filters">Reset filter</button>' : ''}<span class="filter-label">${tasks.length} tugas</span></div>${ui.view === 'board' ? boardView(tasks) : ui.view === 'list' ? listView(tasks) : calendarView(tasks)}`;
}
function taskCard(t) { return `<article class="task-card" draggable="true" tabindex="0" role="button" data-task="${esc(t.id)}" aria-label="Buka tugas ${esc(t.title)}"><div class="card-labels">${projectTag(t.projectId)}<span class="priority-icon ${t.priority}" title="Prioritas ${PRIORITIES[t.priority].label}">${icon('flag')}<span>${PRIORITIES[t.priority].label}</span></span></div><h3 class="card-title">${esc(t.title)}</h3>${t.description ? `<p class="card-desc">${esc(t.description)}</p>` : ''}<div class="card-bottom"><span class="due ${t.due && t.due < todayISO() && t.status !== 'done' ? 'overdue' : ''}">${icon('calendar')} ${t.due === todayISO() ? 'Hari ini' : dateLabel(t.due)}</span>${t.subtasks.length ? `<span class="sub-count" aria-label="${t.subtasks.filter(s=>s.done).length} dari ${t.subtasks.length} subtugas selesai">${icon('check')}${t.subtasks.filter(s=>s.done).length}/${t.subtasks.length}</span>` : ''}${t.assignee ? `<span class="avatar" title="${esc(t.assignee)}">${esc(initials(t.assignee))}</span>` : ''}</div></article>`; }
function boardView(tasks) { return `<div class="board">${Object.entries(STATUSES).map(([key,s])=>{ const column=tasks.filter(t=>t.status===key); return `<section class="kanban-column" data-column="${key}" aria-label="${s.label}"><div class="column-head">${statusPill(key)}<span class="column-count">${column.length}</span><button class="icon-btn" data-new-status="${key}" aria-label="Tambah tugas ${s.label}">${icon('plus')}</button></div>${column.length ? column.map(taskCard).join('') : '<div class="column-empty">Belum ada tugas</div>'}<button class="new-card" data-new-status="${key}">${icon('plus')}Tugas baru</button></section>`; }).join('')}</div><p class="hint">Geser kartu untuk mengubah status. Kamu juga bisa mengubahnya melalui detail tugas.</p>`; }
function listView(tasks) { return tasks.length ? `<div class="table-wrap"><table class="task-table"><thead><tr><th><span class="sr-only">Selesai</span></th><th>Nama tugas</th><th>Status</th><th>Prioritas</th><th>Tenggat</th><th>Proyek</th><th>Penanggung jawab</th></tr></thead><tbody>${tasks.map(t=>`<tr><td><button class="check-btn ${t.status==='done'?'done':''}" data-toggle-task="${esc(t.id)}" aria-label="${t.status==='done'?'Buka kembali':'Selesaikan'} ${esc(t.title)}">${t.status==='done'?icon('check'):''}</button></td><td><button class="task-link ${t.status==='done'?'done-title':''}" data-task="${esc(t.id)}">${esc(t.title)}</button></td><td><select class="filter-select" data-task-status="${esc(t.id)}" aria-label="Status ${esc(t.title)}">${options(STATUSES,t.status)}</select></td><td>${priorityPill(t.priority)}</td><td><span class="due ${t.due && t.due<todayISO() && t.status!=='done'?'overdue':''}">${dateLabel(t.due)}</span></td><td>${projectTag(t.projectId)}</td><td class="muted">${esc(t.assignee || 'Belum diisi')}</td></tr>`).join('')}</tbody></table></div><p class="list-footer">${tasks.length} tugas ditampilkan</p>` : empty('Belum ada tugas di sini','Buat tugas baru atau ubah filter pencarianmu.','new-task','Tugas baru','tasks'); }
function calendarView(tasks) {
  const [year,month]=ui.calendarMonth.split('-').map(Number); const first=new Date(year,month-1,1); const start=new Date(year,month-1,1-((first.getDay()+6)%7));
  const days=Array.from({length:42},(_,i)=>{ const d=new Date(start);d.setDate(start.getDate()+i);return todayISO(d); });
  const undated=tasks.filter(t=>!t.due).length;
  return `<div class="calendar-toolbar"><strong>${monthLabel(ui.calendarMonth)}</strong><div class="calendar-controls"><button class="btn small" data-action="calendar-today">Hari ini</button><button class="icon-btn" data-month-step="-1" aria-label="Bulan sebelumnya">${icon('left')}</button><button class="icon-btn" data-month-step="1" aria-label="Bulan berikutnya">${icon('chevron')}</button></div></div><div class="calendar-container"><div class="calendar-grid">${DAYS.map(d=>`<div class="weekday">${d}</div>`).join('')}${days.map(date=>{ const items=tasks.filter(t=>t.due===date);return `<div class="calendar-day ${date.slice(0,7)!==ui.calendarMonth?'outside':''} ${date===todayISO()?'today':''} ${ui.calendarDay===date?'selected':''}"><div class="day-header"><button class="day-number" data-calendar-day="${date}" aria-label="Lihat tugas ${dateLabel(date,true)}">${Number(date.slice(-2))}</button><button class="icon-btn" data-new-date="${date}" aria-label="Tambah tugas ${dateLabel(date,true)}">${icon('plus')}</button></div>${items.slice(0,3).map(t=>`<button class="calendar-task ${t.status==='done'?'done':''}" data-task="${esc(t.id)}">${esc(t.title)}</button>`).join('')}${items.length>3?`<button class="calendar-more" data-calendar-day="${date}">+${items.length-3} tugas lain</button>`:''}</div>`; }).join('')}</div></div>${undated?`<p class="hint">${undated} tugas tanpa tenggat dapat dilihat di tampilan Daftar.</p>`:''}${ui.calendarDay?`<div class="panel calendar-agenda"><div class="panel-head"><h2>${dateLabel(ui.calendarDay,true)}</h2><button class="icon-btn" data-action="clear-calendar-day" aria-label="Tutup agenda tanggal">${icon('close')}</button></div>${tasks.filter(t=>t.due===ui.calendarDay).map(taskPreview).join('') || '<p class="empty-small">Belum ada tugas pada tanggal ini.</p>'}</div>`:''}`;
}
function scheduleView() { const day=new Date().getDay()||7;const q=ui.query.toLocaleLowerCase('id');return `<div class="section-toolbar"><p>Jadwal berulang setiap minggu · waktu setempat</p><span class="pill violet">${state.classes.length} kegiatan</span></div><div class="schedule-scroll"><div class="schedule-grid">${DAYS.map((name,i)=>{const classes=state.classes.filter(c=>c.day===i+1&&[c.title,c.location,c.lecturer].join(' ').toLocaleLowerCase('id').includes(q)).sort((a,b)=>a.start.localeCompare(b.start));return `<section class="schedule-day ${day===i+1?'today':''}" data-weekday="${i+1}" aria-label="Jadwal ${name}"><div class="schedule-heading">${name}${day===i+1?'<span>Hari ini</span>':''}</div>${classes.length?classes.map(c=>`<button class="class-card ${c.color}" data-class="${esc(c.id)}"><time>${c.start}–${c.end}</time><h3>${esc(c.title)}</h3><p>${esc(c.location||'Lokasi belum diisi')}</p>${c.lecturer?`<p>${esc(c.lecturer)}</p>`:''}</button>`).join(''):'<p class="schedule-empty">Belum ada kegiatan</p>'}<button class="new-card" data-class-day="${i+1}">${icon('plus')}Tambah</button></section>`;}).join('')}</div></div><p class="hint">Klik kegiatan untuk mengubah jadwal, lokasi, atau kontak.</p>`; }
function notesView() {return notes.view(ui.query);}
function monthControl() {return `<input type="month" class="month-select" id="month-picker" value="${ui.month}" min="2000-01" max="2100-12" aria-label="Pilih bulan">`;}
function financeView() {
  const summary=financeSummary(state,ui.month); const q=ui.query.toLocaleLowerCase('id');const records=summary.records.filter(t=>`${t.title} ${t.category}`.toLocaleLowerCase('id').includes(q)).sort((a,b)=>b.date.localeCompare(a.date));
  const categories={};summary.records.filter(t=>t.type==='expense').forEach(t=>{categories[t.category]=(categories[t.category]||0)+t.amount;});
  return `<div class="section-toolbar">${monthControl()}<button class="btn" data-action="budget">${icon('settings')}Atur anggaran</button></div><div class="metrics three">${metric('Pemasukan',money(summary.income),'Total di bulan terpilih','wallet','teal',true)}${metric('Pengeluaran',money(summary.expense),'Total di bulan terpilih','shopping','amber',true)}${metric('Arus kas bersih',money(summary.balance),'Pemasukan − pengeluaran','wallet','',true)}</div><div class="finance-layout"><div><div class="panel"><div class="panel-head"><h2>Riwayat transaksi</h2><span class="small muted">${records.length} transaksi</span></div>${records.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Transaksi</th><th>Tanggal</th><th>Kategori</th><th>Nominal</th><th><span class="sr-only">Hapus</span></th></tr></thead><tbody>${records.map(t=>`<tr><td>${esc(t.title)}</td><td class="muted">${dateLabel(t.date)}</td><td><span class="tag ${t.type==='income'?'teal':'violet'}">${esc(t.category)}</span></td><td class="amount-${t.type}">${t.type==='income'?'+':'−'}${money(t.amount)}</td><td><button class="icon-btn" data-delete-transaction="${esc(t.id)}" aria-label="Hapus transaksi ${esc(t.title)}">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty-small">Belum ada transaksi yang sesuai. Catat pemasukan atau pengeluaran pertamamu.</p>'}</div><p class="finance-summary-note">Arus kas bersih menghitung bulan terpilih dan tidak membawa saldo dari bulan sebelumnya. Pembayaran tagihan otomatis dicatat sebagai pengeluaran.</p></div><div class="panel"><div class="panel-head"><h2>Anggaran pengeluaran</h2></div><div class="panel-body"><div class="budget-amount"><strong>${money(summary.expense)}</strong></div><p class="small muted">dari ${money(state.monthlyBudget)} per bulan</p><progress class="spaced" max="${state.monthlyBudget||1}" value="${Math.min(summary.expense,state.monthlyBudget||1)}" aria-label="Pemakaian anggaran"></progress><p class="hint">${state.monthlyBudget?summary.expense>state.monthlyBudget?'Pengeluaran melewati anggaran sebesar '+money(summary.expense-state.monthlyBudget)+'.':'Sisa anggaran '+money(state.monthlyBudget-summary.expense)+'.':'Atur anggaran sesuai kebutuhanmu.'}</p></div><div class="panel-head"><h2>Ke mana uangnya?</h2></div><div class="panel-body">${Object.entries(categories).sort((a,b)=>b[1]-a[1]).map(([name,amount])=>`<div class="category-row"><div class="category-line"><span>${esc(name)}</span><b>${money(amount)}</b></div><progress max="${summary.expense||1}" value="${amount}" aria-label="${esc(name)} ${money(amount)}"></progress></div>`).join('')||'<p class="small muted">Belum ada pengeluaran.</p>'}</div></div></div>`;
}
function billsView() {
  const q=ui.query.toLocaleLowerCase('id');const bills=state.bills.filter(b=>b.title.toLocaleLowerCase('id').includes(q)).sort((a,b)=>a.dueDay-b.dueDay);
  return `<div class="section-toolbar">${monthControl()}<p>Tagihan berulang bulanan · pembayaran dicatat ke Keuangan</p></div>${bills.length?`<div class="bills-grid">${bills.map(b=>{const paid=billPaid(state,b.id,ui.month),due=billDue(b,ui.month),late=!paid&&due<todayISO();return `<article class="bill-card"><div class="bill-top"><span class="bill-icon">${icon('bill')}</span><button class="icon-btn" data-bill="${esc(b.id)}" aria-label="Edit ${esc(b.title)}">${icon('edit')}</button></div><h3 class="bill-title">${esc(b.title)}</h3><div class="bill-amount">${money(b.amount)}</div><p class="bill-meta">${icon('calendar')}Jatuh tempo ${dateLabel(due)}</p><div class="bill-bottom"><span class="pill ${paid?'green':late?'red':'amber'}">${paid?'Lunas':late?'Lewat tenggat':'Belum dibayar'}</span>${paid?'<span class="small muted">Tercatat di keuangan</span>':`<button class="btn small" data-pay-bill="${esc(b.id)}">${icon('check')}Catat bayar</button>`}</div></article>`;}).join('')}</div>`:empty('Tagihan lebih mudah dipantau','Tambahkan sewa kos, listrik, internet, atau iuran bulanan.','new-bill','Tagihan baru','bill')}<p class="hint">Tanggal 29–31 otomatis menyesuaikan hari terakhir pada bulan yang lebih pendek. Status jatuh tempo tampil saat halaman dibuka.</p>`;
}
function shoppingView() {
  const q=ui.query.toLocaleLowerCase('id');const items=state.shopping.filter(s=>s.title.toLocaleLowerCase('id').includes(q)).sort((a,b)=>Number(a.checked)-Number(b.checked));
  const active=state.shopping.filter(s=>!s.checked),done=state.shopping.filter(s=>s.checked);
  return `<form id="shopping-form" class="shopping-add"><div class="field"><label for="shop-title">Butuh beli apa?</label><input id="shop-title" name="title" placeholder="Misalnya: telur, sabun cuci…" required maxlength="200"></div><div class="field"><label for="shop-quantity">Jumlah</label><input id="shop-quantity" name="quantity" placeholder="1 bungkus" maxlength="100"></div><div class="field"><label for="shop-amount">Estimasi total (Rp)</label><input id="shop-amount" name="amount" type="number" min="0" max="1000000000000" step="1" value="0" required></div><button class="btn primary" type="submit">${icon('plus')}Tambah</button></form><div class="section-toolbar"><p>${active.length} belum dibeli · ${done.length} sudah dibeli</p>${done.length?'<button class="btn small" data-action="clear-shopping">Hapus yang dibeli</button>':''}</div>${items.length?`<div class="shopping-list">${items.map(s=>`<div class="shopping-row ${s.checked?'checked':''}"><input type="checkbox" id="shop-${esc(s.id)}" data-shopping-check="${esc(s.id)}" ${s.checked?'checked':''}><label for="shop-${esc(s.id)}"><b>${esc(s.title)}</b><small>${esc(s.quantity||'Jumlah belum diisi')}</small></label><span class="shopping-price">${money(s.amount)}</span><button class="icon-btn" data-delete-shopping="${esc(s.id)}" aria-label="Hapus ${esc(s.title)}">${icon('trash')}</button></div>`).join('')}<div class="shopping-total"><span>Estimasi barang yang belum dibeli</span><strong>${money(active.reduce((sum,s)=>sum+s.amount,0))}</strong></div></div>`:empty('Daftar belanjamu masih kosong','Tulis kebutuhan, perkiraan biaya, dan jumlahnya.','','','shopping')}<p class="hint">Estimasi adalah total per barang. Mencentang belanja tidak membuat transaksi keuangan; catat nominal sebenarnya di Keuangan.</p>`;
}
function timerSeconds() {return timer.running?Math.max(0,Math.ceil((timer.endAt-Date.now())/1000)):timer.remaining;}
function timerText() {const sec=timerSeconds();return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;}
function focusView() {const today=state.sessions.filter(s=>s.date===todayISO());const week=state.sessions.filter(s=>s.date>=offsetDate(-6));const total=today.reduce((sum,s)=>sum+s.minutes,0);return `<div class="focus-layout"><div class="focus-card"><div class="focus-tabs" aria-label="Mode timer">${[['focus','Fokus'],['short','Istirahat singkat'],['long','Istirahat panjang']].map(x=>`<button class="${timer.phase===x[0]?'active':''}" data-phase="${x[0]}">${x[1]}</button>`).join('')}</div><div class="timer-ring"><svg viewBox="0 0 260 260" aria-hidden="true"><circle class="timer-track" cx="130" cy="130" r="116"/><circle class="timer-progress" cx="130" cy="130" r="116" stroke-dasharray="728.85" stroke-dashoffset="0"/></svg><div class="timer-value"><div class="timer-display" data-timer-display role="timer" aria-label="Sisa waktu">${timerText()}</div><span class="timer-phase-label">${timer.phase==='focus'?'FOKUS':timer.phase==='short'?'ISTIRAHAT SINGKAT':'ISTIRAHAT PANJANG'}</span></div></div><p class="timer-caption">${timer.phase==='focus'?'Kerjakan satu hal pada satu waktu.':'Ambil jeda. Kembali dengan lebih segar.'}</p><div class="focus-buttons"><button class="btn primary" data-action="timer-toggle">${icon(timer.running?'pause':'play')}<span>${timer.running?'Jeda':'Mulai'}</span></button><button class="btn" data-action="timer-reset" aria-label="Ulangi timer">${icon('reset')}</button><button class="btn" data-action="timer-settings">${icon('settings')}Atur durasi</button></div><label class="sr-only" for="focus-task">Tugas untuk sesi fokus</label><select class="focus-select" id="focus-task"><option value="">Fokus pada apa hari ini?</option>${state.tasks.filter(t=>t.status!=='done').map(t=>`<option value="${esc(t.id)}" ${timer.taskId===t.id?'selected':''}>${esc(t.title)}</option>`).join('')}</select><p class="focus-tip">Buka materi yang kamu butuhkan, jauhkan gangguan, dan kerjakan satu hal pada satu waktu.</p></div><div class="panel"><div class="focus-stat"><div class="metric-value">${today.length}</div><p>Sesi fokus hari ini</p></div><div class="focus-stat"><div class="metric-value">${total}<small> menit</small></div><p>Waktu fokus hari ini</p></div><div class="focus-stat"><div class="metric-value">${week.length}</div><p>Sesi dalam 7 hari terakhir</p></div><div class="focus-guide"><h3>Ritme yang sederhana</h3><ol><li>Fokus selama ${durations.focus} menit.</li><li>Istirahat singkat ${durations.short} menit.</li><li>Setelah 4 sesi, ambil jeda ${durations.long} menit.</li></ol><p class="hint">Biarkan tab tetap terbuka. Timer menghitung waktu nyata dan dapat dilanjutkan setelah halaman dimuat ulang. Sesi dicatat ketika timer fokus selesai.</p></div></div></div>`;}

function taskDialog(id='',defaults={}) {
  const task=state.tasks.find(t=>t.id===id);const t=task||{title:'',description:'',projectId:ui.scope.startsWith('project:')?ui.scope.slice(8):ui.project,status:'todo',priority:'medium',due:'',assignee:'Saya',subtasks:[],...defaults};
  ui.draftSubs=clone(t.subtasks);
  $('#task-dialog').innerHTML=`<form id="task-form" data-id="${esc(id)}"><div class="dialog-head"><h2 id="task-dialog-title">${task?'Detail tugas':'Tugas baru'}</h2><div class="dialog-actions">${task?`<button type="button" class="icon-btn" data-duplicate-task="${esc(id)}" aria-label="Duplikat tugas">${icon('copy')}</button><button type="button" class="icon-btn" data-delete-task="${esc(id)}" aria-label="Hapus tugas">${icon('trash')}</button>`:''}<button type="button" class="icon-btn" data-close="task-dialog" aria-label="Tutup detail tugas">${icon('close')}</button></div></div><div class="dialog-body"><div class="field"><label class="sr-only" for="task-title">Nama tugas</label><textarea class="title-input" id="task-title" name="title" rows="2" required maxlength="300" placeholder="Apa yang perlu dikerjakan?" autofocus>${esc(t.title)}</textarea></div><div class="field-grid"><div class="field"><label for="task-status">Status</label><select id="task-status" name="status">${options(STATUSES,t.status)}</select></div><div class="field"><label for="task-priority">Prioritas</label><select id="task-priority" name="priority">${options(PRIORITIES,t.priority)}</select></div><div class="field"><label for="task-project">Proyek</label><select id="task-project" name="projectId"><option value="">Tanpa proyek</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${t.projectId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div><div class="field"><label for="task-due">Tenggat</label><input id="task-due" name="due" type="date" min="2000-01-01" max="2100-12-31" value="${esc(t.due)}"></div></div><div class="field"><label for="task-assignee">Penanggung jawab</label><input id="task-assignee" name="assignee" value="${esc(t.assignee)}" placeholder="Saya atau nama anggota kelompok" maxlength="100"></div><div class="field"><label for="task-description">Catatan tugas</label><textarea id="task-description" name="description" rows="5" maxlength="50000" placeholder="Bahan, tautan, dan detail yang perlu diingat…">${esc(t.description)}</textarea></div><div class="subtask-header"><h3>Langkah kecil</h3><small id="subtask-count"></small></div><div id="subtask-list"></div><div class="sub-add"><input id="new-subtask" placeholder="Tambahkan subtugas…" maxlength="300" aria-label="Subtugas baru"><button type="button" class="btn" data-action="add-subtask">Tambah</button></div></div><div class="dialog-foot"><button type="button" class="btn" data-close="task-dialog">Batal</button><button class="btn primary" type="submit">Simpan tugas</button></div></form>`;
  renderSubtasks();$('#task-dialog').showModal();
}
function renderSubtasks() {$('#subtask-list').innerHTML=ui.draftSubs.map(s=>`<div class="subtask-row ${s.done?'done':''}"><input type="checkbox" data-sub-check="${esc(s.id)}" ${s.done?'checked':''} aria-label="Selesaikan ${esc(s.text)}"><input type="text" data-sub-text="${esc(s.id)}" value="${esc(s.text)}" maxlength="300" aria-label="Nama subtugas"><button type="button" class="icon-btn" data-sub-remove="${esc(s.id)}" aria-label="Hapus subtugas">${icon('close')}</button></div>`).join('');$('#subtask-count').textContent=`${ui.draftSubs.filter(s=>s.done).length}/${ui.draftSubs.length} selesai`;}
function addSubtask() {const input=$('#new-subtask');if(!input.value.trim())return;if(ui.draftSubs.length>=200){toast('Maksimal 200 subtugas per tugas.');return;}ui.draftSubs.push({id:uid(),text:input.value.trim(),done:false});input.value='';renderSubtasks();input.focus();}
function colors(selected) {return `<div class="color-options">${COLORS.map(color=>`<label class="color-choice"><input type="radio" name="color" value="${color}" ${selected===color?'checked':''} aria-label="Warna ${color}"><span class="color-swatch ${color}"></span></label>`).join('')}</div>`;}
function projectDialog(id='') {const p=state.projects.find(p=>p.id===id)||{name:'',description:'',color:'violet'};$('#project-dialog').innerHTML=`<form id="project-form" data-id="${esc(id)}"><div class="dialog-head"><h2 id="project-dialog-title">${id?'Edit proyek':'Proyek baru'}</h2><button type="button" class="icon-btn" data-close="project-dialog" aria-label="Tutup">${icon('close')}</button></div><div class="dialog-body"><div class="field"><label for="project-name">Nama proyek</label><input id="project-name" name="name" value="${esc(p.name)}" maxlength="80" required autofocus placeholder="Misalnya: Skripsi, Semester 3…"></div><div class="field"><label for="project-description">Deskripsi</label><textarea id="project-description" name="description" maxlength="2000">${esc(p.description)}</textarea></div><div class="field"><span class="field-label">Warna</span>${colors(p.color)}</div></div><div class="dialog-foot">${id?`<button type="button" class="danger-link" data-delete-project="${esc(id)}">Hapus proyek</button>`:''}<button type="button" class="btn" data-close="project-dialog">Batal</button><button type="submit" class="btn primary">Simpan proyek</button></div></form>`;$('#project-dialog').showModal();}
function noteDialog(id='') {notes.open(id);}
function toolDialog(title, formId, body, id='',extra='') {$('#tool-dialog').innerHTML=`<form id="${formId}" data-id="${esc(id)}"><div class="dialog-head"><h2 id="tool-dialog-title">${title}</h2><button type="button" class="icon-btn" data-close="tool-dialog" aria-label="Tutup">${icon('close')}</button></div><div class="dialog-body">${body}</div><div class="dialog-foot">${extra}<button type="button" class="btn" data-close="tool-dialog">Batal</button><button type="submit" class="btn primary">Simpan</button></div></form>`;$('#tool-dialog').showModal();}
function classDialog(id='',day=new Date().getDay()||7) {const c=state.classes.find(c=>c.id===id)||{title:'',day,start:'08:00',end:'09:40',location:'',lecturer:'',color:'violet'};toolDialog(id?'Edit jadwal':'Jadwal baru','class-form',`<div class="field"><label for="class-title">Kegiatan / kelas</label><input id="class-title" name="title" maxlength="200" required value="${esc(c.title)}" autofocus></div><div class="field"><label for="class-day">Hari</label><select id="class-day" name="day">${DAYS.map((d,i)=>`<option value="${i+1}" ${c.day===i+1?'selected':''}>${d}</option>`).join('')}</select></div><div class="field-grid"><div class="field"><label for="class-start">Mulai</label><input id="class-start" name="start" type="time" value="${c.start}" required></div><div class="field"><label for="class-end">Selesai</label><input id="class-end" name="end" type="time" value="${c.end}" required></div></div><div class="field"><label for="class-location">Ruang / lokasi</label><input id="class-location" name="location" maxlength="200" value="${esc(c.location)}"></div><div class="field"><label for="class-lecturer">Kontak / pengajar</label><input id="class-lecturer" name="lecturer" maxlength="200" value="${esc(c.lecturer)}"></div><div class="field"><span class="field-label">Warna</span>${colors(c.color)}</div>`,id,id?`<button type="button" class="danger-link" data-delete-class="${esc(id)}">Hapus jadwal</button>`:'');}
function transactionDialog() {toolDialog('Catat transaksi','transaction-form',`<div class="field-grid"><div class="field"><label for="tx-type">Jenis</label><select id="tx-type" name="type"><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select></div><div class="field"><label for="tx-date">Tanggal</label><input id="tx-date" name="date" type="date" min="2000-01-01" max="2100-12-31" value="${todayISO()}" required></div></div><div class="field"><label for="tx-title">Keterangan</label><input id="tx-title" name="title" maxlength="200" placeholder="Misalnya: makan siang, pemasukan…" required autofocus></div><div class="field"><label for="tx-amount">Nominal (Rp)</label><input id="tx-amount" name="amount" type="number" min="1" max="1000000000000" step="1" required placeholder="25000"></div><div class="field"><label for="tx-category">Kategori</label><input id="tx-category" name="category" list="categories" maxlength="80" required value="Makan & minum"><datalist id="categories">${['Makan & minum','Transportasi','Kebutuhan rumah','Pendidikan','Hiburan','Pemasukan','Pekerjaan sampingan','Tabungan','Lainnya'].map(c=>`<option value="${esc(c)}">`).join('')}</datalist><small>Ketik kategori sendiri atau pilih dari saran.</small></div>`);}
function billDialog(id='') {const b=state.bills.find(b=>b.id===id)||{title:'',amount:'',dueDay:5};toolDialog(id?'Edit tagihan':'Tagihan baru','bill-form',`<div class="field"><label for="bill-title">Nama tagihan</label><input id="bill-title" name="title" maxlength="200" required value="${esc(b.title)}" placeholder="Misalnya: listrik atau internet" autofocus></div><div class="field"><label for="bill-amount">Nominal bulanan (Rp)</label><input id="bill-amount" name="amount" type="number" min="1" max="1000000000000" step="1" required value="${b.amount}"></div><div class="field"><label for="bill-day">Jatuh tempo setiap tanggal</label><input id="bill-day" name="dueDay" type="number" min="1" max="31" step="1" required value="${b.dueDay}"><small>Tagihan berulang setiap bulan. Riwayat pembayaran tersimpan di Keuangan.</small></div>`,id,id?`<button type="button" class="danger-link" data-delete-bill="${esc(id)}">Hapus tagihan</button>`:'');}
function budgetDialog() {toolDialog('Anggaran bulanan','budget-form',`<div class="field"><label for="budget-amount">Batas pengeluaran per bulan (Rp)</label><input id="budget-amount" name="amount" type="number" min="0" max="1000000000000" step="1" value="${state.monthlyBudget}" required autofocus><small>Anggaran ini menjadi acuan untuk setiap bulan. Isi 0 jika belum ingin menentukan batas.</small></div>`);}
function settingsDialog() {$('#settings-dialog').innerHTML=`<form id="settings-form"><div class="dialog-head"><h2 id="settings-dialog-title">Pengaturan & cadangan</h2><button type="button" class="icon-btn" data-close="settings-dialog" aria-label="Tutup">${icon('close')}</button></div><div class="dialog-body"><div class="field"><label for="workspace-name">Nama ruang kerja</label><input id="workspace-name" name="workspace" maxlength="80" required value="${esc(state.workspace)}"></div><div class="settings-section"><h3>Aplikasi desktop</h3><button type="button" class="btn" data-desktop-action="install">${icon('desktop')}<span data-desktop-label>Pasang aplikasi</span></button><p class="hint">Gunakan jendela dan ikon sendiri melalui Chrome atau Edge. Data yang sudah ada tetap digunakan.</p></div><div class="settings-section"><h3>Datamu, rencanamu</h3><p class="help-text">Semua isi tersimpan di browser pada perangkat ini. Tidak ada akun atau sinkronisasi antarperangkat. Ekspor secara berkala dan impor cadangan untuk berpindah perangkat.</p><div class="backup-actions spaced"><button type="button" class="btn" data-action="export">${icon('export')}Ekspor data</button><button type="button" class="btn" data-action="import">${icon('import')}Impor data</button></div>${corruptRaw?'<p class="help-text">Data lama belum dapat dibaca. Simpan salinannya sebelum membuat ruang kerja baru.</p><div class="backup-actions spaced"><button type="button" class="btn" data-action="export-raw">Unduh data lama</button><button type="button" class="btn" data-action="recover-reset">Buat ruang baru</button></div>':''}<p class="hint">Menghapus data situs atau memakai mode privat dapat menghapus simpanan. Data tugas tidak dikirim ke GitHub; GitHub hanya menyajikan aplikasi.</p></div></div><div class="dialog-foot"><button type="button" class="btn" data-close="settings-dialog">Tutup</button><button class="btn primary" type="submit">Simpan nama</button></div></form>`;$('#settings-dialog').showModal();}
function helpDialog() {$('#help-dialog').innerHTML=`<div class="dialog-head"><h2 id="help-dialog-title">Ruang yang mengikuti harimu</h2><button class="icon-btn" data-close="help-dialog" aria-label="Tutup">${icon('close')}</button></div><div class="dialog-body">${[['Tugas baru','N'],['Cari sesuatu','/'],['Buka pencarian','Ctrl / ⌘ K'],['Tutup dialog','Esc']].map(x=>`<div class="shortcut"><span>${x[0]}</span><kbd>${x[1]}</kbd></div>`).join('')}<p class="help-text">Kelompokkan tugas dalam proyek, geser kartu antarstatus, atau lihat tenggat di kalender. Jadwal mingguan berulang setiap minggu. Tagihan yang dibayar otomatis menjadi pengeluaran. Daftar belanja membantu memperkirakan kebutuhan, dan timer fokus mencatat sesi belajarmu.</p><p class="help-text">Klik Pengaturan & cadangan untuk mengekspor data. Simpan cadangan sebelum menghapus data browser atau berpindah perangkat.</p></div>`;$('#help-dialog').showModal();}

function updateTaskStatus(id,status) {commit(s=>{const t=s.tasks.find(t=>t.id===id);if(!t)throw new Error('Tugas sudah dihapus.');t.status=status;t.completedAt=status==='done'?new Date().toISOString():'';t.updatedAt=new Date().toISOString();t.sample=false;},`Status diubah: ${STATUSES[status].label}.`);}
async function deleteItem(key,id,dialogId,label) {
  const item=state[key].find(x=>x.id===id);if(!item)return;
  const suffix=key==='transactions'&&item.billId?' Status lunas tagihan terkait akan dibuka kembali.':key==='bills'?' Transaksi pembayaran sebelumnya tetap tersimpan.':'';
  if(!await confirmAction(`Hapus ${label}?`,`${item.title||item.name} akan dihapus.${suffix}`,'Hapus',true))return;
  const snapshot=clone(item);
  if(commit(s=>{s[key]=s[key].filter(x=>x.id!==id);})){if(dialogId)closeDialog(dialogId);toast(`${label[0].toUpperCase()+label.slice(1)} dihapus.`,()=>commit(s=>{if(!s[key].some(x=>x.id===snapshot.id)){if(key==='tasks'&&snapshot.projectId&&!s.projects.some(p=>p.id===snapshot.projectId))snapshot.projectId='';s[key].push(snapshot);}},'Penghapusan diurungkan.'));}
}
async function payBill(id,period=ui.month) {const b=state.bills.find(b=>b.id===id);if(!b)return;if(!await confirmAction('Catat pembayaran?',`${b.title} periode ${monthLabel(period)} sebesar ${money(b.amount)} akan dicatat sebagai pengeluaran pada tanggal ${dateLabel(todayISO(),true)}.`,'Catat pembayaran'))return;commit(s=>{const current=s.bills.find(x=>x.id===id);if(!current)throw new Error('Tagihan sudah dihapus.');if(billPaid(s,id,period))throw new Error('Tagihan sudah dibayar untuk periode ini.');s.transactions.unshift({id:uid(),title:`${current.title} · ${monthLabel(period)}`,amount:current.amount,type:'expense',category:'Tagihan',date:todayISO(),billId:id,period,sample:false});current.sample=false;},'Pembayaran tercatat di Keuangan.');}
function timerSettingsDialog() {
  toolDialog('Atur durasi timer','timer-settings-form',`<p class="timer-settings-lead">Sesuaikan waktu fokus dan istirahatmu.</p><div class="timer-settings-grid">${[['focus','Fokus'],['short','Istirahat singkat'],['long','Istirahat panjang']].map(([phase,label])=>`<div class="field"><label for="duration-${phase}">${label}</label><div class="duration-input"><input id="duration-${phase}" name="${phase}" type="number" min="1" max="180" step="1" value="${durations[phase]}" required><span>menit</span></div></div>`).join('')}</div><p class="hint">1–180 menit untuk setiap mode. Mengubah durasi mode aktif akan mengulang sesi itu dalam keadaan jeda.</p>`);
}
function saveTimer() {try{localStorage.setItem(TIMER_STORAGE,JSON.stringify(timer));}catch{/* The timer still works while this page is open. */}scheduleTimerTick();}
function scheduleTimerTick(){
  clearTimeout(timerTickTimeout);
  if(document.hidden&&!timer.running)return;
  const delay=timer.running?(document.hidden?Math.max(100,timer.endAt-Date.now()+25):1000-Date.now()%1000):60000-Date.now()%60000+20;
  timerTickTimeout=setTimeout(()=>{tickTimer();scheduleTimerTick();},Math.min(2147483647,delay));
}
function updateTimerDisplay() {$$('[data-timer-display]').forEach(el=>{el.textContent=timerText();});const ring=$('.timer-progress');if(ring)ring.setAttribute('stroke-dashoffset',String(728.85*(1-timerSeconds()/timer.duration)));island.tick();document.title=timer.running?`${timerText()} · ${timer.phase==='focus'?'Fokus':'Istirahat'} · DinoScope`:'DinoScope';}
function tickTimer() {
  if(timer.running&&timerSeconds()===0){
    if(timer.phase==='focus') {const session={id:timer.id,date:todayISO(new Date(timer.endAt)),minutes:Math.round(timer.duration/60),taskId:timer.taskId};const saved=commit(s=>{if(!s.sessions.some(x=>x.id===session.id))s.sessions.push(session);});const count=state.sessions.filter(s=>s.date===session.date).length;timer=timerDefault(count&&count%4===0?'long':'short');if(saved)toast('Sesi fokus selesai. Ambil waktu untuk istirahat.');}
    else{timer=timerDefault('focus');toast('Waktu istirahat selesai. Siap untuk satu sesi lagi?');}
    saveTimer();if(ui.scope==='focus')renderContent();
  }
  updateTimerDisplay();
}
async function changePhase(phase) {if(timer.running&&!await confirmAction('Ganti mode timer?','Sesi yang sedang berjalan akan diulang. Sesi yang belum selesai tidak dicatat.','Ganti mode'))return;const taskId=timer.taskId;timer=timerDefault(phase);timer.taskId=taskId;saveTimer();renderContent();}


function toggleTimer(){if(timer.running){timer.remaining=timerSeconds();timer.running=false;timer.endAt=0;}else{if(timer.remaining<=0)timer=timerDefault(timer.phase);timer.endAt=Date.now()+timer.remaining*1000;timer.running=true;}saveTimer();renderContent();}
async function resetTimer(){if(!timer.running||await confirmAction('Ulangi timer?','Sesi yang belum selesai tidak akan dicatat.','Ulangi')){const taskId=timer.taskId;timer=timerDefault(timer.phase);timer.taskId=taskId;saveTimer();renderContent();}}
function openWorkspace(scope='home'){if(window.chrome?.webview&&new URLSearchParams(location.search).get('native')==='1'){window.chrome.webview.postMessage({type:'workspace',scope});}else if(document.body.classList.contains('island-only'))location.href=new URL('./index.html#'+scope,location.href).href;else setScope(scope);}

document.addEventListener('click',async event=>{
  const el=event.target.closest('button,[data-task]');if(!el)return;
  if(el.id==='undo-toast'){const action=undoAction;undoAction=null;action?.();return;}
  if(el.dataset.close){closeDialog(el.dataset.close);return;}
  if(el.dataset.nav){setScope(el.dataset.nav);return;}
  if(el.dataset.view){ui.view=el.dataset.view;try{localStorage.setItem('kampus-kos:view',ui.view);}catch{}renderContent();return;}
  if(el.dataset.newStatus){taskDialog('',{status:el.dataset.newStatus});return;}
  if(el.dataset.newDate){taskDialog('',{due:el.dataset.newDate});return;}
  if(el.dataset.calendarDay){ui.calendarDay=el.dataset.calendarDay;renderContent();return;}
  if(el.dataset.taskMonth){setTaskMonth(el.dataset.taskMonth);return;}
  if(el.dataset.taskMonthStep||el.dataset.monthStep){const source=el.dataset.taskMonthStep?ui.taskMonth:ui.calendarMonth;const [y,m]=source.split('-').map(Number);const d=new Date(y,m-1+Number(el.dataset.taskMonthStep||el.dataset.monthStep),1);setTaskMonth(todayISO(d).slice(0,7));return;}
  if(el.dataset.toggleTask){const t=state.tasks.find(t=>t.id===el.dataset.toggleTask);if(t)updateTaskStatus(t.id,t.status==='done'?'todo':'done');return;}
  if(el.dataset.task){taskDialog(el.dataset.task);return;}
  if(el.dataset.note){noteDialog(el.dataset.note);return;}
  if(el.dataset.class){classDialog(el.dataset.class);return;}
  if(el.dataset.classDay){classDialog('',Number(el.dataset.classDay));return;}
  if(el.dataset.bill){billDialog(el.dataset.bill);return;}
  if(el.dataset.payBill){await payBill(el.dataset.payBill);return;}
  if(el.dataset.subRemove){ui.draftSubs=ui.draftSubs.filter(s=>s.id!==el.dataset.subRemove);renderSubtasks();return;}
  if(el.dataset.noteInsert!==undefined){const text=$('#note-body');if(ui.notePreview){ui.notePreview=false;$('#note-preview').hidden=true;text.hidden=false;}const start=text.selectionStart;const end=text.selectionEnd;const prefix=el.dataset.noteInsert;text.setRangeText((start&&text.value[start-1]!=='\n'?'\n':'')+prefix,start,end,'end');text.focus();return;}
  if(el.dataset.phase){await changePhase(el.dataset.phase);return;}
  for(const [attr,key,dialog,label] of [['deleteTask','tasks','task-dialog','tugas'],['deleteNote','notes','note-dialog','catatan'],['deleteClass','classes','tool-dialog','jadwal'],['deleteBill','bills','tool-dialog','tagihan'],['deleteTransaction','transactions','','transaksi'],['deleteShopping','shopping','','barang']]){if(el.dataset[attr]){await deleteItem(key,el.dataset[attr],dialog,label);return;}}
  if(el.dataset.duplicateTask){const source=state.tasks.find(t=>t.id===el.dataset.duplicateTask);const id=uid();if(source&&commit(s=>{const copy=clone(source);copy.id=id;copy.title=`Salinan ${source.title}`.slice(0,300);copy.status='todo';copy.completedAt='';copy.sample=false;copy.createdAt=copy.updatedAt=new Date().toISOString();copy.subtasks=copy.subtasks.map(x=>({...x,id:uid(),done:false}));s.tasks.unshift(copy);},'Salinan tugas dibuat.')){closeDialog('task-dialog');taskDialog(id);}return;}
  if(el.dataset.deleteProject){const id=el.dataset.deleteProject;if(await confirmAction('Hapus proyek?','Tugas di dalamnya tetap disimpan dan dipindahkan ke Tanpa proyek.','Hapus proyek',true)){if(commit(s=>{s.projects=s.projects.filter(p=>p.id!==id);s.tasks.filter(t=>t.projectId===id).forEach(t=>{t.projectId='';t.sample=false;});},'Proyek dihapus.'))closeDialog('project-dialog');}return;}
  switch(el.dataset.action){
    case 'menu':document.body.classList.toggle('sidebar-open');$('#sidebar-backdrop').hidden=!document.body.classList.contains('sidebar-open');syncSidebarAccess();break;
    case 'new-task':taskDialog();break;
    case 'new-project':projectDialog();break;
    case 'edit-project':projectDialog(ui.scope.slice(8));break;
    case 'new-note':noteDialog();break;
    case 'new-class':classDialog();break;
    case 'new-transaction':transactionDialog();break;
    case 'new-bill':billDialog();break;
    case 'budget':budgetDialog();break;
    case 'settings':settingsDialog();break;
    case 'help':helpDialog();break;
    case 'export':await exportData();break;
    case 'import':$('#import-file').click();break;
    case 'export-raw':download(`dinoscope-data-lama-${todayISO()}.txt`,corruptRaw,'text/plain');break;
    case 'recover-reset':if(await confirmAction('Buat ruang kerja baru?','Data lama akan diunduh terlebih dahulu, lalu diganti ruang kosong.','Unduh dan buat baru',true)){download(`dinoscope-data-lama-${todayISO()}.txt`,corruptRaw,'text/plain');const fresh=removeSamples(createInitialState());try{localStorage.setItem(STORAGE,JSON.stringify(fresh));state=fresh;saveMode='local';corruptRaw='';closeDialog('settings-dialog');setScope('home');}catch{toast('Browser belum mengizinkan penyimpanan. Data lama tetap dipertahankan.');}}break;
    case 'remove-samples':if(await confirmAction('Hapus data contoh?','Contoh tugas, jadwal, catatan, keuangan, tagihan, dan belanja akan dihapus. Data yang kamu buat atau ubah tetap disimpan.','Hapus contoh',true))commit(removeSamples,'Data contoh dihapus. Ruang ini siap untuk rencanamu.');break;
    case 'reset-filters':ui.query='';ui.project='';ui.status='';ui.priority='';$('#global-search').value='';renderContent();break;
    case 'calendar-today':ui.taskMonth=ui.calendarMonth=todayISO().slice(0,7);ui.calendarDay=todayISO();renderContent();break;
    case 'clear-calendar-day':ui.calendarDay='';renderContent();break;
    case 'add-subtask':addSubtask();break;
    case 'note-preview':ui.notePreview=!ui.notePreview;$('#note-preview').innerHTML=markdown($('#note-body').value);$('#note-preview').hidden=!ui.notePreview;$('#note-body').hidden=ui.notePreview;el.textContent=ui.notePreview?'Edit catatan':'Pratinjau';break;
    case 'clear-shopping':if(await confirmAction('Rapikan daftar belanja?','Barang yang sudah dicentang akan dihapus dari daftar.','Hapus yang dibeli')){const removed=clone(state.shopping.filter(s=>s.checked));if(commit(s=>{s.shopping=s.shopping.filter(x=>!x.checked);})){toast('Barang yang sudah dibeli dihapus.',()=>commit(s=>{removed.forEach(x=>{if(!s.shopping.some(y=>y.id===x.id))s.shopping.push(x);});},'Daftar belanja dipulihkan.'));}}break;
    case 'timer-settings':timerSettingsDialog();break;
    case 'timer-toggle':toggleTimer();break;
    case 'timer-reset':await resetTimer();break;
    case 'close-toast':$('#toast-region').innerHTML='';clearTimeout(toastTimeout);undoAction=null;break;
  }
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='global-search'){ui.query=el.value;if(ui.scope==='home'){ui.scope='tasks';history.replaceState(null,'','#tasks');render();$('#global-search').focus();}else renderContent();}
  if(el.dataset.subText){const sub=ui.draftSubs.find(s=>s.id===el.dataset.subText);if(sub)sub.text=el.value;}
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.dataset.filter){ui[el.dataset.filter]=el.value;renderContent();}
  if(el.dataset.taskStatus)updateTaskStatus(el.dataset.taskStatus,el.value);
  if(el.dataset.subCheck){const sub=ui.draftSubs.find(s=>s.id===el.dataset.subCheck);if(sub)sub.done=el.checked;renderSubtasks();}
  if(el.dataset.shoppingCheck)commit(s=>{const item=s.shopping.find(x=>x.id===el.dataset.shoppingCheck);if(item){item.checked=el.checked;item.sample=false;}});
  if(el.id==='task-month-picker')setTaskMonth(el.value);
  if(el.id==='month-picker'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(el.value)){ui.month=el.value;renderContent();}
  if(el.id==='focus-task'){timer.taskId=el.value;saveTimer();}
  if(el.id==='tx-type'){const category=$('#tx-category');if(category)category.value=el.value==='income'?'Pemasukan':'Makan & minum';}
});
document.addEventListener('submit',async event=>{
  const form=event.target;if(form.closest('#confirm-dialog'))return;event.preventDefault();const data=Object.fromEntries(new FormData(form));const id=form.dataset.id;const stamp=new Date().toISOString();
  if(['task-form','note-form','class-form','bill-form','transaction-form','shopping-form'].includes(form.id)&&!data.title?.trim()){toast('Nama atau judul perlu diisi.');return;}
  if(form.id==='task-form'){
    const subtasks=ui.draftSubs.map(s=>({...s,text:s.text.trim()})).filter(s=>s.text);
    if(commit(s=>{const old=s.tasks.find(t=>t.id===id);if(id&&!old)throw new Error('Tugas telah dihapus di tab lain.');const task={id:id||uid(),title:data.title.trim(),description:data.description.trim(),projectId:data.projectId,status:data.status,priority:data.priority,due:data.due,assignee:data.assignee.trim(),subtasks,createdAt:old?.createdAt||stamp,updatedAt:stamp,completedAt:data.status==='done'?(old?.completedAt||stamp):'',sample:false};if(old)s.tasks[s.tasks.indexOf(old)]=task;else s.tasks.unshift(task);},'Tugas tersimpan.'))closeDialog('task-dialog');
  }else if(form.id==='project-form'){
    if(!data.name.trim()){toast('Nama proyek perlu diisi.');return;}
    if(commit(s=>{const old=s.projects.find(p=>p.id===id);const p={id:id||uid(),name:data.name.trim(),description:data.description.trim(),color:data.color,sample:false};if(id&&!old)throw new Error('Proyek sudah dihapus.');if(old)s.projects[s.projects.indexOf(old)]=p;else s.projects.push(p);},'Proyek tersimpan.'))closeDialog('project-dialog');
  }else if(form.id==='timer-settings-form'){
    try{const next=validateDurations(Object.fromEntries(Object.entries(data).map(([key,value])=>[key,Number(value)])));const reset=next[timer.phase]*60!==timer.duration;
      if(reset&&timer.running&&!await confirmAction('Ubah durasi sesi aktif?','Sesi saat ini akan diulang dalam keadaan jeda. Sesi yang belum selesai tidak dicatat.','Ubah durasi'))return;
      localStorage.setItem(TIMER_SETTINGS,JSON.stringify(next));durations=next;
      if(reset){const taskId=timer.taskId;timer=timerDefault(timer.phase);timer.taskId=taskId;saveTimer();}
      closeDialog('tool-dialog');renderContent();toast('Durasi timer disimpan.');
    }catch(error){toast(error.message||'Durasi belum tersimpan.');}
  }else if(form.id==='settings-form'){
    if(!data.workspace.trim()){toast('Nama ruang kerja perlu diisi.');return;}if(commit(s=>{s.workspace=data.workspace.trim();},'Nama ruang kerja tersimpan.'))closeDialog('settings-dialog');
  }else if(form.id==='class-form'){
    if(data.start>=data.end){toast('Waktu selesai harus setelah waktu mulai.');return;}
    const overlap=state.classes.find(c=>c.id!==id&&c.day===Number(data.day)&&data.start<c.end&&data.end>c.start);
    if(overlap&&!await confirmAction('Jadwal saling beririsan',`Waktu ini beririsan dengan ${overlap.title} (${overlap.start}–${overlap.end}). Tetap simpan?`,'Tetap simpan'))return;
    if(commit(s=>{const old=s.classes.find(c=>c.id===id);if(id&&!old)throw new Error('Jadwal sudah dihapus.');const c={id:id||uid(),title:data.title.trim(),day:Number(data.day),start:data.start,end:data.end,location:data.location.trim(),lecturer:data.lecturer.trim(),color:data.color,sample:false};if(old)s.classes[s.classes.indexOf(old)]=c;else s.classes.push(c);},'Jadwal tersimpan.'))closeDialog('tool-dialog');
  }else if(form.id==='transaction-form'){
    if(commit(s=>{s.transactions.unshift({id:uid(),title:data.title.trim(),amount:Number(data.amount),type:data.type,category:data.category.trim(),date:data.date,billId:'',period:'',sample:false});},'Transaksi tersimpan.')){ui.month=data.date.slice(0,7);renderContent();closeDialog('tool-dialog');}
  }else if(form.id==='bill-form'){
    if(commit(s=>{const old=s.bills.find(b=>b.id===id);if(id&&!old)throw new Error('Tagihan sudah dihapus.');const b={id:id||uid(),title:data.title.trim(),amount:Number(data.amount),dueDay:Number(data.dueDay),sample:false};if(old)s.bills[s.bills.indexOf(old)]=b;else s.bills.push(b);},'Tagihan tersimpan.'))closeDialog('tool-dialog');
  }else if(form.id==='budget-form'){
    if(commit(s=>{s.monthlyBudget=Number(data.amount);s.budgetIsSample=false;},'Anggaran diperbarui.'))closeDialog('tool-dialog');
  }else if(form.id==='shopping-form'){
    if(commit(s=>{s.shopping.unshift({id:uid(),title:data.title.trim(),quantity:data.quantity.trim(),amount:Number(data.amount),checked:false,sample:false});},'Barang ditambahkan.'))$('#shop-title')?.focus();
  }
});
$('#import-file').addEventListener('change',async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  if(file.size>MAX_ARCHIVE_SIZE){toast('Cadangan melebihi kapasitas ruang kerja 1 GB.');return;}
  let staged;
  try{
    const parsed=await parseBackupFile(file);
    if(!await confirmAction('Impor cadangan?',`Ruang kerja akan diganti dengan ${parsed.state.tasks.length} tugas, ${parsed.state.notes.length} kumpulan catatan, dan ${parsed.items.length} berkas materi. Salinan data saat ini akan diunduh terlebih dahulu.`,'Unduh salinan & impor'))return;
    if(!await exportData())return;
    staged=rekeyImportedMaterials(parsed);await writeMaterials(staged.items);
    const oldIds=state.notes.flatMap(note=>note.files.map(file=>file.id));
    if(commit(s=>Object.assign(s,staged.state),'Cadangan dan materi berhasil diimpor.')){
      if(parsed.timerDurations){durations=validateDurations(parsed.timerDurations);try{localStorage.setItem(TIMER_SETTINGS,JSON.stringify(durations));}catch{}}
      staged=null;await deleteMaterials(oldIds).catch(()=>{});closeDialog('settings-dialog');timer.taskId='';saveTimer();setScope('notes');
    }else{await deleteMaterials(staged.items.map(item=>item.id));staged=null;}
  }catch(error){if(staged)await deleteMaterials(staged.items.map(item=>item.id)).catch(()=>{});toast(`Impor dibatalkan. ${error.message||'Berkas tidak valid.'}`);}
});
document.addEventListener('keydown',event=>{
  if(event.target.id==='new-subtask'&&event.key==='Enter'){event.preventDefault();addSubtask();return;}
  if(event.target.matches('.task-card')&&(event.key==='Enter'||event.key===' ')){event.preventDefault();taskDialog(event.target.dataset.task);return;}
  if($('dialog[open]'))return;
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#global-search').focus();return;}
  if(event.target.matches('input,textarea,select,[contenteditable]')||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.key==='/'){event.preventDefault();$('#global-search').focus();}
  if(event.key.toLowerCase()==='n'){event.preventDefault();taskDialog();}
  if(event.key==='Escape'){document.body.classList.remove('sidebar-open');$('#sidebar-backdrop').hidden=true;syncSidebarAccess();}
});
let dragId='';
document.addEventListener('dragstart',event=>{const card=event.target.closest('.task-card');if(!card)return;dragId=card.dataset.task;event.dataTransfer.setData('text/plain',dragId);event.dataTransfer.effectAllowed='move';card.classList.add('dragging');});
document.addEventListener('dragover',event=>{const column=event.target.closest('[data-column]');if(column&&dragId){event.preventDefault();event.dataTransfer.dropEffect='move';$$('.kanban-column.drag-over').forEach(c=>c.classList.remove('drag-over'));column.classList.add('drag-over');}});
document.addEventListener('drop',event=>{const column=event.target.closest('[data-column]');if(!column||!dragId)return;event.preventDefault();const id=dragId;dragId='';const t=state.tasks.find(t=>t.id===id);if(t&&t.status!==column.dataset.column)updateTaskStatus(id,column.dataset.column);$$('.drag-over,.dragging').forEach(c=>c.classList.remove('drag-over','dragging'));});
document.addEventListener('dragend',()=>{dragId='';$$('.drag-over,.dragging').forEach(c=>c.classList.remove('drag-over','dragging'));});
$('#sidebar-backdrop').addEventListener('click',()=>{document.body.classList.remove('sidebar-open');$('#sidebar-backdrop').hidden=true;syncSidebarAccess();});
sidebarMedia.addEventListener('change',syncSidebarAccess);
window.addEventListener('hashchange',()=>{ui.scope=routeFromHash();ui.query='';render();});
window.addEventListener('storage',event=>{if(event.key===TIMER_SETTINGS&&event.newValue){try{durations=validateDurations(JSON.parse(event.newValue));}catch{}}if(event.key===TIMER_STORAGE&&event.newValue){try{const t=JSON.parse(event.newValue);if(t&&['focus','short','long'].includes(t.phase)&&typeof t.id==='string'&&t.id.length<120&&Number.isInteger(t.duration)&&t.duration>0&&t.duration<=10800&&Number.isFinite(t.remaining)&&t.remaining>=0&&t.remaining<=t.duration&&Number.isFinite(t.endAt)&&typeof t.running==='boolean'&&typeof t.taskId==='string'){timer=t;if(ui.scope==='focus')renderContent();else island.refresh();updateTimerDisplay();}}catch{}}if(event.key===STORAGE&&event.newValue){try{state=validateState(JSON.parse(event.newValue));if(!$('dialog[open]'))render();else toast('Data berubah di tab lain. Perubahanmu akan disimpan ke versi terbaru.');}catch{toast('Perubahan di tab lain belum dapat dibaca. Ekspor data sebagai cadangan.');}}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tickTimer();if(!$('dialog[open]'))renderMain();}scheduleTimerTick();});
window.addEventListener('storage',event=>{if(event.key===TIMER_STORAGE)scheduleTimerTick();});
render();tickTimer();scheduleTimerTick();desktop.start();
