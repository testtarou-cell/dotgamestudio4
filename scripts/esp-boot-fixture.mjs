import {writeFileSync,readFileSync} from 'node:fs';
import {exportBootMap,composeFlash,GAME_OFFSET} from '../public/esp-boot-map.js';
const tiles=Array.from({length:600},(_,i)=>i%30===0||i%30===29||i<30||i>=570?2:0);
const p={world:{start:{x:15,y:10},maps:[{map:{w:30,h:20,tiles}}]}};
const map=exportBootMap(p);writeFileSync(process.argv[2],map);
if(process.argv[3]){const raw=readFileSync(process.argv[3]);if(raw.length>GAME_OFFSET&&raw.subarray(GAME_OFFSET).some(x=>x!==255))throw Error('base overlaps game partition');const base=new Uint8Array(GAME_OFFSET+8).fill(255);base.set(raw.subarray(0,GAME_OFFSET));base.set(new TextEncoder().encode('S3BASE01'),GAME_OFFSET);writeFileSync(process.argv[4],base);writeFileSync(process.argv[5],composeFlash(base,map))}
