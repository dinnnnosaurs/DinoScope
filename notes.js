import { uid, MAX_MATERIAL_TOTAL } from './model.js';
import { prepareMaterial, readMaterial, writeMaterials, deleteMaterials } from './material-store.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const copy=value=>JSON.parse(JSON.stringify(value));
const date=value=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(new Date(value));
const size=value=>value<1024*1024?`${Math.round(value/1024)} KB`:`${(value/1024/1024).toLocaleString('id-ID',{maximumFractionDigits:1})} MB`;
const clean=text=>text.replace(/^#+\s*/gm,'').replace(/\*\*/g,'');
function markdown(text) {
  return text.split('\n').map(line=>{
    const safe=esc(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
    if(safe.startsWith('# '))return `<h2>${safe.slice(2)}</h2>`;
    if(safe.startsWith('## '))return `<h3>${safe.slice(3)}</h3>`;
    if(safe.startsWith('- '))return `<p>• ${safe.slice(2)}</p>`;
    return safe?`<p>${safe}</p>`:'<br>';
  }).join('');
}
export function createNotesController(api) {
  let selectedId='',uploadBusy=false,preview=false;
  const current=()=>api.state().notes.find(note=>note.id===selectedId);
  const action=(name,text,glyph='plus',extra='')=>`<button class="btn ${name==='new-page'||name==='new-folder'?'primary':''}" data-notes-action="${name}" ${extra}>${api.icon(glyph)}${text}</button>`;
  function actions() {
    return current()?`${action('import','Impor file','import',uploadBusy?'disabled':'')}${action('new-page','Catatan baru')}`:action('new-folder','Mata kuliah baru');
  }
  function view(query='') {
    const q=query.toLocaleLowerCase('id');
    const notebook=current();
    if(notebook) {
      const pages=notebook.pages.filter(page=>`${page.title} ${page.body}`.toLocaleLowerCase('id').includes(q));
      const files=notebook.files.filter(file=>file.name.toLocaleLowerCase('id').includes(q));
      return `<div class="notebook-toolbar">${action('back','Semua mata kuliah','left')}${action('edit-folder','Ubah nama','edit')}</div><div class="notebook-cover"><span class="notebook-cover-icon">${api.icon('book')}</span><div><span class="notebook-eyebrow">KUMPULAN MATERI KULIAH</span><h2>${esc(notebook.title)}</h2><p>${notebook.pages.length} catatan · ${notebook.files.length} berkas · ${size(notebook.files.reduce((sum,file)=>sum+file.size,0))} materi</p></div></div><div class="notebook-section-head"><h3>${api.icon('note')}Catatan teks <span>${pages.length}</span></h3>${action('new-page','Tambah catatan')}</div>${pages.length?`<div class="notes-grid material-pages">${pages.map(page=>`<button class="note-card" data-notes-action="edit-page" data-notes-id="${esc(page.id)}">${api.icon('note')}<h3>${esc(page.title)}</h3><p>${esc(clean(page.body).slice(0,240)||'Catatan belum diisi.')}</p><small>Diperbarui ${date(page.updatedAt)}</small></button>`).join('')}</div>`:`<div class="material-empty">${api.icon('note')}<p>${q?'Tidak ada catatan yang sesuai pencarian.':'Tambahkan ringkasan, catatan pertemuan, atau daftar pertanyaan di sini.'}</p></div>`}<div class="notebook-section-head"><h3>${api.icon('import')}Berkas materi <span>${files.length}</span></h3></div><div class="material-import"><div><strong>${uploadBusy?'Sedang menyimpan berkas…':'Simpan slide dan bahan bacaanmu'}</strong><p>PDF, PPT, PPTX · maks. 25 MB per berkas · total 100 MB per ruang kerja</p></div>${action('import',uploadBusy?'Menyimpan…':'Pilih file','import',uploadBusy?'disabled':'')}</div>${files.length?`<div class="material-files">${files.map(file=>`<div class="material-file"><span class="file-format ${file.format}">${file.format.toUpperCase()}</span><div class="material-file-name"><strong>${esc(file.name)}</strong><small>${size(file.size)} · ${date(file.createdAt)}</small></div><button class="btn small" data-notes-action="download" data-notes-id="${esc(file.id)}">${api.icon('export')}Unduh</button><button class="icon-btn" data-notes-action="delete-file" data-notes-id="${esc(file.id)}" aria-label="Hapus ${esc(file.name)}">${api.icon('trash')}</button></div>`).join('')}</div>`:q?'<p class="empty-small">Tidak ada berkas yang sesuai pencarian.</p>':''}<p class="hint">Berkas tersimpan pada perangkat ini dan ikut dalam Ekspor data. Unduh materi untuk membukanya dengan pembaca PDF atau PowerPoint.</p>`;
    }
    selectedId='';
    const notebooks=api.state().notes.filter(note=>[note.title,...note.pages.flatMap(page=>[page.title,page.body]),...note.files.map(file=>file.name)].join(' ').toLocaleLowerCase('id').includes(q)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    return `<div class="notes-intro">${api.icon('book')}<div><strong>Satu mata kuliah, semua materi di satu tempat.</strong><p>Beri judul nama mata kuliah, lalu tambahkan beberapa catatan, PDF, atau slide presentasi.</p></div></div>${notebooks.length?`<div class="notes-grid notebook-grid">${notebooks.map(note=>`<button class="note-card notebook-card" data-notes-action="open" data-notes-id="${esc(note.id)}"><span class="notebook-card-icon">${api.icon('book')}</span><h3>${esc(note.title)}</h3><p>${esc(clean(note.pages[0]?.body||'Klik untuk mengelola catatan dan materi mata kuliah.').slice(0,180))}</p><div class="notebook-counts"><span>${note.pages.length} catatan</span><span>${note.files.length} berkas</span></div><small>Diperbarui ${date(note.updatedAt)}</small></button>`).join('')}</div>`:`<div class="empty-state">${api.icon('book')}<h3>${q?'Mata kuliah tidak ditemukan':'Mulai kumpulan materi pertamamu'}</h3><p>Misalnya Statistika, Bahasa Inggris, atau Biokimia.</p>${action('new-folder','Mata kuliah baru')}</div>`}`;
  }
  function open(id='') {
    if(document.body.classList.contains('island-only')) { api.workspace('notes'); return; }
    if(id&&api.state().notes.some(note=>note.id===id)){selectedId=id;api.navigate('notes');}
    else folderDialog();
  }
  function showDialog(html) {const dialog=document.querySelector('#note-dialog');dialog.innerHTML=html;if(!dialog.open)dialog.showModal();}
  const close=()=>document.querySelector('#note-dialog').close();
  const closeButton=()=>`<button type="button" class="icon-btn" data-close="note-dialog" aria-label="Tutup catatan">${api.icon('close')}</button>`;
  function folderDialog(edit=false) {
    const note=edit?current():null;
    showDialog(`<form id="notebook-form" data-id="${esc(note?.id||'')}"><div class="dialog-head"><h2 id="note-dialog-title">${note?'Ubah mata kuliah':'Mata kuliah baru'}</h2>${closeButton()}</div><div class="dialog-body"><div class="field"><label for="notebook-title">Nama mata kuliah / judul kumpulan</label><input id="notebook-title" name="title" maxlength="300" value="${esc(note?.title||'')}" placeholder="Misalnya: Statistika Dasar" required autofocus><small>Satu judul dapat berisi beberapa catatan dan berkas materi.</small></div></div><div class="dialog-foot">${note?'<button class="danger-link" type="button" data-notes-action="delete-folder">Hapus mata kuliah</button>':''}<button class="btn" type="button" data-close="note-dialog">Batal</button><button class="btn primary" type="submit">Simpan mata kuliah</button></div></form>`);
  }
  function pageDialog(id='') {
    const note=current();if(!note)return;
    const page=note.pages.find(page=>page.id===id);preview=false;
    showDialog(`<form id="material-note-form" data-id="${esc(id)}" data-notebook="${esc(note.id)}"><div class="dialog-head"><h2 id="note-dialog-title">${page?'Edit catatan':'Catatan baru'} · ${esc(note.title)}</h2>${closeButton()}</div><div class="dialog-body"><div class="field"><label for="material-note-title">Judul catatan</label><input id="material-note-title" name="title" value="${esc(page?.title||'')}" maxlength="300" placeholder="Misalnya: Pertemuan 1 — Pengantar" required autofocus></div><div class="note-toolbar"><button type="button" data-notes-action="preview">Pratinjau</button></div><textarea class="note-editor" id="material-note-body" name="body" maxlength="100000" aria-label="Isi catatan" placeholder="Tulis catatan atau ringkasan materi…">${esc(page?.body||'')}</textarea><div class="note-preview" id="material-note-preview" hidden></div><p class="hint">Gunakan # untuk judul, - untuk daftar, dan **teks** untuk cetak tebal.</p></div><div class="dialog-foot">${page?`<button class="danger-link" type="button" data-notes-action="delete-page" data-notes-id="${esc(id)}">Hapus catatan</button>`:''}<button class="btn" type="button" data-close="note-dialog">Batal</button><button class="btn primary" type="submit">Simpan catatan</button></div></form>`);
  }
  function editNotebook(id,change,message='') {
    return api.commit(state=>{const note=state.notes.find(note=>note.id===id);if(!note)throw new Error('Mata kuliah sudah dihapus.');change(note);note.updatedAt=new Date().toISOString();note.sample=false;},message);
  }
  async function importFiles(fileList) {
    const id=selectedId,note=current(),files=[...fileList];if(!note||!files.length||uploadBusy)return;
    if(api.storageMode()!=='local'){api.toast('Penyimpanan browser perlu diaktifkan sebelum mengimpor berkas.');return;}
    if(note.files.length+files.length>100){api.toast('Maksimal 100 berkas per mata kuliah.');return;}
    const used=api.state().notes.flatMap(note=>note.files).reduce((sum,file)=>sum+file.size,0);
    if(used+files.reduce((sum,file)=>sum+file.size,0)>MAX_MATERIAL_TOTAL){api.toast('Total berkas ruang kerja maksimal 100 MB.');return;}
    uploadBusy=true;document.body.classList.add('material-uploading');api.refresh();
    const prepared=[];
    try {
      for(const file of files)prepared.push(await prepareMaterial(file));
      await writeMaterials(prepared.map(file=>({id:file.meta.id,blob:file.blob})));
      if(!editNotebook(id,note=>note.files.push(...prepared.map(file=>file.meta)),`${prepared.length} berkas materi disimpan.`))throw new Error('Metadata belum tersimpan; impor dibatalkan.');
    } catch(error) {
      await deleteMaterials(prepared.map(file=>file.meta.id)).catch(()=>{});
      api.toast(`Impor belum selesai. ${error.name==='QuotaExceededError'?'Penyimpanan penuh. Ekspor cadangan atau hapus materi yang tidak diperlukan.':error.message}`);
    } finally {uploadBusy=false;document.body.classList.remove('material-uploading');api.refresh();}
  }
  async function downloadFile(id) {
    const file=current()?.files.find(file=>file.id===id);if(!file)return;
    const blob=await readMaterial(id);if(!blob)throw new Error('Berkas belum tersedia di perangkat ini. Impor ulang file aslinya.');
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=file.name.replace(/[\x00-\x1f/\\]/g,'_');link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function removePage(id) {
    const note=current(),page=note?.pages.find(page=>page.id===id);if(!page)return;
    if(!await api.confirm('Hapus catatan?',`“${page.title}” akan dihapus dari ${note.title}.`,'Hapus',true))return;
    if(editNotebook(note.id,note=>{note.pages=note.pages.filter(page=>page.id!==id);})){close();api.toast('Catatan dihapus.',()=>editNotebook(note.id,note=>{if(!note.pages.some(page=>page.id===id))note.pages.push(page);},'Catatan dipulihkan.'));}
  }
  async function removeFile(id) {
    const note=current(),file=note?.files.find(file=>file.id===id);if(!file)return;
    if(!await api.confirm('Hapus berkas?',`“${file.name}” akan dihapus dari ${note.title}.`,'Hapus',true))return;
    const blob=await readMaterial(id);
    if(editNotebook(note.id,note=>{note.files=note.files.filter(file=>file.id!==id);})){await deleteMaterials([id]);api.toast('Berkas dihapus.',async()=>{try{if(blob)await writeMaterials([{id,blob}]);editNotebook(note.id,note=>{if(!note.files.some(file=>file.id===id))note.files.push(file);},'Berkas dipulihkan.');}catch(error){api.toast(error.message);}});}
  }
  async function removeFolder() {
    const note=current();if(!note)return;
    if(!await api.confirm('Hapus mata kuliah?',`“${note.title}”, ${note.pages.length} catatan, dan ${note.files.length} berkas di dalamnya akan dihapus.`,'Hapus',true))return;
    const snapshot=copy(note),items=[];
    for(const file of note.files){const blob=await readMaterial(file.id);if(blob)items.push({id:file.id,blob});}
    selectedId='';
    if(api.commit(state=>{state.notes=state.notes.filter(item=>item.id!==note.id);})){close();await deleteMaterials(note.files.map(file=>file.id));api.toast('Mata kuliah dihapus.',async()=>{try{await writeMaterials(items);api.commit(state=>{if(!state.notes.some(note=>note.id===snapshot.id))state.notes.push(snapshot);},'Mata kuliah dipulihkan.');}catch(error){api.toast(error.message);}});}else selectedId=note.id;
  }
  document.addEventListener('click',async event=>{
    const el=event.target.closest('[data-notes-action]');if(!el)return;
    const id=el.dataset.notesId;
    try {
      switch(el.dataset.notesAction) {
        case 'open':open(id);break;
        case 'back':selectedId='';api.navigate('notes');break;
        case 'new-folder':folderDialog();break;
        case 'edit-folder':folderDialog(true);break;
        case 'new-page':pageDialog();break;
        case 'edit-page':pageDialog(id);break;
        case 'import':if(!uploadBusy)document.querySelector('#material-files').click();break;
        case 'download':await downloadFile(id);break;
        case 'delete-page':await removePage(id);break;
        case 'delete-file':await removeFile(id);break;
        case 'delete-folder':await removeFolder();break;
        case 'preview':{preview=!preview;const editor=document.querySelector('#material-note-body'),area=document.querySelector('#material-note-preview');area.innerHTML=markdown(editor.value);area.hidden=!preview;editor.hidden=preview;el.textContent=preview?'Edit catatan':'Pratinjau';break;}
      }
    } catch(error){api.toast(error.message||'Materi belum dapat dibuka.');}
  });
  document.addEventListener('submit',event=>{
    const form=event.target;if(!['notebook-form','material-note-form'].includes(form.id))return;
    event.preventDefault();event.stopImmediatePropagation();const data=Object.fromEntries(new FormData(form)),stamp=new Date().toISOString();
    if(!data.title.trim()){api.toast('Judul perlu diisi.');return;}
    if(form.id==='notebook-form') {
      const id=form.dataset.id||uid();
      const saved=form.dataset.id?editNotebook(id,note=>{note.title=data.title.trim();},'Nama mata kuliah disimpan.'):api.commit(state=>{state.notes.unshift({id,title:data.title.trim(),body:'',pages:[],files:[],createdAt:stamp,updatedAt:stamp,sample:false});},'Mata kuliah dibuat.');
      if(saved){close();selectedId=id;api.navigate('notes');}
    } else {
      const id=form.dataset.id||uid();
      if(editNotebook(form.dataset.notebook,note=>{const old=note.pages.find(page=>page.id===id);if(form.dataset.id&&!old)throw new Error('Catatan sudah dihapus.');const page={id,title:data.title.trim(),body:data.body,createdAt:old?.createdAt||stamp,updatedAt:stamp};if(old)note.pages[note.pages.indexOf(old)]=page;else note.pages.unshift(page);},'Catatan disimpan.'))close();
    }
  });
  document.querySelector('#material-files').addEventListener('change',event=>{const files=event.target.files;importFiles(files);event.target.value='';});
  return {view,actions,open,current};
}
