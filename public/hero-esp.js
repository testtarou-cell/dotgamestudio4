import {espArt} from './esp-art.js';
// Target profile is ESP32, not a console emulator. Existing sample remains intact.
export async function improveEspSample(data){
 const art=await espArt();data.assets.push(...art);
 const byKind=new Map(art.map(a=>[a.id.slice(9),a.id]));
 for(let m of data.maps)for(let o of m.mapObjects||[]){if(byKind.has(o.kind)&&o.w>=2&&o.h>=2)o.asset=byKind.get(o.kind)}
 const m=data.maps.find(m=>m.id==='main'),t=m.map.tiles,put=(x,y,v)=>{if(x>=0&&x<30&&y>=0&&y<20)t[y*30+x]=v};
 // Village: central plaza, distinct properties, river and mill, garden paths.
 t.fill(2);for(let y=1;y<19;y++)for(let x=1;x<29;x++)put(x,y,0);
 for(let y=1;y<19;y++)for(let x=14;x<=16;x++)put(x,y,1);
 for(let y=8;y<=12;y++)for(let x=6;x<=24;x++)put(x,y,1);
 for(let y=4;y<=17;y++)for(let x=26;x<=27;x++)put(x,y,3);
 for(let y=9;y<=10;y++)for(let x=24;x<=28;x++)put(x,y,1);
 for(let y=13;y<=17;y++)for(let x=8;x<=10;x++)put(x,y,1);
 for(let y=13;y<=16;y++)for(let x=19;x<=21;x++)put(x,y,1);
 m.mapObjects=[];
 const protectedCells=new Set([...m.portals,...data.maps.flatMap(a=>a.portals.filter(p=>p.to===m.id).map(p=>({x:p.tx,y:p.ty}))),...data.eventRules.filter(e=>e.map===m.id),...m.mobs,{x:15,y:18}].map(p=>p.y*30+p.x));
 const place=(kind,x,y,w,h,asset='')=>{let cells=[];for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){let k=yy*30+xx;if(protectedCells.has(k)||t[k]===2)return false;cells.push(k)}let under=cells.map(k=>t[k]);for(let k of cells)t[k]=2;m.mapObjects.push({kind,x,y,w,h,under,asset:asset||byKind.get(kind)||'hero-prop-'+kind});return true};
 for(let args of [['inn',7,6,3,3],['house',21,6,3,3],['shop',3,12,3,3],['mill',25,4,3,3,'esp-prop-mill'],['fountain',17,12,3,3],['tree',3,3,3,3],['tree',10,3,3,3],['tree',18,2,3,3],['house',3,15,3,3],['house',22,14,3,3],['tree',25,15,3,3],['tree',11,14,3,3]])place(...args);
 for(let kind of ['inn','house','shop','mill','fountain','tree'])if(!m.mapObjects.some(o=>o.kind===kind)){outer:for(let y=3;y<16;y++)for(let x=3;x<25;x++)if(place(kind,x,y,3,3))break outer}for(let p of m.portals)put(p.x,p.y,1);for(let a of data.maps)for(let p of a.portals)if(p.to===m.id)put(p.tx,p.ty,1);
 for(let e of data.eventRules)if(e.map===m.id)put(e.x,e.y,1);for(let n of m.mobs)put(n.x,n.y,1);put(15,18,1);
 m.spriteWidth=16;m.spriteHeight=25;data.espProfile={width:240,height:160,tile:16,color:'RGB565',targetFps:30,workingSetKiB:192};return data
}
export function espBudget(project){let assets=project.rpg.assets,maps=project.world.maps,index=new Map(assets.map(a=>[a.id,a]));let sizes=id=>{let a=index.get(id);if(!a?.dot)return 0;let d=a.dot;return d.width*d.height*(d.transparent===-1?2:3)};
 let frame=240*160*2,strip=240*16*2,party=project.rpg.actors.reduce((n,a)=>n+sizes(a.asset),0);
 return {frame,strip,party,maps:maps.map(m=>{let baked=m.mapImageMode==='baked'&&!!index.get(m.background)?.dot;let ids=new Set([...(baked?[]:(m.tileImages||[]).flat()),...(m.mapObjects||[]).map(o=>o.asset),...(m.mobs||[]).map(o=>o.asset),...(m.stamps||[]).map(o=>o.asset),...project.rpg.eventRules.filter(e=>(e.map||'main')===m.id).map(e=>e.asset)]);let art=[...ids].reduce((n,id)=>n+sizes(id),0),grid=m.map.tiles.length;let bakedFull=baked?sizes(m.background):0;return {name:m.name,art,grid,bakedFull,estimate:strip*2+party+art+grid+bakedFull}})}
}
