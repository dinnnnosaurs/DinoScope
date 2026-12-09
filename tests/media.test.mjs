import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WIDGET_PREFERENCES,widgetPreferences,mediaPosition,lyricIndex,mediaTime,lyricDocument} from '../media-model.js';

test('media position follows playback rate, pauses in place, and resynchronizes after seeking',()=>{
  const start=1000000;
  const playing={position:10,duration:200,playing:true,rate:1,updatedAt:start};
  assert.equal(mediaPosition(playing,start+5500),15.5);
  assert.equal(mediaPosition({...playing,rate:2},start+5500),21);
  assert.equal(mediaPosition({...playing,playing:false},start+5500),10);
  assert.equal(mediaPosition({...playing,position:80,updatedAt:start+5000},start+5500),80.5);
  assert.equal(mediaPosition(playing,start-1000),10);
  assert.equal(mediaPosition(playing,start+999999),200);
});
test('lyrics choose the line for playback position, including rewind, pauses, and manual offsets',()=>{
  const lines=[{at:1,text:'Baris uji pertama'},{at:4.5,text:'Baris uji kedua'},{at:9,text:''}];
  assert.equal(lyricIndex(lines,.5),-1);
  assert.equal(lyricIndex(lines,4.5),1);
  assert.equal(lyricIndex(lines,4.5,500),0);
  assert.equal(lyricIndex(lines,4,-500),1);
  assert.equal(lyricIndex(lines,2),0);
  assert.equal(lyricIndex([],50),-1);
});
test('plain lyrics remain unsynchronized and malformed lines cannot create invalid positions',()=>{
  const value=lyricDocument({status:'plain',source:'LRCLIB',plain:'Teks pengujian buatan sendiri',lines:[]});
  assert.equal(value.status,'plain');assert.deepEqual(value.lines,[]);
  const sorted=lyricDocument({status:'synced',lines:[{at:5,text:'B'},{at:NaN,text:'X'},{at:2,text:'A'},{at:-2,text:'Y'}]});
  assert.deepEqual(sorted.lines,[{at:2,text:'A'},{at:5,text:'B'}]);
  assert.equal(lyricDocument({status:'unknown'}).status,'idle');
});
test('widget defaults use a small clock and online lyrics require an explicit setting',()=>{
  assert.deepEqual(widgetPreferences({}),DEFAULT_WIDGET_PREFERENCES);
  assert.equal(widgetPreferences({}).idleSeconds,12);assert.equal(widgetPreferences({}).lyricsOnline,false);
  assert.equal(widgetPreferences({scale:.7,idleSeconds:5}).scale,.7);
  for(const value of [{scale:0},{scale:NaN},{idleSeconds:4},{lyricOffsetMs:30001},{autoHide:'false'},{mediaEnabled:1}])assert.throws(()=>widgetPreferences(value));
});
test('music times are bounded and do not expose NaN or negative values',()=>{
  assert.equal(mediaTime(65.9),'1:05');assert.equal(mediaTime(-1),'0:00');assert.equal(mediaTime(NaN),'0:00');
  assert.equal(mediaPosition({position:NaN,duration:NaN,updatedAt:NaN}),0);
});
