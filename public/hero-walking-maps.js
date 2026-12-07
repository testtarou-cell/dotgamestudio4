import {orderedStamps} from "./map-layers.js";
import {dotCanvas} from './sdot.js';
import {classicTileId,paintClassicEdges} from './hero-classic.js';
import {paintTerrain,paintObject} from './world-art.js';
// Composited walking maps are derived from the same editable objects and tiles as playtest.
export function composeWalkingMap(m,assets,{stamps=true}={}){
 const cv=document.createElement('canvas');cv.width=480;cv.height=320;let ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;const index=new Map(assets.map(a=>[a.id,a])),cache=new Map();
 const draw=(id,x,y,w,h)=>{let a=index.get(id);if(!a?.dot)return false;let im=cache.get(id);if(!im){im=dotCanvas(a.dot);cache.set(id,im)}ctx.drawImage(im,0,0,im.width/(a.cols||1),im.height/(a.rows||1),x,y,w,h);return true};
 for(let y=0;y<20;y++)for(let x=0;x<30;x++){let t=m.map.tiles[y*30+x];if(t===2&&(m.mapObjects||[]).some(o=>x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h))t=['inn','home','throne'].includes(m.tileTheme)?1:0;let ids=m.tileImages?.[t];let id=m.classicArt?classicTileId(m,x,y,t):ids?.[((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%ids.length];if(!draw(id,x*16,y*16,16,16))paintTerrain(ctx,m,x,y,x*16,y*16);paintClassicEdges(ctx,m,x,y,x*16,y*16,t)}
 const layer=l=>{if(!stamps)return;for(let a of orderedStamps(m,l)){let v=index.get(a.asset);if(!v?.dot)continue;let w=Math.min(64,v.dot.width/(v.cols||1)),h=Math.min(64,v.dot.height/(v.rows||1));draw(a.asset,a.x*16,a.y*16+16-h,w,h)}};
 layer('ground');for(let o of m.mapObjects||[]){let a=index.get(o.asset),w=o.w*16,h=o.h*16;if(a?.dot){let aw=a.dot.width/(a.cols||1),ah=a.dot.height/(a.rows||1),scale=Math.min(w/aw,h/ah),dw=Math.max(1,Math.round(aw*scale)),dh=Math.max(1,Math.round(ah*scale));if(draw(o.asset,o.x*16+Math.floor((w-dw)/2),o.y*16+h-dh,dw,dh))continue}paintObject(ctx,o)}layer('object');layer('front');return cv
}
export function installWalkingMaps(data){const old=new Set(Array.from({length:13},(_,i)=>'hero-map'+i));data.assets=data.assets.filter(a=>!old.has(a.id));for(let [i,m] of data.maps.entries()){let id='hero-map'+i;data.assets.push({id,name:m.name+'（歩行用マップ）',category:'背景',cols:1,rows:1,mapRef:m.id});m.background=id;if(!m.classicArt)m.battle=id}return data}
export function isOwnMapImage(m,assets){return !!m?.background&&assets.some(a=>a.id===m.background&&a.mapRef===m.id)}
