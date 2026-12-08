import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, validateState, createBackup, parseBackup, MAX_MATERIAL_SIZE } from '../model.js';
import { prepareMaterial, createFullBackup, parseFullBackup, rekeyImportedMaterials, bytesToBase64, createBackupArchive, parseBackupFile } from '../material-store.js';
import { DEFAULT_DURATIONS, validateDurations, freshTimer } from '../timer-model.js';
const stamp='2026-12-08T06:00:00Z';
const initial=()=>createInitialState(new Date(stamp));
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');
const metadata={id:'material-one',name:'Pertemuan 1.pdf',format:'pdf',size:pdf.length,createdAt:stamp};

test('legacy flat notes migrate into a course with their exact text and stable page IDs',()=>{
  const legacy=initial();legacy.schemaVersion=1;
  for(const note of legacy.notes){delete note.pages;delete note.files;}
  const before=structuredClone(legacy),migrated=validateState(legacy);
  assert.equal(migrated.schemaVersion,2);
  assert.equal(migrated.notes[0].title,legacy.notes[0].title);
  assert.equal(migrated.notes[0].pages[0].body,legacy.notes[0].body);
  assert.deepEqual(migrated.notes[0].files,[]);
  assert.deepEqual(validateState(migrated),migrated);
  assert.deepEqual(validateState(legacy),migrated);
  assert.deepEqual(legacy,before);
  assert.deepEqual(parseBackup(JSON.stringify({format:'ruang-kerja-backup',version:1,state:legacy})),migrated);
});
test('multiple text pages and files survive complete backup restore byte for byte',async()=>{
  const state=initial(),note=state.notes[0];note.title='Statistika';
  note.pages.push({id:'second-page',title:'Pertemuan kedua',body:'Materi **baru** dan catatan tambahan.',createdAt:stamp,updatedAt:stamp});note.files.push(metadata);
  const canonical=validateState(state);
  const backup=await createFullBackup(canonical,async id=>id===metadata.id?new Blob([pdf],{type:'application/pdf'}):undefined);
  backup.timerDurations={focus:40,short:7,long:20};
  const restored=parseFullBackup(JSON.stringify(backup));
  assert.deepEqual(restored.state,canonical);assert.equal(restored.state.notes[0].pages.length,2);
  assert.deepEqual(new Uint8Array(await restored.items[0].blob.arrayBuffer()),pdf);
  assert.deepEqual(restored.timerDurations,{focus:40,short:7,long:20});
  const rekeyed=rekeyImportedMaterials(restored);
  assert.notEqual(rekeyed.items[0].id,metadata.id);assert.equal(rekeyed.state.notes[0].files[0].id,rekeyed.items[0].id);
  assert.equal(restored.state.notes[0].files[0].id,metadata.id);
});
test('incomplete or malformed file backups are rejected before state can be replaced',async()=>{
  const state=initial();state.notes[0].files.push(metadata);
  await assert.rejects(createFullBackup(state,async()=>undefined),/belum tersedia/);
  const backup=createBackup(state);
  assert.throws(()=>parseFullBackup(JSON.stringify(backup)),/seluruh berkas/);
  backup.materialFiles=[{id:metadata.id,data:bytesToBase64(pdf)}];
  assert.doesNotThrow(()=>parseFullBackup(JSON.stringify(backup)));
  backup.materialFiles[0].data=bytesToBase64(new Uint8Array(pdf.length));
  assert.throws(()=>parseFullBackup(JSON.stringify(backup)),/tidak cocok/);
  backup.materialFiles[0].id='unreferenced';assert.throws(()=>parseFullBackup(JSON.stringify(backup)),/tidak dikenali/);
});
test('imports reject unsupported files, deceptive extensions, and oversized metadata',async()=>{
  await assert.rejects(prepareMaterial(new File(['<script>bad</script>'],'materi.pdf',{type:'application/pdf'})),/tidak cocok/);
  await assert.rejects(prepareMaterial(new File([pdf],'materi.exe')),/PPTX/);
  const imported=await prepareMaterial(new File([pdf],'materi.PDF'));
  assert.equal(imported.meta.format,'pdf');assert.equal(imported.blob.type,'application/pdf');
  const state=initial();state.notes[0].files.push({...metadata,size:MAX_MATERIAL_SIZE+1});assert.throws(()=>validateState(state));
  state.notes[0].files=[{...metadata,name:'materi.pdf.exe'}];assert.throws(()=>validateState(state));
  state.notes[0].files=[metadata,{...metadata}];assert.throws(()=>validateState(state),/ID ganda/);
});
test('custom timer durations validate each mode and create paused sessions at the selected length',()=>{
  const custom=validateDurations({focus:45,short:8,long:22});
  for(const phase of ['focus','short','long']) {
    const timer=freshTimer(phase,custom,'session');
    assert.equal(timer.duration,custom[phase]*60);assert.equal(timer.remaining,timer.duration);
    assert.equal(timer.running,false);assert.equal(timer.endAt,0);
  }
  for(const value of [0,181,2.5,NaN,'25'])assert.throws(()=>validateDurations({...DEFAULT_DURATIONS,focus:value}));
  assert.equal(freshTimer('focus',{focus:1,short:1,long:180},'one').duration,60);
  assert.throws(()=>freshTimer('__proto__',custom,'bad'));
});

test('workspace supports seven 100 MB files and rejects files or totals over the new limits',()=>{
  assert.equal(MAX_MATERIAL_SIZE,100*1024*1024);
  const state=initial();
  state.notes[0].files=Array.from({length:7},(_,i)=>({...metadata,id:`large-${i}`,name:`Materi-${i}.pdf`,size:MAX_MATERIAL_SIZE}));
  assert.equal(validateState(state).notes[0].files.length,7);
  state.notes[0].files[0].size++;assert.throws(()=>validateState(state));state.notes[0].files[0].size--;
  for(let i=7;i<11;i++)state.notes[0].files.push({...metadata,id:`large-${i}`,name:`Materi-${i}.pdf`,size:MAX_MATERIAL_SIZE});
  assert.throws(()=>validateState(state),/1 GB/);
});
test('binary archives restore file bytes, text, and timer settings without base64 expansion',async()=>{
  const state=initial();state.notes[0].title='Ide & rencana — catatan';state.notes[0].files.push(metadata);
  const settings={focus:40,short:7,long:20};
  const archive=await createBackupArchive(state,settings,async()=>new Blob([pdf],{type:'application/pdf'}));
  const restored=await parseBackupFile(new File([archive],'workspace.dinoscope'));
  assert.deepEqual(restored.state,validateState(state));assert.deepEqual(restored.timerDurations,settings);
  assert.deepEqual(new Uint8Array(await restored.items[0].blob.arrayBuffer()),pdf);
  await assert.rejects(parseBackupFile(new File([archive.slice(0,archive.size-1)],'truncated.dinoscope')),/tidak lengkap/);
  await assert.rejects(parseBackupFile(new File([archive,new Uint8Array([0])],'extra.dinoscope')),/Ukuran cadangan/);
  await assert.rejects(createBackupArchive(state,settings,async()=>undefined),/belum tersedia/);
});
test('archive importer retains compatibility with JSON backups and empty workspaces',async()=>{
  const state=initial();
  const fromJson=await parseBackupFile(new File([JSON.stringify(createBackup(state))],'legacy.json'));
  assert.deepEqual(fromJson.state,state);assert.deepEqual(fromJson.items,[]);
  const archive=await createBackupArchive(state,DEFAULT_DURATIONS);
  const restored=await parseBackupFile(new File([archive],'empty-files.dinoscope'));
  assert.deepEqual(restored.state,state);assert.deepEqual(restored.items,[]);
  const broken=new Uint8Array(await archive.arrayBuffer());
  new DataView(broken.buffer).setUint32(new TextEncoder().encode('DINOSCOPE-BACKUP\n').length,0xffffffff,false);
  await assert.rejects(parseBackupFile(new File([broken],'bad-header.dinoscope')),/Metadata cadangan/);
});
