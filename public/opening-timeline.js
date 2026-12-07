// Pure timeline validation and lookup; runtime uses the audio clock.
export function defaultOpening(){return {enabled:false,track:-1,durationMs:10000,cues:[{atMs:0,asset:'',caption:''}]}}
export function openingIssues(config,world,rpg){
 if(!config||typeof config!=='object'||typeof config.enabled!=='boolean')return ['オープニング形式が不正'];
 const q=[],duration=config.durationMs;
 if(!Number.isInteger(duration)||duration<500||duration>180000)q.push('長さは500〜180000ms');
 if(!Number.isInteger(config.track)||config.track< -1||config.track>=0&&!world.music?.[config.track])q.push('音声が未登録');
 if(!Array.isArray(config.cues)||!config.cues.length||config.cues.length>64)return [...q,'キューは1〜64件'];
 let previous=-1;
 for(let [i,c] of config.cues.entries()){
  if(!c||!Number.isInteger(c.atMs)||c.atMs<0||c.atMs>=duration||c.atMs<=previous||i===0&&c.atMs!==0){q.push('時刻は0ms開始、昇順、重複なし: '+(i+1));continue}
  previous=c.atMs;
  if(typeof c.asset!=='string'||c.asset&&!rpg.assets?.some(a=>a.id===c.asset))q.push('画像参照が不正: '+(i+1));
  if(typeof c.caption!=='string'||Array.from(c.caption).length>66)q.push('字幕は66文字以内: '+(i+1));
 }
 return q;
}
export function cueAt(cues,elapsed){let i=-1;for(let n=0;n<cues.length;n++){if(cues[n].atMs>elapsed)break;i=n}return i}
