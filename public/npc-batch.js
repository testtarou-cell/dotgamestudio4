import {tileFootClear} from './pixel-tools.js';
// NPC bulk edit, deliberately limited to movement/traffic settings.
// IDs are current-map array indices, checked against an immutable dialog snapshot by caller.
export function planNpcBatch(mobs,indices,patch){
 if(!Array.isArray(mobs)||!Array.isArray(indices)||!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=mobs.length)||!patch||typeof patch!=='object')throw Error('NPC選択が不正です');
 const ranges={speed:[80,500],interval:[250,5000],radius:[1,15]},choices={moveType:['fixed','random'],traffic:['auto','fixed','pass']};
 for(let [k,v] of Object.entries(patch)){
  if(Object.hasOwn(ranges,k)){let [min,max]=ranges[k];if(!Number.isInteger(v)||v<min||v>max)throw Error('NPC設定の範囲が不正です')}
  else if(!Object.hasOwn(choices,k)||!choices[k].includes(v))throw Error('一括変更できない設定です');
 }
 let selected=new Set(indices),changed=0;
 let next=mobs.map((a,i)=>{if(!selected.has(i)||!Object.entries(patch).some(([k,v])=>a[k]!==v))return a;changed++;return {...a,...patch}});
 return {mobs:next,changed};
}

/* Plan all copies at once. Patrol routes are map-specific, so copied patrol NPCs are fixed. */
export function planNpcDuplicate(source,target,indices,anchor,points=[]){
 let mobs=source.mobs||[],existing=target.mobs||[],w=target.map?.w,h=target.map?.h;
 if(source.travelMode==='atlas'||target.travelMode==='atlas'||!Array.isArray(indices)||!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=mobs.length)||!Number.isInteger(w)||!Number.isInteger(h)||!Number.isInteger(anchor?.x)||!Number.isInteger(anchor?.y)||anchor.x<0||anchor.y<0||anchor.x>=w||anchor.y>=h)throw Error('NPC複製先・選択が不正です');
 let reserved=new Set([...points,...existing,...(target.portals||[])].map(a=>a.x+','+a.y)),cells=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!reserved.has(x+','+y)&&tileFootClear(target,x,y))cells.push({x,y,d:Math.abs(x-anchor.x)+Math.abs(y-anchor.y)});
 cells.sort((a,b)=>a.d-b.d||a.y-b.y||a.x-b.x);
 if(cells.length<indices.length)throw Error('全員分の安全な空きマスがありません');
 let copied=indices.map((i,j)=>{let a=structuredClone(mobs[i]),{x,y}=cells[j];a.x=x;a.y=y;a.name=(a.name||'住人')+'（複製）';if(a.moveType==='patrol'){a.moveType='fixed';delete a.route}return a});
 return {mobs:[...existing,...copied],copied};
}
