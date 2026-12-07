// Optional per-tile 16x16 one-bit collision overrides; old maps use their tile defaults.
const T=16,HEX=/^[0-9a-f]{64}$/i,cache=new Map();
export function validatePixelCollision(m){if(m.pixelCollision==null)return true;let a=m.pixelCollision;if(typeof a!=='object'||Array.isArray(a)||Object.keys(a).length>m.map.w*m.map.h)return false;return Object.entries(a).every(([k,v])=>/^\d+$/.test(k)&&String(Number(k))===k&&Number(k)<m.map.w*m.map.h&&typeof v==='string'&&HEX.test(v))}
export function decodeMask(hex){if(!HEX.test(hex||''))throw Error('invalid pixel collision');if(cache.has(hex))return cache.get(hex);let a=new Uint8Array(32);for(let i=0;i<32;i++)a[i]=parseInt(hex.slice(i*2,i*2+2),16);cache.set(hex,a);if(cache.size>256)cache.delete(cache.keys().next().value);return a}
export const encodeMask=a=>Array.from(a,v=>v.toString(16).padStart(2,'0')).join('');
export function blockedPixel(m,x,y){if(!Number.isFinite(x)||!Number.isFinite(y))return true;x=Math.floor(x);y=Math.floor(y);let w=m.map.w,h=m.map.h;if(x<0||y<0||x>=w*T||y>=h*T)return true;let tile=Math.floor(y/T)*w+Math.floor(x/T),k=y%T*T+x%T,hex=m.pixelCollision?.[tile];return hex?!!(decodeMask(hex)[k>>3]&(1<<(k&7))):m.map.tiles[tile]>=2}
export function setBlockedPixel(m,x,y,blocked){if(!Number.isFinite(x)||!Number.isFinite(y))return;x=Math.floor(x);y=Math.floor(y);let w=m.map.w,h=m.map.h;if(x<0||y<0||x>=w*T||y>=h*T)return;let tile=Math.floor(y/T)*w+Math.floor(x/T),k=y%T*T+x%T,base=m.map.tiles[tile]>=2,hex=m.pixelCollision?.[tile],bits=hex?decodeMask(hex).slice():new Uint8Array(32).fill(base?255:0);if(blocked)bits[k>>3]|=1<<(k&7);else bits[k>>3]&=~(1<<(k&7));m.pixelCollision??={};if(bits.every(v=>v===(base?255:0)))delete m.pixelCollision[tile];else m.pixelCollision[tile]=encodeMask(bits)}
export function footClear(m,x,y,footW=6,footH=3){if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isInteger(footW)||!Number.isInteger(footH)||footW<1||footH<1)return false;let left=Math.round(x)-Math.floor(footW/2),top=Math.round(y)-footH+1;for(let yy=top;yy<top+footH;yy++)for(let xx=left;xx<left+footW;xx++)if(blockedPixel(m,xx,yy))return false;return true}
export function pixelStepClear(m,x,y,nx,ny){if(nx<0||ny<0||nx>=m.map.w||ny>=m.map.h)return false;if(!m.pixelCollision||!Object.keys(m.pixelCollision).length)return m.map.tiles[ny*m.map.w+nx]<2;let X=x*T+8,Y=y*T+14,U=nx*T+8,V=ny*T+14,n=Math.max(Math.abs(U-X),Math.abs(V-Y),1);for(let i=1;i<=n;i++)if(!footClear(m,X+(U-X)*i/n,Y+(V-Y)*i/n))return false;return true}
export const tileFootClear=(m,x,y)=>footClear(m,x*T+8,y*T+14);
export function paintPixelLine(x,y,X,Y,fn){let dx=Math.abs(X-x),dy=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1,err=dx+dy;while(true){fn(x,y);if(x===X&&y===Y)return;let e=2*err;if(e>=dy){err+=dy;x+=sx}if(e<=dx){err+=dx;y+=sy}}}
export function rgbaFlood(a,w,h,x,y,color){let start=y*w+x;if(x<0||y<0||x>=w||y>=h)return 0;let old=Array.from(a.subarray(start*4,start*4+4));if(old.every((v,i)=>v===color[i]))return 0;let q=[start],count=0;const matches=k=>old.every((v,i)=>a[k*4+i]===v);a.set(color,start*4);for(let i=0;i<q.length;i++){let k=q[i],xx=k%w,yy=Math.floor(k/w);count++;for(let [nx,ny] of [[xx-1,yy],[xx+1,yy],[xx,yy-1],[xx,yy+1]]){if(nx<0||ny<0||nx>=w||ny>=h)continue;let j=ny*w+nx;if(matches(j)){a.set(color,j*4);q.push(j)}}}return count}

// Continuous movement primitive; no mutation, no event or save-coordinate changes.
// Each axis step checks the complete foot rectangle, preventing diagonal corner cuts.
// The caller supplies dynamic occupancy and handles portals/events after movement.
export function sweepFoot(m,x,y,dx,dy,canOccupy=()=>true){
 if(![x,y,dx,dy].every(Number.isFinite)||Math.max(Math.abs(dx),Math.abs(dy))>64||!footClear(m,x,y))return {x,y,moved:false};
 const startX=x,startY=y,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
 const clear=(a,b)=>footClear(m,a,b)&&canOccupy(a,b);
 for(let i=0;i<n;i++){
  const nx=x+dx/n,ny=y+dy/n;
  if(dx&&clear(nx,y))x=nx;
  if(dy&&clear(x,ny))y=ny;
 }
 return {x,y,moved:x!==startX||y!==startY};
}
