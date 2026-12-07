// Runtime occupancy and deterministic NPC yielding, using the same pixel paths.
import {movementPath} from './route-navigation.js';
const dirs=[[0,1],[-1,0],[1,0],[0,-1]];
export function reservesCell(a,x,y){return !!a&&((a.x===x&&a.y===y)||(a.motion?.x===x&&a.motion?.y===y))}
export function playerReserves(x,y,step,tx,ty){return (x===tx&&y===ty)||(step?.x===x&&step?.y===y)}
export function playerBlockedByNPC(a,x,y){return a?.traffic!=='pass'&&reservesCell(a,x,y)}
export function chooseYieldStep(m,npc,px,py,isReserved=()=>false){
 if(!m.npcYield||!npc||npc.motion||npc.moveType==='fixed'||npc.traffic==='fixed'||npc.traffic==='pass')return null;
 let dx=npc.x-px,dy=npc.y-py;if(Math.abs(dx)+Math.abs(dy)!==1)return null;
 let choices=[];
 for(let [dir,[a,b]] of dirs.entries()){
  let x=npc.x+a,y=npc.y+b;if(x===px&&y===py||isReserved(x,y))continue;
  if(Math.abs(x-(npc.ox??npc.x))+Math.abs(y-(npc.oy??npc.y))>Math.max(1,npc.radius||3))continue;
  let path=movementPath(m,npc.x,npc.y,x,y);if(!path)continue;
  // Prefer stepping sideways into a bay, rather than retreating along the corridor.
  let lateral=dx*a+dy*b===0;let exits=dirs.filter(([u,v])=>!(x+u===npc.x&&y+v===npc.y)&&!isReserved(x+u,y+v)&&movementPath(m,x,y,x+u,y+v)).length;
  choices.push({x,y,dir,path,score:(lateral?100:0)+exits*5-path.length});
 }
 return choices.sort((a,b)=>b.score-a.score||a.dir-b.dir)[0]||null;
}
// Non-destructive object relocation. Only objects with known original ground can move.
export function planObjectPlacement(m,index,x,y,w,h,points=[],duplicate=false){
 const old=m.mapObjects?.[index],W=m.map.w,H=m.map.h;
 if(!old||![x,y,w,h].every(Number.isInteger)||w<1||h<1||w>12||h>12||x<0||y<0||x+w>W||y+h>H)return {error:'範囲が不正です'};
 const cells=(o)=>Array.from({length:o.w*o.h},(_,i)=>(o.y+Math.floor(i/o.w))*W+o.x+i%o.w);
 let oldCells=cells(old),nextCells=cells({x,y,w,h}),tiles=m.map.tiles.slice();
 if(!duplicate){
  if(!Array.isArray(old.under)||old.under.length!==oldCells.length||old.under.some(t=>t!==0&&t!==1))return {error:'元の地面が記録されていないため移動できません。複製は可能です。'};
  if(oldCells.some(k=>tiles[k]!==2||m.pixelCollision?.[k]))return {error:'元の通行判定が変更されています。先に個別マスクを確認してください。'};
  oldCells.forEach((k,i)=>tiles[k]=old.under[i]);
 }
 const reserved=new Set(points.filter(a=>Number.isInteger(a.x)&&Number.isInteger(a.y)&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H).map(a=>a.y*W+a.x));
 for(let [i,o] of (m.mapObjects||[]).entries())if(duplicate||i!==index)for(let k of cells(o))reserved.add(k);
 if(nextCells.some(k=>tiles[k]>=2||reserved.has(k)||m.pixelCollision?.[k]))return {error:'障害物・イベント・既存の個別マスクと重なっています'};
 let under=nextCells.map(k=>tiles[k]);nextCells.forEach(k=>tiles[k]=2);
 return {tiles,object:{...old,x,y,w,h,under}};
}

// Atomic group translation: restore every selected footprint before checking destinations.
export function planGroupPlacement(m,indices,dx,dy,points=[]){
 const W=m.map.w,H=m.map.h,objects=m.mapObjects||[],ids=new Set(indices);
 if(!ids.size||ids.size!==indices.length||![dx,dy].every(Number.isInteger)||indices.some(i=>!Number.isInteger(i)||!objects[i]))return {error:'選択が不正です'};
 const valid=o=>[o.x,o.y,o.w,o.h].every(Number.isInteger)&&o.x>=0&&o.y>=0&&o.w>=1&&o.h>=1&&o.x+o.w<=W&&o.y+o.h<=H;
 const cells=o=>Array.from({length:o.w*o.h},(_,i)=>(o.y+Math.floor(i/o.w))*W+o.x+i%o.w);
 let tiles=m.map.tiles.slice(),claimed=new Set(),reserved=new Set(points.filter(a=>Number.isInteger(a.x)&&Number.isInteger(a.y)&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H).map(a=>a.y*W+a.x));
 for(let [i,o] of objects.entries()){if(!valid(o))return {error:'配置物の範囲が不正です'};if(!ids.has(i))for(let k of cells(o))reserved.add(k)}
 for(let i of ids){let o=objects[i],cc=cells(o);if(!Array.isArray(o.under)||o.under.length!==cc.length||o.under.some(t=>t!==0&&t!==1)||cc.some(k=>claimed.has(k)||reserved.has(k)||tiles[k]!==2||m.pixelCollision?.[k]))return {error:'移動元の地面・通行判定を確認してください'};cc.forEach((k,j)=>{claimed.add(k);tiles[k]=o.under[j]})}
 let next=objects.slice();
 for(let i of ids){let o=objects[i],n={...o,x:o.x+dx,y:o.y+dy};if(!valid(n))return {error:'移動先が範囲外です'};let cc=cells(n);if(cc.some(k=>tiles[k]>=2||reserved.has(k)||m.pixelCollision?.[k]))return {error:'移動先に障害物・イベント・個別マスクがあります'};n.under=cc.map(k=>tiles[k]);cc.forEach(k=>{tiles[k]=2});next[i]=n}
 return {tiles,objects:next};
}

// Copy a group relative to its bounding origin; ground is never copied.
export function copyObjectGroup(objects){
 if(!Array.isArray(objects)||!objects.length)return [];
 const x=Math.min(...objects.map(o=>o.x)),y=Math.min(...objects.map(o=>o.y));
 return objects.map(o=>{let n=JSON.parse(JSON.stringify(o));delete n.under;n.x-=x;n.y-=y;return n});
}
export function planGroupPaste(m,clipboard,x,y,points=[]){
 const W=m.map.w,H=m.map.h,objects=m.mapObjects||[];
 if(!Array.isArray(clipboard)||!clipboard.length||![x,y].every(Number.isInteger))return {error:'貼り付け位置が不正です'};
 const valid=o=>[o.x,o.y,o.w,o.h].every(Number.isInteger)&&o.x>=0&&o.y>=0&&o.w>=1&&o.h>=1&&o.w<=12&&o.h<=12&&o.x+o.w<=W&&o.y+o.h<=H;
 const cells=o=>Array.from({length:o.w*o.h},(_,i)=>(o.y+Math.floor(i/o.w))*W+o.x+i%o.w);
 const reserved=new Set(points.filter(a=>Number.isInteger(a.x)&&Number.isInteger(a.y)&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H).map(a=>a.y*W+a.x));
 for(let o of objects){if(!valid(o))return {error:'既存配置物の範囲が不正です'};for(let k of cells(o))reserved.add(k)}
 let tiles=m.map.tiles.slice(),added=[];
 for(let o of clipboard){let n={...JSON.parse(JSON.stringify(o)),x:o.x+x,y:o.y+y};if(!valid(n))return {error:'貼り付け先が範囲外です'};let cc=cells(n);if(cc.some(k=>tiles[k]!==0&&tiles[k]!==1||reserved.has(k)||m.pixelCollision?.[k]))return {error:'貼り付け先に障害物・イベント・個別マスクがあります'};n.under=cc.map(k=>tiles[k]);cc.forEach(k=>{tiles[k]=2});added.push(n)}
 return {tiles,objects:[...objects,...added],added};
}
