import {sweepFoot,footClear} from './pixel-tools.js';
// Separate visual foot coordinates from integer event/save cells.
export function logicalCell(x,y){return {x:Math.round((x-8)/16)||0,y:Math.round((y-14)/16)||0}}
export function cellAnchor(x,y){return {x:x*16+8,y:y*16+14}}
export function freeStep(m,from,dx,dy,blocked=()=>false){
 const cell=logicalCell(from.x,from.y);
 const q=sweepFoot(m,from.x,from.y,dx,dy,(x,y)=>{let c=logicalCell(x,y);return c.x>=0&&c.y>=0&&c.x<m.map.w&&c.y<m.map.h&&!blocked(c.x,c.y,x,y)});
 const next=logicalCell(q.x,q.y);
 return {...q,cell:next,entered:next.x!==cell.x||next.y!==cell.y};
}
export function restoreFreePosition(m,x,y,value){
 const anchor=cellAnchor(x,y);
 if(!value||![value.x,value.y].every(Number.isFinite)||!footClear(m,value.x,value.y))return anchor;
 const c=logicalCell(value.x,value.y);
 return c.x===x&&c.y===y?{x:value.x,y:value.y}:anchor;
}

// A bounded breadcrumb trail; followers sample distance along the actual walked path.
export function appendBreadcrumb(trail,from,to,dir,limit=256){
 let next=trail.length?trail.slice():[{x:from.x,y:from.y,dir}];
 if(from.x!==to.x||from.y!==to.y)next.push({x:to.x,y:to.y,dir});
 return next.slice(-limit);
}
export function followerAt(trail,distance){
 if(!trail.length||!Number.isFinite(distance)||distance<0)return null;
 for(let i=trail.length-1;i>0;i--){let a=trail[i],b=trail[i-1],n=Math.hypot(a.x-b.x,a.y-b.y);if(n&&distance<=n){let t=distance/n;return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,dir:a.dir}}distance-=n}
 return null;
}

// Latest pressed direction wins; release resumes the previous held direction.
export function heldDirection(held,key,down){const next=held.filter(k=>k!==key);if(down)next.push(key);return next}
export function movementInputInterval(freeField){return freeField?75:125}
