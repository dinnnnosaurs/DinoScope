import test from 'node:test';
import assert from 'node:assert/strict';
import { nextClass } from '../island.js';

test('an ongoing class remains visible as the current or next class',()=>{
  const now=new Date(2026,11,8,10,30);
  const classes=[{title:'Inggris',day:2,start:'10:00',end:'11:40'},{title:'Statistika',day:2,start:'13:00',end:'14:40'}];
  assert.equal(nextClass(classes,now).title,'Inggris');assert.equal(nextClass(classes,now).offset,0);
});
test('the next class crosses a week boundary and excludes classes that have ended',()=>{
  const now=new Date(2026,11,13,18,0);
  const classes=[{title:'Kelas pagi',day:7,start:'08:00',end:'10:00'},{title:'Kelas Senin',day:1,start:'09:00',end:'10:00'}];
  assert.equal(nextClass(classes,now).title,'Kelas Senin');assert.equal(nextClass(classes,now).offset,1);
});
test('a single weekly class is still found after its time has passed this week',()=>{
  const classes=[{title:'Mingguan',day:2,start:'08:00',end:'10:00'}];
  assert.equal(nextClass(classes,new Date(2026,11,8,16,0)).offset,7);
  assert.equal(nextClass([],new Date()),null);
});
