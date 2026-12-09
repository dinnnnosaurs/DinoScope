import {DEFAULT_WIDGET_PREFERENCES,widgetPreferences,mediaPosition,lyricIndex,mediaTime,lyricDocument} from './media-model.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const paths={media:'<path d="M9 18V5l12-2v13M9 8l12-2"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',play:'<path d="m9 5 10 7-10 7z"/>',pause:'<path d="M8 5v14m8-14v14"/>',previous:'<path d="M5 5v14m13-14-10 7 10 7z"/>',next:'<path d="M19 5v14M6 5l10 7-10 7z"/>'};
const svg=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]||paths.media}</svg>`;

export function createMediaWidget({root,native,host,refresh,notify=()=>{}}){
  let preferences={...DEFAULT_WIDGET_PREFERENCES},state={available:false,playing:false,sources:[]},document=lyricDocument(null),active=false,pulse,lastLine=-2,lastSecond=-1,lastMessage='';
  try{if(!native)preferences=widgetPreferences(JSON.parse(localStorage.getItem('dinoscope:widget-preferences:v1')||'{}'));}catch{}
  const connected=()=>native&&preferences.mediaEnabled;
  function save(value){
    try{
      const next=widgetPreferences(value);
      if(native)host({type:'widget-settings',preferences:next});
      else{preferences=next;localStorage.setItem('dinoscope:widget-preferences:v1',JSON.stringify(next));refresh();notify('Pengaturan pratinjau disimpan.');}
    }catch{notify('Pengaturan widget belum valid.');}
  }
  function lyricsMarkup(){
    const current=lyricIndex(document.lines,mediaPosition(state),preferences.lyricOffsetMs);
    if(document.status==='synced'&&document.lines.length){
      const line=i=>i>=0&&i<document.lines.length?document.lines[i].text:'';
      return `<div class="i-lyrics-stack" data-lyric-stack><p class="i-lyric-before" data-lyric-before>${esc(line(current-1))}</p><p class="i-lyric-current" data-lyric-current>${esc(current<0?'♪':line(current)||'♪')}</p><p class="i-lyric-after" data-lyric-after>${esc(line(current+1))}</p></div>`;
    }
    if(document.status==='plain')return `<p class="i-lyrics-plain">${esc(document.plain)}</p><small>Lirik tersedia tanpa waktu sinkron.</small>`;
    const message=!native?'Kontrol dan sinkronisasi tersedia di aplikasi Windows.':!preferences.mediaEnabled?'Aktifkan kontrol media di Pengaturan widget.':!state.available?'Putar lagu untuk mulai.':document.status==='loading'?'Mencari lirik sinkron…':document.status==='instrumental'?'Lagu instrumental · nikmati musiknya.':!preferences.lyricsOnline?'Aktifkan lirik online atau impor berkas LRC.':document.status==='error'?'Lirik belum dapat diambil. Coba lagi atau impor LRC.':'Lirik sinkron belum ditemukan untuk versi lagu ini.';
    return `<p class="i-lyrics-empty">${message}</p>`;
  }
  function render(){
    const available=connected()&&state.available;
    const picture=typeof state.artwork==='string'&&state.artwork.length<360000&&/^data:image\/(?:png|jpeg|webp|bmp);base64,[a-z\d+/=]+$/i.test(state.artwork)?`<img src="${state.artwork}" alt="Sampul album">`:svg('media');
    return `<div class="i-player"><div class="i-player-top"><span class="i-album-art">${picture}</span><div><span class="i-eyebrow">${esc(state.app||'MUSIK & LIRIK')}</span><h2>${esc(available?state.title:'Musik di dekatmu.')}</h2><p>${esc(available?state.artist:'Spotify, browser, dan media Windows')}</p></div></div><label class="i-media-source"><span>Pemutar</span><select data-media-session aria-label="Pilih pemutar media" ${!connected()?'disabled':''}><option value="auto" ${state.selectedSession==='auto'?'selected':''}>Otomatis · sesi aktif Windows</option>${(state.sources||[]).slice(0,32).map(s=>`<option value="${esc(s.id)}" ${state.selectedSession===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label><div class="i-player-controls"><button data-media-action="previous" aria-label="Lagu sebelumnya" ${!available||!state.canPrevious?'disabled':''}>${svg('previous')}</button><button class="i-player-toggle" data-media-action="toggle" aria-label="${state.playing?'Jeda musik':'Putar musik'}" ${!available||!state.canToggle?'disabled':''}>${svg(state.playing?'pause':'play')}</button><button data-media-action="next" aria-label="Lagu berikutnya" ${!available||!state.canNext?'disabled':''}>${svg('next')}</button></div><div class="i-player-timeline"><time data-media-elapsed>${mediaTime(mediaPosition(state))}</time><div class="i-player-track" role="progressbar" aria-label="Progres lagu" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-media-progress></span></div><time>${mediaTime(state.duration)}</time></div><div class="i-lyrics" aria-label="Lirik lagu" data-lyrics>${lyricsMarkup()}</div><div class="i-lyric-offset"><span>Geser lirik</span><button data-media-action="earlier" aria-label="Lirik setengah detik lebih awal" ${!available?'disabled':''}>−0,5 dtk</button><output>${(preferences.lyricOffsetMs/1000).toFixed(1).replace('.',',')} dtk</output><button data-media-action="later" aria-label="Lirik setengah detik lebih lambat" ${!available?'disabled':''}>+0,5 dtk</button></div><div class="i-lyrics-actions"><button data-media-action="online" aria-pressed="${preferences.lyricsOnline}" ${!connected()?'disabled':''}>${preferences.lyricsOnline?'Lirik online aktif':'Aktifkan lirik online'}</button><button data-media-action="import" ${!available?'disabled':''}>Impor LRC</button>${native&&state.available&&preferences.lyricsOnline?'<button data-media-action="retry" aria-label="Cari lirik kembali">↻</button>':''}</div><p class="i-media-disclosure">${preferences.lyricsOnline?'Judul, artis, album, dan durasi dikirim ke LRCLIB saat panel musik dibuka.':'Lirik online opsional · metadata lagu dikirim ke LRCLIB jika diaktifkan.'} ${document.source?`<span>${esc(document.source)}</span>`:''}</p><p class="i-media-message" role="status">${esc(state.message||'')}</p></div>`;
  }
  function settings(){
    const p=preferences;
    return `<div class="i-section-head"><div><span class="i-eyebrow">PENGATURAN WIDGET</span><h2>Kecil, tenang, sesuai ritmemu.</h2></div></div><form id="island-widget-form" class="i-widget-form"><label>Ukuran proporsional<select name="scale">${[[.7,'70% · sangat kecil'],[.85,'85% · kecil'],[1,'100% · ringkas'],[1.15,'115% · lebih besar']].map(([v,n])=>`<option value="${v}" ${Math.abs(v-p.scale)<.001?'selected':''}>${n}</option>`).join('')}</select></label><label class="i-widget-check"><input name="autoHide" type="checkbox" ${p.autoHide?'checked':''}><span>Jadikan jam mini saat tidak dipakai<small>Tetap menampilkan jam; arahkan penunjuk untuk membuka.</small></span></label><label>Jeda sebelum menjadi jam mini<select name="idleSeconds">${[5,12,20,30,60,120,300].map(n=>`<option value="${n}" ${n===p.idleSeconds?'selected':''}>${n} detik</option>`).join('')}</select></label><label class="i-widget-check"><input name="mediaEnabled" type="checkbox" ${p.mediaEnabled?'checked':''}><span>Kontrol media Windows<small>Play, pause, sebelumnya, berikutnya, dan informasi lagu.</small></span></label><label class="i-widget-check"><input name="lyricsOnline" type="checkbox" ${p.lyricsOnline?'checked':''}><span>Lirik online dari LRCLIB<small>Mengirim judul, artis, album, dan durasi saat panel musik dibuka. LRC lokal tetap dapat dipakai tanpa ini.</small></span></label><label>Penyesuaian lirik (milidetik)<input type="number" name="lyricOffsetMs" min="-30000" max="30000" step="500" value="${p.lyricOffsetMs}"><small>Nilai positif menampilkan lirik lebih lambat.</small></label><p class="i-widget-hint">Pil 248 × 40 · jam mini 78 × 26 pada 100%. Panel yang disematkan atau sedang disunting tetap terbuka. Pada Windows, mesin panel dilepas saat diringkas untuk menghemat memori.</p><button class="i-primary" type="submit">Simpan pengaturan</button><span class="i-widget-scope">${native?'Berlaku untuk aplikasi Windows ini.':'Ini pengaturan pratinjau web; kontrol media memerlukan aplikasi Windows.'}</span></form>`;
  }
  function tick(){
    if(!active||!root||globalThis.document.hidden)return;
    const seconds=mediaPosition(state),whole=Math.floor(seconds),current=lyricIndex(document.lines,seconds,preferences.lyricOffsetMs);
    if(whole!==lastSecond){
      lastSecond=whole;const elapsed=root.querySelector('[data-media-elapsed]');if(elapsed)elapsed.textContent=mediaTime(seconds);
      const progress=root.querySelector('[data-media-progress]');const percent=state.duration>0?Math.min(100,seconds/state.duration*100):0;
      if(progress){progress.style.width=`${percent}%`;progress.parentElement.setAttribute('aria-valuenow',String(Math.round(percent)));}
    }
    if(current!==lastLine){
      lastLine=current;for(const [name,index] of [['before',current-1],['current',current],['after',current+1]]){const el=root.querySelector(`[data-lyric-${name}]`);if(el)el.textContent=document.lines[index]?.text||(name==='current'?'♪':'');}
    }
  }
  function schedule(){clearTimeout(pulse);if(active&&native&&state.playing&&!globalThis.document.hidden)pulse=setTimeout(()=>{tick();schedule();},250);}
  function activate(value){
    if(active!==value){active=value;lastLine=-2;lastSecond=-1;if(native)host({type:'media-watch',value});}
    tick();schedule();
  }
  function changed(){lastLine=-2;lastSecond=-1;refresh();tick();schedule();}
  if(native)window.chrome.webview.addEventListener('message',event=>{
    const message=event.data;
    if(message?.type==='widget-preferences'){
      try{preferences=widgetPreferences(message.preferences);changed();}catch{}
    }
    if(message?.type==='media-state'&&message.state&&typeof message.state==='object'){
      const previous=state,previousArt=state.artwork;state={...message.state,artwork:message.artworkChanged?message.state.artwork:previousArt};
      if(message.lyrics)document=lyricDocument(message.lyrics);
      if(state.message&&state.available&&state.message!==lastMessage)notify(state.message);lastMessage=state.message||'';
      const fields=['available','playing','title','artist','app','trackId','selectedSession','duration','canToggle','canNext','canPrevious','message'];
      const presentationChanged=message.lyrics||message.artworkChanged||fields.some(k=>previous[k]!==state[k])||JSON.stringify(previous.sources)!==JSON.stringify(state.sources);
      if(presentationChanged)changed();else{tick();schedule();}
    }
  });
  root?.addEventListener('click',event=>{
    const action=event.target.closest('[data-media-action]')?.dataset.mediaAction;if(!action)return;
    if(['toggle','previous','next'].includes(action)&&connected())host({type:'media-command',action});
    if(action==='online'&&connected())save({...preferences,lyricsOnline:!preferences.lyricsOnline});
    if(action==='import'&&connected())host({type:'lyrics-import'});
    if(action==='retry'&&connected())host({type:'media-retry'});
    if(['earlier','later'].includes(action)&&connected())save({...preferences,lyricOffsetMs:Math.max(-30000,Math.min(30000,preferences.lyricOffsetMs+(action==='later'?500:-500)))});
  });
  root?.addEventListener('change',event=>{if(native&&event.target.matches('[data-media-session]'))host({type:'media-session',id:event.target.value});});
  globalThis.document.addEventListener('submit',event=>{
    if(event.target.id!=='island-widget-form')return;event.preventDefault();
    const values=new FormData(event.target);save({scale:Number(values.get('scale')),idleSeconds:Number(values.get('idleSeconds')),autoHide:values.has('autoHide'),mediaEnabled:values.has('mediaEnabled'),lyricsOnline:values.has('lyricsOnline'),lyricOffsetMs:Number(values.get('lyricOffsetMs'))});
  });
  globalThis.document.addEventListener('visibilitychange',()=>{tick();schedule();});
  return {render,settings,activate,tick,preferences:()=>preferences};
}
