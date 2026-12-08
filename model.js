export const SCHEMA_VERSION = 2;
export const MAX_MATERIAL_SIZE = 25 * 1024 * 1024;
export const MAX_MATERIAL_TOTAL = 100 * 1024 * 1024;
export const MATERIAL_TYPES = { pdf: 'application/pdf', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
export const STATUSES = {
  todo: { label: 'Belum dimulai', color: 'gray' },
  progress: { label: 'Dikerjakan', color: 'blue' },
  review: { label: 'Ditinjau', color: 'amber' },
  done: { label: 'Selesai', color: 'green' },
};
export const PRIORITIES = {
  urgent: { label: 'Mendesak', color: 'red', rank: 0 },
  high: { label: 'Tinggi', color: 'orange', rank: 1 },
  medium: { label: 'Sedang', color: 'blue', rank: 2 },
  low: { label: 'Rendah', color: 'gray', rank: 3 },
};
export const COLORS = ['violet', 'teal', 'amber', 'blue', 'pink', 'gray'];
export const uid = () => globalThis.crypto?.randomUUID?.() || `rk-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function todayISO(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function offsetDate(offset, base = new Date()) {
  const date = new Date(base);
  date.setDate(date.getDate() + offset);
  return todayISO(date);
}
export function validDate(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function createInitialState(now = new Date()) {
  const stamp = now.toISOString();
  const data = [
    ['Selesaikan draf makalah', 'Lengkapi pembahasan dan periksa daftar pustaka.', 'kuliah', 'progress', 'high', 0, 'Saya', [['Buat kerangka', true], ['Tulis pembahasan', false], ['Periksa referensi', false]]],
    ['Tinjau materi kuis', 'Ulangi materi pertemuan terakhir dan latihan soal.', 'kuliah', 'review', 'high', 1, 'Saya', []],
    ['Siapkan presentasi kelompok', 'Bagi materi dan sepakati waktu latihan bersama.', 'kuliah', 'todo', 'urgent', 0, 'Kelompok', [['Bagi materi', true], ['Siapkan slide', false]]],
    ['Susun konsep acara kampus', 'Kumpulkan ide kegiatan untuk rapat organisasi.', 'organisasi', 'progress', 'medium', 2, 'Tim Acara', []],
    ['Susun rencana belajar', 'Tentukan waktu belajar mandiri untuk pekan ini.', 'kuliah', 'todo', 'medium', 4, 'Saya', []],
    ['Cuci pakaian', 'Pisahkan pakaian dan siapkan kebutuhan mencuci.', 'kos', 'todo', 'low', 3, 'Saya', []],
    ['Rapikan catatan kuliah', 'Ringkas materi penting agar mudah dicari kembali.', 'kuliah', 'done', 'medium', -1, 'Saya', []],
    ['Bersihkan kamar kos', 'Rapikan meja belajar dan bersihkan lantai.', 'kos', 'done', 'low', -2, 'Saya', []],
  ];
  return validateState({
    schemaVersion: SCHEMA_VERSION, workspace: 'Ruang saya', updatedAt: stamp,
    projects: [
      { id: 'kuliah', name: 'Perkuliahan', color: 'violet', description: 'Tugas, kuis, praktikum, dan ujian.', sample: true },
      { id: 'organisasi', name: 'Organisasi', color: 'teal', description: 'Kepanitiaan dan kegiatan kampus.', sample: true },
      { id: 'kos', name: 'Kehidupan Kos', color: 'amber', description: 'Beres-beres dan urusan sehari-hari.', sample: true },
    ],
    tasks: data.map((x, i) => ({
      id: `contoh-${i + 1}`, title: x[0], description: x[1], projectId: x[2], status: x[3], priority: x[4],
      due: offsetDate(x[5], now), assignee: x[6], subtasks: x[7].map((s, j) => ({ id: `sub-${i}-${j}`, text: s[0], done: s[1] })),
      createdAt: stamp, updatedAt: stamp, completedAt: x[3] === 'done' ? stamp : '', sample: true,
    })),
    notes: [{ id: 'catatan-contoh', title: 'Mulai dari sini', body: '# Selamat datang di DinoScope\n\nDinosaurus Boleh Punah, Rencanamu Jangan\n\n## Isi ruang kerjamu\n- Catat tugas dan tenggat kuliah.\n- Susun jadwal perkuliahan mingguan.\n- Pantau pemasukan, pengeluaran, dan tagihan kos.\n- Tulis ide serta ringkasan materi di Catatan.\n- Gunakan timer fokus saat belajar.\n\n## Simpan cadangan\nData tersimpan di browser ini. Ekspor data secara berkala untuk membuat cadangan. Impor cadangan untuk pindah perangkat.\n\nSemua isi awal adalah contoh. Klik Hapus contoh untuk memulai dari ruang kosong.', createdAt: stamp, updatedAt: stamp, sample: true }],
    monthlyBudget: 1200000, budgetIsSample: true,
    classes: [
      { id: 'kelas-1', title: 'Statistika Dasar', day: 1, start: '08:00', end: '09:40', location: 'Ruang A.201', lecturer: 'Dosen pengampu', color: 'violet', sample: true },
      { id: 'kelas-2', title: 'Bahasa Inggris', day: 2, start: '10:00', end: '11:40', location: 'Ruang B.102', lecturer: '', color: 'teal', sample: true },
      { id: 'kelas-3', title: 'Pengantar Ilmu Komputer', day: 3, start: '08:00', end: '10:30', location: 'Laboratorium 1', lecturer: '', color: 'blue', sample: true },
      { id: 'kelas-4', title: 'Kewirausahaan', day: 4, start: '13:00', end: '14:40', location: 'Ruang A.104', lecturer: '', color: 'amber', sample: true },
      { id: 'kelas-5', title: 'Praktikum', day: 5, start: '09:00', end: '11:00', location: 'Laboratorium 2', lecturer: '', color: 'pink', sample: true },
    ],
    transactions: [
      { id: 'uang-1', title: 'Uang saku bulanan', amount: 2000000, type: 'income', category: 'Uang saku', date: todayISO(now).slice(0, 8) + '01', billId: '', period: '', sample: true },
      { id: 'uang-2', title: 'Makan siang', amount: 18000, type: 'expense', category: 'Makan & minum', date: todayISO(now), billId: '', period: '', sample: true },
      { id: 'uang-3', title: 'Transport ke kampus', amount: 12000, type: 'expense', category: 'Transportasi', date: todayISO(now), billId: '', period: '', sample: true },
    ],
    bills: [
      { id: 'tagihan-1', title: 'Sewa kos', amount: 850000, dueDay: 5, sample: true },
      { id: 'tagihan-2', title: 'Internet', amount: 75000, dueDay: 15, sample: true },
    ],
    shopping: [
      { id: 'belanja-1', title: 'Beras', quantity: '2 kg', amount: 32000, checked: false, sample: true },
      { id: 'belanja-2', title: 'Sabun cuci', quantity: '1 bungkus', amount: 12000, checked: false, sample: true },
      { id: 'belanja-3', title: 'Isi ulang galon', quantity: '1 galon', amount: 7000, checked: true, sample: true },
    ],
    sessions: [],
  });
}
function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
function str(value, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Ada kolom teks yang tidak valid.');
  return value;
}
function list(value, limit) {
  if (!Array.isArray(value) || value.length > limit) throw new Error('Jumlah atau format data tidak valid.');
  return value;
}
function id(value, used) {
  const result = str(value, 120, true);
  if (used.has(result)) throw new Error('Ada ID ganda di dalam data.');
  used.add(result);
  return result;
}
function timestamp(value, empty = false) {
  if (empty && value === '') return '';
  if (typeof value !== 'string' || value.length > 40 || !Number.isFinite(Date.parse(value))) throw new Error('Waktu penyimpanan tidak valid.');
  return value;
}
export function validateState(input) {
  if (!plain(input) || ![1, SCHEMA_VERSION].includes(input.schemaVersion)) throw new Error('Versi data belum didukung.');
  const projectIds = new Set(), taskIds = new Set(), noteIds = new Set();
  const projects = list(input.projects, 200).map(p => {
    if (!plain(p) || !COLORS.includes(p.color)) throw new Error('Data proyek tidak valid.');
    return { id: id(p.id, projectIds), name: str(p.name, 80, true), description: str(p.description, 2000), color: p.color, sample: p.sample === true };
  });
  const tasks = list(input.tasks, 10000).map(t => {
    if (!plain(t) || !Object.hasOwn(STATUSES, t.status) || !Object.hasOwn(PRIORITIES, t.priority) || !validDate(t.due)) throw new Error('Status, prioritas, atau tanggal tugas tidak valid.');
    const projectId = str(t.projectId, 120);
    if (projectId && !projectIds.has(projectId)) throw new Error('Tugas merujuk ke proyek yang tidak tersedia.');
    const subIds = new Set();
    return {
      id: id(t.id, taskIds), title: str(t.title, 300, true), description: str(t.description, 50000), projectId,
      status: t.status, priority: t.priority, due: t.due, assignee: str(t.assignee, 100),
      subtasks: list(t.subtasks, 200).map(s => {
        if (!plain(s) || typeof s.done !== 'boolean') throw new Error('Daftar subtugas tidak valid.');
        return { id: id(s.id, subIds), text: str(s.text, 300, true), done: s.done };
      }),
      createdAt: timestamp(t.createdAt), updatedAt: timestamp(t.updatedAt), completedAt: timestamp(t.completedAt, true), sample: t.sample === true,
    };
  });
  const fileIds = new Set(); let totalFileSize = 0;
  const notes = list(input.notes, 1000).map(n => {
    if (!plain(n)) throw new Error('Catatan tidak valid.');
    const noteId = id(n.id, noteIds), createdAt = timestamp(n.createdAt), updatedAt = timestamp(n.updatedAt);
    const legacyBody = str(n.body ?? '', 100000);
    const pageIds = new Set();
    const pages = list(n.pages ?? (legacyBody ? [{ id: noteId.slice(0, 95) + '-legacy', title: 'Catatan awal', body: legacyBody, createdAt, updatedAt }] : []), 200).map(page => {
      if (!plain(page)) throw new Error('Isi catatan tidak valid.');
      return { id: id(page.id, pageIds), title: str(page.title, 300, true), body: str(page.body, 100000), createdAt: timestamp(page.createdAt), updatedAt: timestamp(page.updatedAt) };
    });
    const files = list(n.files ?? [], 100).map(file => {
      if (!plain(file) || !Object.hasOwn(MATERIAL_TYPES, file.format) || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_MATERIAL_SIZE) throw new Error('Data berkas materi tidak valid.');
      const name = str(file.name, 255, true);
      if (name.split('.').pop().toLowerCase() !== file.format) throw new Error('Nama dan format berkas tidak sesuai.');
      totalFileSize += file.size;
      if (totalFileSize > MAX_MATERIAL_TOTAL) throw new Error('Total berkas materi maksimal 100 MB per ruang kerja.');
      return { id: id(file.id, fileIds), name, format: file.format, size: file.size, createdAt: timestamp(file.createdAt) };
    });
    return { id: noteId, title: str(n.title, 300, true), body: pages.map(page => page.body).join('\n\n').slice(0, 100000), pages, files, createdAt, updatedAt, sample: n.sample === true };
  });
  const classIds = new Set(), txIds = new Set(), billIds = new Set(), shopIds = new Set(), sessionIds = new Set();
  const classes = list(input.classes, 300).map(c => {
    if (!plain(c) || !Number.isInteger(c.day) || c.day < 1 || c.day > 7 || !COLORS.includes(c.color) || !validTime(c.start) || !validTime(c.end) || c.start >= c.end) throw new Error('Jadwal kuliah tidak valid.');
    return { id: id(c.id, classIds), title: str(c.title, 200, true), day: c.day, start: c.start, end: c.end, location: str(c.location, 200), lecturer: str(c.lecturer, 200), color: c.color, sample: c.sample === true };
  });
  const transactions = list(input.transactions, 20000).map(t => {
    if (!plain(t) || !['income', 'expense'].includes(t.type) || !validDate(t.date) || !t.date) throw new Error('Transaksi tidak valid.');
    const period = str(t.period, 7);
    if (period && !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Periode pembayaran tidak valid.');
    return { id: id(t.id, txIds), title: str(t.title, 200, true), amount: money(t.amount), type: t.type, category: str(t.category, 80, true), date: t.date, billId: str(t.billId, 120), period, sample: t.sample === true };
  });
  const bills = list(input.bills, 200).map(b => {
    if (!plain(b) || !Number.isInteger(b.dueDay) || b.dueDay < 1 || b.dueDay > 31) throw new Error('Tagihan tidak valid.');
    return { id: id(b.id, billIds), title: str(b.title, 200, true), amount: money(b.amount), dueDay: b.dueDay, sample: b.sample === true };
  });
  const shopping = list(input.shopping, 2000).map(s => {
    if (!plain(s) || typeof s.checked !== 'boolean') throw new Error('Daftar belanja tidak valid.');
    return { id: id(s.id, shopIds), title: str(s.title, 200, true), quantity: str(s.quantity, 100), amount: money(s.amount, true), checked: s.checked, sample: s.sample === true };
  });
  const sessions = list(input.sessions, 20000).map(s => {
    if (!plain(s) || !validDate(s.date) || !s.date || !Number.isInteger(s.minutes) || s.minutes < 1 || s.minutes > 180) throw new Error('Sesi fokus tidak valid.');
    return { id: id(s.id, sessionIds), date: s.date, minutes: s.minutes, taskId: str(s.taskId, 120) };
  });
  return { schemaVersion: SCHEMA_VERSION, workspace: str(input.workspace, 80, true), updatedAt: timestamp(input.updatedAt), projects, tasks, notes, monthlyBudget: money(input.monthlyBudget, true), budgetIsSample: input.budgetIsSample === true, classes, transactions, bills, shopping, sessions };
}
export function validTime(value) { return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }
function money(value, zero = false) {
  if (!Number.isSafeInteger(value) || value < (zero ? 0 : 1) || value > 1000000000000) throw new Error('Nominal harus berupa angka rupiah yang valid.');
  return value;
}
export function billDue(bill, month) {
  const [year, m] = month.split('-').map(Number);
  const lastDay = new Date(year, m, 0).getDate();
  return `${month}-${String(Math.min(bill.dueDay, lastDay)).padStart(2, '0')}`;
}
export function billPaid(state, billId, period) {
  return state.transactions.some(t => t.billId === billId && t.period === period && t.type === 'expense');
}
export function financeSummary(state, month) {
  const records = state.transactions.filter(t => t.date.startsWith(month));
  const income = records.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const expense = records.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  return { income, expense, balance: income - expense, records };
}
export function taskProgressSummary(state, month, projectId = '') {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Bulan progres tidak valid.');
  const tasks = state.tasks.filter(task => !projectId || task.projectId === projectId);
  const records = tasks.filter(task => task.due && task.due.slice(0, 7) === month);
  const completed = records.filter(task => task.status === 'done').length;
  return {
    total: records.length,
    completed,
    remaining: records.length - completed,
    percent: records.length ? Math.round(completed / records.length * 100) : 0,
    undated: tasks.filter(task => !task.due).length,
  };
}
export function createBackup(state, now = new Date()) {
  return { format: 'ruang-kerja-backup', version: 2, exportedAt: now.toISOString(), state: validateState(state) };
}
export function parseBackup(text) {
  const backup = JSON.parse(text);
  if (!plain(backup) || backup.format !== 'ruang-kerja-backup' || ![1, 2].includes(backup.version)) throw new Error('Pilih berkas cadangan Ruang Kerja yang sesuai.');
  return validateState(backup.state);
}
export function filteredTasks(state, ui, today = todayISO()) {
  const q = (ui.query || '').toLocaleLowerCase('id');
  return state.tasks.filter(t => {
    if (ui.scope === 'today' && (t.status === 'done' || !t.due || t.due > today)) return false;
    if (ui.scope === 'important' && (t.status === 'done' || !['urgent', 'high'].includes(t.priority))) return false;
    if (ui.scope === 'completed' && t.status !== 'done') return false;
    if (ui.scope?.startsWith('project:') && t.projectId !== ui.scope.slice(8)) return false;
    if (ui.project && t.projectId !== ui.project) return false;
    if (ui.status && t.status !== ui.status) return false;
    if (ui.priority && t.priority !== ui.priority) return false;
    if (q) {
      const project = state.projects.find(p => p.id === t.projectId)?.name || '';
      if (![t.title, t.description, t.assignee, project, ...t.subtasks.map(s => s.text)].join(' ').toLocaleLowerCase('id').includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (ui.sort === 'priority') return PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank || a.title.localeCompare(b.title, 'id');
    if (ui.sort === 'title') return a.title.localeCompare(b.title, 'id');
    if (ui.sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
    return (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank;
  });
}
export function removeSamples(state) {
  state.tasks = state.tasks.filter(t => !t.sample);
  state.notes = state.notes.filter(n => !n.sample);
  state.projects = state.projects.filter(p => !p.sample || state.tasks.some(t => t.projectId === p.id));
  state.projects.forEach(p => { p.sample = false; });
  for (const key of ['classes', 'transactions', 'bills', 'shopping']) state[key] = state[key].filter(item => !item.sample);
  if(state.budgetIsSample){state.monthlyBudget=0;state.budgetIsSample=false;}
  return state;
}
