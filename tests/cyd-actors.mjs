import {writeFileSync} from 'node:fs';
import {encodeDot} from '../public/sdot.js';
import {setBlockedPixel} from '../public/pixel-tools.js';
import assert from 'node:assert/strict';
import {readInitialActors,readWalkRows} from '../public/dotgp-actors.js';
import {packDotgpDraft,readDotgp} from '../public/dotgp-format.js';
import {encodeStaticLayers} from '../public/dotgp-static.js';
const pixels=Uint8ClampedArray.from([
 255,0,0,255, 255,0,0,255, 0,255,0,255, 0,255,0,255,
 255,0,0,255, 0,0,0,0, 0,255,0,255, 0,255,0,255
]);
const m={id:'main',freeMovement:true,map:{w:30,h:20,tiles:Array(600).fill(0)},portals:[],mobs:[{asset:'sheet',x:6,y:5,displayWidth:16,displayHeight:16},{asset:'',x:7,y:5}]};
setBlockedPixel(m,254,174,true);
const p={name:'actor fixture',world:{maps:[m],start:{x:15,y:10},music:[]},rpg:{assets:[{id:'sheet',cols:2,rows:1,dot:encodeDot(4,2,pixels)},{id:'actor0',cols:3,rows:4,directionRows:[0,2,1,3],dot:encodeDot(6,8,new Uint8ClampedArray(6*8*4).fill(255))},{id:'custom',cols:3,rows:4,directionRows:[3,2,1,0],directionRowsEdited:true,dot:encodeDot(6,8,new Uint8ClampedArray(6*8*4).fill(255))}],actors:[{asset:'sheet',displayWidth:32,displayHeight:32}],eventRules:[],commonEvents:[]},events:[],screens:{}};
const staticLayers=encodeStaticLayers(p.world.maps,(map,layer)=>{
 const rgba=new Uint8Array(480*320*4);
 if(layer==='base'){for(let i=3;i<rgba.length;i+=4)rgba[i]=255;}
 else{let i=(94*480+128)*4;rgba[i+2]=255;rgba[i+3]=255;}
 return rgba;
});
const bytes=packDotgpDraft(p,{staticLayers});const sec=readDotgp(bytes);
const actors=readInitialActors(sec.get('ACTR'),0,sec.get('AIDX'),sec.get('IMAG').length);
assert.equal(actors.omitted,1);assert.deepEqual(actors.actors.map(a=>[a.kind,a.x,a.y,a.w,a.h]),[[0,232,144,32,32],[1,96,80,16,16]]);
assert.equal(readWalkRows(sec.get('WALK'),0,3),null);assert.deepEqual(readWalkRows(sec.get('WALK'),1,3),[0,3,1,2]);assert.deepEqual(readWalkRows(sec.get('WALK'),2,3),[3,2,1,0]);let bad=sec.get('WALK').slice();bad[8]=bad[9];assert.throws(()=>readWalkRows(bad,1,3));
writeFileSync(process.argv[2],bytes);
