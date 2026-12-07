// Terrain + exact per-tile collision overrides, independent of decorative stamps.
import {validatePixelCollision} from './pixel-tools.js';
import {routeAudit} from './route-navigation.js';
function bounds(m,r){if(!r||![r.x,r.y,r.w,r.h].every(Number.isInteger)||r.x<0||r.y<0||r.w<1||r.h<1||r.x+r.w>m.map.w||r.y+r.h>m.map.h||!validatePixelCollision(m)||m.travelMode==='atlas')throw Error('歩行マップの範囲・通行判定を確認してください')}
function protectedCell(m,x,y,points){return points.some(p=>p.x===x&&p.y===y)||(m.mapObjects||[]).some(o=>x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h)}
export function copyTerrainRange(m,r,points=[]){bounds(m,r);let cells=[];for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){if(protectedCell(m,x,y,points))throw Error('開始地点・出入口・イベント・NPC・配置物を含む範囲はコピーできません');let k=y*m.map.w+x;cells.push({tile:m.map.tiles[k],mask:m.pixelCollision?.[k]??null})}return {w:r.w,h:r.h,cells}}
export function planTerrainPaste(m,clip,x,y,points=[]){if(!clip||!Array.isArray(clip.cells)||clip.cells.length!==clip.w*clip.h)throw Error('コピー内容不正');bounds(m,{x,y,w:clip.w,h:clip.h});let tiles=m.map.tiles.slice(),pixelCollision={...m.pixelCollision},changed=0;
 for(let [i,c] of clip.cells.entries()){let xx=x+i%clip.w,yy=y+Math.floor(i/clip.w),k=yy*m.map.w+xx;if(protectedCell(m,xx,yy,points))throw Error('開始地点・出入口・イベント・NPC・配置物は保護されています');if(![0,1,2,3].includes(c.tile)||c.mask!==null&&(typeof c.mask!=='string'||!/^[0-9a-f]{64}$/i.test(c.mask)))throw Error('コピー内容不正');if(tiles[k]!==c.tile||(pixelCollision[k]??null)!==c.mask)changed++;tiles[k]=c.tile;if(c.mask===null)delete pixelCollision[k];else pixelCollision[k]=c.mask}
 if(changed){let before=routeAudit(m,points),after=routeAudit({...m,map:{...m.map,tiles},pixelCollision},points);if(after.entryComponents>before.entryComponents||after.results.some((p,i)=>p.status!=='reachable'&&before.results[i].status==='reachable'))throw Error('貼り付けにより到達経路が分断されるため中止しました')}
 return {tiles,pixelCollision,changed};
}
