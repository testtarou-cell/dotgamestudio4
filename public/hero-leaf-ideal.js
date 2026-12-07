import {leafPacked} from './hero-leaf-pixels.js';
// Approved Leaf village artwork, encoded from the original 1536x1024 image.
// Walkability is independent of the background. Coordinates are 30x20, 16px cells.
const roads=[
 [[14,15]],[[14,15]],[[14,15]],[[14,15]],[[14,15]],[[14,15]],[[14,15]],
 [[7,7],[10,19],[22,22]],
 [[7,7],[10,11],[18,19],[22,22]],
 [[2,12],[17,28]],
 [[7,7],[10,11],[18,19],[22,22]],
 [[7,7],[10,11],[14,15],[18,19],[22,22]],
 [[7,7],[14,15]],
 [[7,7],[14,15]],
 [[7,7],[14,15]],
 [[7,7],[14,15],[18,18]],
 [[7,20]],[[14,15]],[[14,15]],[[14,15]]
];
export function leafWalkTiles(){let t=Array(600).fill(2);for(let [y,ranges] of roads.entries())for(let [a,b] of ranges)for(let x=a;x<=b;x++)t[y*30+x]=1;for(let y=4;y<19;y++)for(let x=26;x<=28;x++)if(t[y*30+x]!==1)t[y*30+x]=3;return t}
export function applyLeafLayout(data,dot){
 let m=data.maps.find(a=>a.id==='main');if(!m)throw Error('リーフ村なし');if(dot.width!==480||dot.height!==320)throw Error('リーフ村画像サイズ');
 const id='hero-map0';let art={id,name:'リーフ村・噴水広場（承認画像）',category:'背景',cols:1,rows:1,dot};data.assets=data.assets.filter(a=>a.id!==id);data.assets.push(art);
 m.background=id;m.map.tiles=leafWalkTiles();m.mapObjects=[];m.stamps=[];m.foreground='';m.spriteWidth=16;m.spriteHeight=25;m.mapImageMode='baked';m.classicArt=false;
 const links={forest:[15,0,15,2],inn:[7,7,7,8],home:[22,7,22,8],world:[15,19,15,18]};
 for(let a of m.portals){let v=links[a.to];if(v){a.x=v[0];a.y=v[1]}}
 for(let other of data.maps)for(let a of other.portals)if(a.to===m.id){let v=links[other.id];if(v){a.tx=v[2];a.ty=v[3]}}
 const positions={seal0:[10,9],departure:[15,17],'chest-main':[9,16]};for(let e of data.eventRules.filter(e=>e.map===m.id)){let v=positions[e.flag]||(e.speaker==='道具屋の主人'?[4,9]:e.speaker==='村の掲示板'?[18,15]:null);if(!v)throw Error('新しい村イベントの位置が未設定: '+e.speaker);[e.x,e.y]=v}
 // Keep the western inn corridor (one tile wide) clear of wandering NPCs.
 const mobs=[[3,9],[21,9],[14,13]];for(let [i,n] of m.mobs.entries()){let v=mobs[i];if(!v)throw Error('NPC位置未設定');[n.x,n.y]=v;n.radius=i===0?1:3;n.moveType='random'}
 m.subtitle='旅立ちの朝・噴水広場';data.espProfile??={};data.espProfile.mapStorage='RGB565 16px tile/strip streaming planned';return data
}
function toB64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
export function decodeLeafPixels(raw){if(raw.length!==154112)throw Error('リーフ村の展開サイズが不正です');return {format:'SDOT1',width:480,height:320,encoding:'indexed8',palette:toB64(raw.subarray(0,512)),pixels:toB64(raw.subarray(512)),transparent:-1}}
export async function installIdealLeaf(data){let packed=Uint8Array.from(atob(leafPacked),c=>c.charCodeAt(0));let raw=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());return applyLeafLayout(data,decodeLeafPixels(raw))}
