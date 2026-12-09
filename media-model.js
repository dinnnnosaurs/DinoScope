export const DEFAULT_WIDGET_PREFERENCES=Object.freeze({scale:1,idleSeconds:12,autoHide:true,mediaEnabled:true,lyricsOnline:false,lyricOffsetMs:0});
export function widgetPreferences(value){
  const p={...DEFAULT_WIDGET_PREFERENCES,...value};
  if(!Number.isFinite(p.scale)||p.scale<.65||p.scale>1.25||!Number.isInteger(p.idleSeconds)||p.idleSeconds<5||p.idleSeconds>300||!Number.isInteger(p.lyricOffsetMs)||Math.abs(p.lyricOffsetMs)>30000||['autoHide','mediaEnabled','lyricsOnline'].some(k=>typeof p[k]!=='boolean'))throw new Error('Pengaturan widget tidak valid.');
  return Object.fromEntries(Object.keys(DEFAULT_WIDGET_PREFERENCES).map(k=>[k,p[k]]));
}
export function mediaPosition(state,now=Date.now()){
  const base=Number.isFinite(state?.position)?Math.max(0,state.position):0;
  const duration=Number.isFinite(state?.duration)&&state.duration>0?state.duration:86400;
  const rate=Number.isFinite(state?.rate)&&state.rate>0&&state.rate<=8?state.rate:1;
  const elapsed=state?.playing&&Number.isFinite(state.updatedAt)?Math.max(0,now-state.updatedAt)/1000*rate:0;
  return Math.min(duration,base+elapsed);
}
export function lyricIndex(lines,seconds,delayMs=0){
  let low=0,high=lines.length-1,result=-1;const target=seconds-delayMs/1000;
  while(low<=high){const middle=(low+high)>>1;if(lines[middle].at<=target){result=middle;low=middle+1;}else high=middle-1;}
  return result;
}
export function mediaTime(seconds){const s=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
export function lyricDocument(value){
  if(!value||!['idle','loading','synced','plain','notfound','instrumental','error'].includes(value.status))return {status:'idle',source:'',lines:[],plain:''};
  const lines=Array.isArray(value.lines)?value.lines.slice(0,2000).filter(l=>Number.isFinite(l?.at)&&l.at>=0&&l.at<=86400&&typeof l.text==='string').map(l=>({at:l.at,text:l.text.slice(0,600)})).sort((a,b)=>a.at-b.at):[];
  return {status:value.status,source:typeof value.source==='string'?value.source.slice(0,80):'',lines,plain:typeof value.plain==='string'?value.plain.slice(0,131072):''};
}
