import { todayISO, filteredTasks, financeSummary, billPaid, billDue, uid } from './model.js';
import { createMediaWidget } from './media-widget.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const rupiah = value => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value);
const dateText = value => value ? new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short'}).format(new Date(value+'T12:00:00')) : 'Tanpa tenggat';
const icons = {
  today:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8m-8 6h4"/>',
  tasks:'<path d="m4 7 2 2 4-4m3 2h7M4 15l2 2 4-4m3 2h7"/>',
  focus:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  schedule:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  finance:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M16 11h5v5h-5zM5 5V3h13"/>',
  shopping:'<path d="M3 4h2l3 11h10l3-8H6m3 11h.01m8 0h.01"/>',
  notes:'<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8m-8 4h5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  expand:'<path d="M14 3h7v7m0-7-9 9M10 3H3v18h18v-7"/>',
  pin:'<path d="m9 3 9 3-3 4v5l-5-2-5 2 2-5zM10 13 6 22"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  play:'<path d="m8 5 11 7-11 7z"/>',
  pause:'<path d="M8 5v14m8-14v14"/>',
  reset:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  drag:'<path d="M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01"/>',
  media:'<path d="M9 18V5l12-2v13M9 8l12-2"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  widget:'<path d="m10 3-1 3-3 1-2 3 2 2v3l3 1 2 3h3l1-3 3-1 2-3-2-2V7l-3-1-1-3z"/><circle cx="12" cy="11" r="3"/>',
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.today}</svg>`;

export function nextClass(classes, now = new Date()) {
  const day = now.getDay() || 7;
  const time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  for(let offset=0;offset<=7;offset++) {
    const candidates=classes.filter(c=>c.day===((day-1+offset)%7)+1 && (offset>0||c.end>time)).sort((a,b)=>a.start.localeCompare(b.start));
    if(candidates.length)return { ...candidates[0], offset };
  }
  return null;
}

export function createIslandController(api) {
  const root = document.querySelector('#dynamic-island');
  const only = document.body.classList.contains('island-only');
  const native = Boolean(window.chrome?.webview && new URLSearchParams(location.search).get('native')==='1');
  const query=new URLSearchParams(location.search);
  let expanded = only && (!native||query.get('expanded')==='1'), pinned = false, tab = ['today','tasks','focus','schedule','finance','shopping','notes','media','widget'].includes(query.get('tab'))?query.get('tab'):'today', leaveTimer, idleTimer, mini=false, lastActivity=0, busy=false, settingsStamp='';
  try { pinned=localStorage.getItem('kampus-kos:island-pinned')==='true'; } catch {}
  document.body.classList.toggle('native-island',native&&only);document.documentElement.classList.toggle('native-island',native&&only);
  function host(message) { if(native)window.chrome.webview.postMessage(message); }
  const media=only?createMediaWidget({root,native,host,refresh,notify:message=>api.notify?.(message)}):null;
  function locked(){return Boolean(document.querySelector('dialog[open]')||root?.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'));}
  function armIdle(){
    clearTimeout(idleTimer);
    if(!only)return;
    if(native){host({type:'activity'});return;}
    if(media?.preferences().autoHide&&!pinned)idleTimer=setTimeout(()=>{if(locked())armIdle();else setExpanded(false,true);},(media?.preferences().idleSeconds||12)*1000);
  }
  function setExpanded(value,small=false) {
    if(!only)return;
    clearTimeout(leaveTimer);
    if(expanded===value&&mini===small)return;
    expanded=value; mini=!value&&small; refresh();
    host(mini?{type:'mini'}:{type:'resize',expanded});if(!mini)armIdle();
  }
  function taskRow(t) { return `<div class="i-task"><button class="i-check" data-i-check="${esc(t.id)}" aria-label="Selesaikan ${esc(t.title)}">${svg('check')}</button><button class="i-task-name" data-i-task="${esc(t.id)}"><strong>${esc(t.title)}</strong><span class="${t.due&&t.due<todayISO()?'i-late':''}">${t.due===todayISO()?'Hari ini':dateText(t.due)}</span></button><span class="i-priority ${t.priority}" title="Prioritas ${esc(t.priority)}"></span></div>`; }
  function blank(text) {return `<div class="i-empty">${text}</div>`;}
  function content(state) {
    if(tab==='media')return media.render();
    if(tab==='widget')return media.settings();
    const tasks=filteredTasks(state,{scope:'tasks',sort:'due'}).filter(t=>t.status!=='done');
    const summary=financeSummary(state,todayISO().slice(0,7));
    const current=nextClass(state.classes);
    const timer=api.timer();
    if(tab==='today') return `<div class="i-section-head"><div><span class="i-eyebrow">SATU LANGKAH HARI INI</span><h2>Dinosaurus Boleh Punah, Rencanamu Jangan</h2></div><span class="i-mini-count">${tasks.filter(t=>t.due&&t.due<=todayISO()).length} tugas hari ini</span></div><div class="i-grid"><button class="i-card i-focus-card" data-i-tab="focus"><span>${svg('focus')}${timer.phase==='focus'?'Sesi fokus':'Waktu istirahat'}</span><strong data-island-timer>${timer.text}</strong><small>${timer.running?'Sedang berjalan':Math.round(timer.duration/60)+' menit '+(timer.phase==='focus'?'untuk satu tugas':'untuk beristirahat')}</small><div class="i-wave ${timer.running?'running':''}"><i></i><i></i><i></i><i></i><i></i></div></button><button class="i-card" data-i-tab="schedule"><span>${svg('schedule')}Agenda berikutnya</span><strong class="i-class-title">${current?esc(current.title):'Waktu luang'}</strong><small>${current?`${current.offset===0?'Hari ini':current.offset===1?'Besok':['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'][current.day-1]} · ${current.start}`:'Belum ada jadwal'}</small></button></div><div class="i-label-row"><h3>Yang perlu dikerjakan</h3><button data-i-tab="tasks">Lihat tugas</button></div><div class="i-list">${tasks.slice(0,3).map(taskRow).join('')||blank('Semua beres. Ambil jeda untuk dirimu.')}</div>`;
    if(tab==='tasks')return `<div class="i-section-head"><div><span class="i-eyebrow">TUGAS & TENGGAT</span><h2>Satu per satu, jadi selesai.</h2></div><span class="i-mini-count">${tasks.length} aktif</span></div><form id="island-task-form" class="i-add"><label class="sr-only" for="island-task-title">Tugas cepat</label><input id="island-task-title" name="title" maxlength="300" required placeholder="Tambahkan tugas untuk hari ini…"><button type="submit" aria-label="Tambah tugas cepat">${svg('plus')}</button></form><div class="i-list i-scroll">${tasks.map(taskRow).join('')||blank('Belum ada tugas. Mulai dengan satu rencana kecil.')}</div>`;
    if(tab==='focus')return `<div class="i-section-head"><div><span class="i-eyebrow">WAKTU FOKUSMU</span><h2>Fokus pada satu hal.</h2></div></div><div class="i-phases">${[['focus','Fokus'],['short','Jeda singkat'],['long','Jeda panjang']].map(x=>`<button class="${timer.phase===x[0]?'selected':''}" data-i-phase="${x[0]}">${x[1]}</button>`).join('')}</div><div class="i-timer"><svg class="i-timer-ring" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="98"/><circle class="i-timer-progress" cx="110" cy="110" r="98" stroke-dasharray="615.75" stroke-dashoffset="0"/></svg><div><strong data-island-timer role="timer">${timer.text}</strong></div></div><p class="i-timer-caption">${timer.running?'Timer sedang berjalan.':'Sesuaikan durasi melalui Atur waktu.'}</p><div class="i-timer-actions"><button class="i-primary" data-i-action="timer-toggle">${svg(timer.running?'pause':'play')}${timer.running?'Jeda':'Mulai fokus'}</button><button class="i-icon" data-i-action="timer-reset" aria-label="Ulangi timer">${svg('reset')}</button><button class="i-timer-settings" data-i-action="timer-settings">Atur waktu</button></div>`;
    if(tab==='schedule'){
      const day=new Date().getDay()||7;
      const classes=state.classes.filter(c=>c.day===day).sort((a,b)=>a.start.localeCompare(b.start));
      return `<div class="i-section-head"><div><span class="i-eyebrow">JADWAL MINGGUAN</span><h2>Ritme hari ini.</h2></div><button class="i-icon" data-i-action="new-class" aria-label="Tambah jadwal">${svg('plus')}</button></div><div class="i-list i-scroll">${classes.map(c=>`<button class="i-class" data-i-class="${esc(c.id)}"><time>${c.start}<span>${c.end}</span></time><div><strong>${esc(c.title)}</strong><p>${esc(c.location||'Lokasi belum diisi')}</p>${c.lecturer?`<small>${esc(c.lecturer)}</small>`:''}</div></button>`).join('')||blank('Tidak ada kegiatan hari ini. Nikmati ruang kosongnya.')}</div>${current&&current.offset>0?`<div class="i-next-class"><span>Agenda berikutnya</span><strong>${esc(current.title)}</strong><small>${['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'][current.day-1]} · ${current.start}</small></div>`:''}`;
    }
    if(tab==='finance'){
      const month=todayISO().slice(0,7),unpaid=state.bills.filter(b=>!billPaid(state,b.id,month)).sort((a,b)=>a.dueDay-b.dueDay);
      return `<div class="i-section-head"><div><span class="i-eyebrow">KEUANGAN</span><h2>Akhir bulan lebih tenang.</h2></div><button class="i-icon" data-i-action="new-transaction" aria-label="Catat transaksi">${svg('plus')}</button></div><div class="i-money-card"><span>Arus kas bersih bulan ini</span><strong>${rupiah(summary.balance)}</strong><div><span>Masuk <b>${rupiah(summary.income)}</b></span><span>Keluar <b>${rupiah(summary.expense)}</b></span></div></div><div class="i-label-row"><h3>Tagihan belum lunas</h3><small>${unpaid.length} tagihan</small></div><div class="i-scroll i-bills">${unpaid.map(b=>`<div class="i-bill"><div><strong>${esc(b.title)}</strong><small>${dateText(billDue(b,month))} · ${rupiah(b.amount)}</small></div><button data-i-bill="${esc(b.id)}">Catat bayar</button></div>`).join('')||blank('Tagihan bulan ini sudah beres.')}</div>`;
    }
    if(tab==='shopping'){
      const items=state.shopping.filter(s=>!s.checked);
      return `<div class="i-section-head"><div><span class="i-eyebrow">DAFTAR BELANJA</span><h2>Belanja secukupnya.</h2></div><span class="i-mini-count">${items.length} barang</span></div><form id="island-shopping-form" class="i-add"><label class="sr-only" for="island-shopping-title">Barang baru</label><input id="island-shopping-title" name="title" maxlength="200" required placeholder="Butuh beli apa?"><button type="submit" aria-label="Tambah barang">${svg('plus')}</button></form><div class="i-list i-scroll">${items.map(s=>`<div class="i-task"><button class="i-check" data-i-shop="${esc(s.id)}" aria-label="Sudah membeli ${esc(s.title)}">${svg('check')}</button><div class="i-task-name"><strong>${esc(s.title)}</strong><span>${esc(s.quantity||'Jumlah belum diisi')}</span></div><small>${rupiah(s.amount)}</small></div>`).join('')||blank('Belum ada kebutuhan yang dicatat.')}</div><div class="i-shopping-total"><span>Estimasi kebutuhan</span><strong>${rupiah(items.reduce((sum,s)=>sum+s.amount,0))}</strong></div>`;
    }
    return `<div class="i-section-head"><div><span class="i-eyebrow">CATATAN KECIL</span><h2>Tangkap idemu.</h2></div><button class="i-icon" data-i-action="new-note" aria-label="Catatan baru">${svg('plus')}</button></div><div class="i-list i-scroll">${[...state.notes].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(n=>`<button class="i-note" data-i-note="${esc(n.id)}"><span>${svg('notes')}</span><div><strong>${esc(n.title)}</strong><p>${n.pages.length} catatan · ${n.files.length} berkas</p></div></button>`).join('')||blank('Ide berikutnya dimulai dari sini.')}</div>`;
  }
  function refresh() {
    if(!root||!only){if(root)root.hidden=true;return;}
    if(root.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'))return;
    root.hidden=false;
    const state=api.state(),timer=api.timer();
    root.className=`dynamic-island ${expanded?'is-expanded':'is-collapsed'} ${pinned?'is-pinned':''} ${mini?'is-mini':''} ${tab==='media'?'is-media':''}`;
    const preferences=media.preferences();root.style.setProperty('--island-scale',String(native?1:preferences.scale));
    const stamp=JSON.stringify(preferences);if(stamp!==settingsStamp){settingsStamp=stamp;armIdle();}
    root.innerHTML=`<div class="i-head"><button class="i-brand" data-i-action="toggle" aria-expanded="${expanded}" aria-label="${expanded?'Ringkas':'Buka'} Dynamic Island"><span class="i-brand-mark"><img src="./icons/icon-192.png" alt="" width="32" height="32"></span><span><b>DinoScope</b><small>${timer.running?'Sesi fokus berjalan':'Dinosaurus Boleh Punah, Rencanamu Jangan'}</small></span></button><div class="i-collapsed-status"><span data-island-clock></span></div><div class="i-head-actions"><button class="i-icon" data-i-tab="widget" aria-label="Pengaturan widget">${svg('widget')}</button><button class="i-icon i-drag" data-i-action="drag" aria-label="Geser widget">${svg('drag')}</button><button class="i-icon ${pinned?'selected':''}" data-i-action="pin" aria-label="${pinned?'Lepaskan sematan':'Sematkan panel terbuka'}" aria-pressed="${pinned}">${svg('pin')}</button><button class="i-icon" data-i-action="workspace" aria-label="Buka ruang kerja lengkap">${svg('expand')}</button><button class="i-icon" data-i-action="hide" aria-label="Jadikan jam mini">${svg('close')}</button></div></div><div class="i-expanded-content" ${expanded?'':'hidden'}><div class="i-topline"><span>${new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</span><time data-island-clock></time></div><nav class="i-tabs" aria-label="Alat Dynamic Island">${[['media','Musik'],['today','Ringkas'],['tasks','Tugas'],['focus','Fokus'],['schedule','Jadwal'],['finance','Keuangan'],['shopping','Belanja'],['notes','Catatan']].map(x=>`<button class="${tab===x[0]?'selected':''}" data-i-tab="${x[0]}" aria-pressed="${tab===x[0]}">${svg(x[0])}<span>${x[1]}</span></button>`).join('')}</nav><div class="i-content" id="island-content">${content(state)}</div><footer class="i-footer"><span>${native?'Tersimpan di komputer ini':'Tersimpan di browser ini'}</span><button data-i-action="workspace">Ruang kerja lengkap ${svg('expand')}</button></footer></div>`;
    media.activate(expanded&&tab==='media');tick();
  }
  function tick() {
    if(!root||root.hidden)return;
    media?.tick();const timer=api.timer();
    root.querySelectorAll('[data-island-clock]').forEach(el=>{el.textContent=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).replace('.',':');});
    root.querySelectorAll('[data-island-timer]').forEach(el=>{el.textContent=timer.text;});
    const ring=root.querySelector('.i-timer-progress');
    if(ring)ring.setAttribute('stroke-dashoffset',String(615.75*(1-timer.seconds/timer.duration)));
  }
  root?.addEventListener('pointerenter',()=>{clearTimeout(leaveTimer);if(only&&!expanded)setExpanded(true);});
  root?.addEventListener('pointerleave',()=>{clearTimeout(leaveTimer);leaveTimer=setTimeout(()=>{if(!pinned&&!document.querySelector('dialog[open]')&&!(root.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select')))setExpanded(false);},650);});
  root?.addEventListener('focusout',()=>{setTimeout(()=>{if(!root.contains(document.activeElement))refresh();},0);});
  document.addEventListener('click',async event=>{
    const el=event.target.closest('[data-i-action],[data-i-tab],[data-i-check],[data-i-task],[data-i-class],[data-i-note],[data-i-bill],[data-i-shop],[data-i-phase]');
    if(!el)return;
    if(el.dataset.iTab){tab=el.dataset.iTab;expanded=true;mini=false;refresh();host({type:'resize',expanded:true});armIdle();return;}
    if(el.dataset.iCheck){api.completeTask(el.dataset.iCheck);return;}
    if(el.dataset.iTask){api.openTask(el.dataset.iTask);return;}
    if(el.dataset.iClass){api.openClass(el.dataset.iClass);return;}
    if(el.dataset.iNote){api.openNote(el.dataset.iNote);return;}
    if(el.dataset.iBill){api.payBill(el.dataset.iBill,todayISO().slice(0,7));return;}
    if(el.dataset.iShop){api.buyItem(el.dataset.iShop);return;}
    if(el.dataset.iPhase){await api.phase(el.dataset.iPhase);refresh();return;}
    const action=el.dataset.iAction;
    if(action==='toggle')setExpanded(!expanded);
    if(action==='pin'){pinned=!pinned;try{localStorage.setItem('kampus-kos:island-pinned',String(pinned));}catch{}host({type:'pin',value:pinned});refresh();armIdle();}
    if(action==='hide'){pinned=false;try{localStorage.setItem('kampus-kos:island-pinned','false');}catch{}host({type:'pin',value:false});setExpanded(false,true);}
    if(action==='workspace')api.workspace(tab==='today'?'home':tab==='schedule'?'schedule':tab==='focus'?'focus':tab==='finance'?'finance':tab==='shopping'?'shopping':tab==='notes'?'notes':tab==='media'||tab==='widget'?'home':'tasks');
    if(action==='timer-toggle'){api.toggleTimer();refresh();}
    if(action==='timer-reset'){await api.resetTimer();refresh();}
    if(action==='timer-settings')api.editTimer();
    if(action==='new-note')api.openNote();
    if(action==='new-class')api.openClass();
    if(action==='new-transaction')api.openTransaction();
  });
  root?.addEventListener('pointerdown',event=>{if(native&&event.button===0&&event.target.closest('[data-i-action="drag"]')){event.preventDefault();host({type:'drag'});}});
  document.addEventListener('submit',event=>{
    const form=event.target;
    if(!['island-task-form','island-shopping-form'].includes(form.id))return;
    event.preventDefault();
    const title=new FormData(form).get('title')?.toString().trim();if(!title)return;
    // Blur before the state refresh, so the newly saved item replaces the draft.
    document.activeElement?.blur();
    if(form.id==='island-task-form')api.quickTask(title);
    else api.quickShopping({id:uid(),title,quantity:'',amount:0,checked:false,sample:false});
    refresh();
  });
  if(native)window.chrome.webview.addEventListener('message',event=>{
    if(event.data?.type==='toggle'){setExpanded(!expanded);}
    if(event.data?.type==='navigate')api.navigate(event.data.scope);
    if(event.data?.type==='island-navigate'&&['today','tasks','focus','schedule','finance','shopping','notes','media','widget'].includes(event.data.tab)){tab=event.data.tab;expanded=true;mini=false;refresh();}
    if(event.data?.type==='host-status'&&typeof event.data.message==='string')api.notify?.(event.data.message);
  });
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-action="open-island"]')){
      if(native)host({type:'show-island'});else location.href=new URL('./island.html',location.href).href;
    }
  });
  if(only){
    let lockTimer;
    const syncLock=()=>{clearTimeout(lockTimer);lockTimer=setTimeout(()=>{const next=locked();if(next!==busy){busy=next;host({type:'ui-lock',value:busy});}},30);};
    document.addEventListener('focusin',syncLock);document.addEventListener('focusout',syncLock);
    new MutationObserver(syncLock).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
    for(const event of ['pointermove','pointerdown','keydown'])root?.addEventListener(event,()=>{if(mini&&!expanded)setExpanded(true);if(Date.now()-lastActivity>1000){lastActivity=Date.now();armIdle();}});
    if(native){host({type:'pin',value:pinned});host({type:'ready'});}else armIdle();
  }
  return {refresh,tick};
}
