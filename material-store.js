import { uid, validateState, createBackup, MATERIAL_TYPES, MAX_MATERIAL_SIZE } from './model.js';
import { validateDurations } from './timer-model.js';

export const MAX_BACKUP_SIZE = 150 * 1024 * 1024;
let opening;
function openDatabase() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('Browser tidak mengizinkan penyimpanan berkas.'));
  if (!opening) opening = new Promise((resolve,reject) => {
    const request = indexedDB.open('dinoscope-materials-v1',1);
    request.onupgradeneeded = () => request.result.createObjectStore('files',{keyPath:'id'});
    request.onerror = () => { opening=undefined; reject(request.error); };
    request.onblocked = () => { opening=undefined; reject(new Error('Tutup tab DinoScope lain lalu coba kembali.')); };
    request.onsuccess = () => { const db=request.result; db.onversionchange=()=>{db.close();opening=undefined;}; resolve(db); };
  });
  return opening;
}
async function transaction(mode, operation) {
  const db=await openDatabase();
  return new Promise((resolve,reject) => {
    const tx=db.transaction('files',mode), store=tx.objectStore('files');
    let request;
    try { request=operation(store); } catch(error) { tx.abort(); reject(error); return; }
    tx.oncomplete=()=>resolve(request?.result);
    tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Berkas belum tersimpan.'));
  });
}
export async function readMaterial(id) { return (await transaction('readonly',store=>store.get(id)))?.blob; }
export function writeMaterials(items) { return items.length?transaction('readwrite',store=>{for(const item of items)store.put(item);}):Promise.resolve(); }
export function deleteMaterials(ids) { return ids.length?transaction('readwrite',store=>{for(const id of ids)store.delete(id);}):Promise.resolve(); }

export function validateMaterialBytes(format,bytes) {
  if (!Object.hasOwn(MATERIAL_TYPES,format) || !bytes.length || bytes.length>MAX_MATERIAL_SIZE) throw new Error('Berkas materi tidak valid atau melebihi 25 MB.');
  let valid=false;
  if(format==='pdf') valid=new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-');
  if(format==='ppt') valid=[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((value,index)=>bytes[index]===value);
  if(format==='pptx') {
    const header=new TextDecoder('latin1').decode(bytes);
    valid=bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===3&&bytes[3]===4&&header.includes('[Content_Types].xml')&&header.includes('ppt/');
  }
  if(!valid)throw new Error('Isi berkas tidak cocok dengan format PDF/PPT/PPTX.');
}
export async function prepareMaterial(file) {
  const format=file.name.split('.').pop().toLowerCase();
  if(!Object.hasOwn(MATERIAL_TYPES,format))throw new Error('Pilih berkas PDF, PPT, atau PPTX.');
  if(!file.size||file.size>MAX_MATERIAL_SIZE)throw new Error('Ukuran setiap berkas harus antara 1 byte–25 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());validateMaterialBytes(format,bytes);
  const meta={id:uid(),name:file.name.replace(/[\x00-\x1f/\\]/g,'_').slice(0,255),format,size:bytes.length,createdAt:new Date().toISOString()};
  return {meta,blob:new Blob([bytes],{type:MATERIAL_TYPES[format]})};
}
export function bytesToBase64(bytes) {
  let binary='';
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(binary);
}
function decodeBytes(value,expectedSize) {
  if(typeof value!=='string'||value.length%4||value.length!==4*Math.ceil(expectedSize/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw new Error('Data berkas dalam cadangan rusak.');
  const binary=atob(value);
  if(binary.length!==expectedSize)throw new Error('Ukuran berkas dalam cadangan tidak cocok.');
  return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
export async function createFullBackup(state,load=readMaterial) {
  const backup=createBackup(state);backup.materialFiles=[];
  for(const note of backup.state.notes)for(const file of note.files) {
    const blob=await load(file.id);
    if(!blob||blob.size!==file.size)throw new Error(`Berkas “${file.name}” belum tersedia. Impor ulang berkas itu sebelum membuat cadangan lengkap.`);
    backup.materialFiles.push({id:file.id,data:bytesToBase64(new Uint8Array(await blob.arrayBuffer()))});
  }
  return backup;
}
export function parseFullBackup(text) {
  if(text.length>MAX_BACKUP_SIZE)throw new Error('Cadangan maksimal 150 MB.');
  const backup=JSON.parse(text);
  if(!backup||backup.format!=='ruang-kerja-backup'||![1,2].includes(backup.version))throw new Error('Pilih berkas cadangan DinoScope yang sesuai.');
  const state=validateState(backup.state),refs=new Map(state.notes.flatMap(note=>note.files.map(file=>[file.id,file])));
  const files=backup.materialFiles??[];
  if(!Array.isArray(files)||files.length!==refs.size)throw new Error('Cadangan tidak memuat seluruh berkas materi.');
  const seen=new Set(),items=[];
  for(const file of files) {
    const meta=refs.get(file?.id);
    if(!meta||seen.has(file.id))throw new Error('Berkas cadangan ganda atau tidak dikenali.');
    seen.add(file.id);const bytes=decodeBytes(file.data,meta.size);validateMaterialBytes(meta.format,bytes);
    items.push({id:file.id,blob:new Blob([bytes],{type:MATERIAL_TYPES[meta.format]})});
  }
  return {state,items,timerDurations:backup.timerDurations?validateDurations(backup.timerDurations):undefined};
}
export function rekeyImportedMaterials(parsed) {
  const state=validateState(parsed.state), ids=new Map(parsed.items.map(item=>[item.id,uid()]));
  for(const note of state.notes)for(const file of note.files)file.id=ids.get(file.id);
  return {state,items:parsed.items.map(item=>({id:ids.get(item.id),blob:item.blob}))};
}
