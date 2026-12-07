// Per-map editor-only visibility; missing settings preserve all layers.
export const mapLayers=['ground','object','character','front','effect'];
export function editorLayerVisible(settings,key,playing=false){return playing||!mapLayers.includes(key)||settings?.[key]!==false}
export function setEditorLayer(settings,key,visible){if(!mapLayers.includes(key))throw Error('unknown map layer');let next={};for(let k of mapLayers)if(settings?.[k]===false)next[k]=false;if(visible)delete next[key];else next[key]=false;return next}

// Editor-only locks for stamp operations, independent from display and game runtime.
export const stampLayers=['ground','object','front'];
export function stampLayerLocked(settings,key){return stampLayers.includes(key)&&settings?.[key]===true}
export function setStampLayerLock(settings,key,locked){if(!stampLayers.includes(key))throw Error('unknown stamp layer');let next={};for(let k of stampLayers)if(settings?.[k]===true)next[k]=true;if(locked)next[key]=true;else delete next[key];return next}
export function eraseEditableStamps(stamps,x,y,target,locks,rows=[],sub=null){return stamps.filter(a=>a.x!==x||a.y!==y||(target!=='all'&&a.layer!==target)||(sub!==null&&(a.subLayer||'')!==sub)||stampProtected(locks,a.layer,a.subLayer,rows))}
export function placeEditableStamp(stamps,x,y,layer,asset,locks,rows=[],sub=''){if(!stampLayers.includes(layer)||stampProtected(locks,layer,sub,rows)||!asset)return stamps;return [...stamps.filter(a=>!(a.x===x&&a.y===y&&a.layer===layer&&(a.subLayer||'')===sub)),{x,y,layer,asset,...(sub?{subLayer:sub}:{})}]}

// Stable render roles retain their original IDs/order. Names are per-map editor metadata.
export const mapLayerDefaults=Object.freeze({ground:'背景・地面',object:'配置物',character:'人物・イベント画像',front:'前景',effect:'環境演出'});
function cleanLayerLabel(value){return typeof value==='string'?Array.from(value.trim().replace(/[\u0000-\u001f\u007f]/g,'')).slice(0,32).join('').trim():''}
export function mapLayerLabel(names,key){if(!mapLayers.includes(key))throw Error('unknown map layer');return cleanLayerLabel(names?.[key])||mapLayerDefaults[key]}
export function setMapLayerLabel(names,key,value){if(!mapLayers.includes(key))throw Error('unknown map layer');let next={};for(let k of mapLayers){let label=cleanLayerLabel(names?.[k]);if(label&&label!==mapLayerDefaults[k])next[k]=label}let label=cleanLayerLabel(value);if(label&&label!==mapLayerDefaults[key])next[key]=label;else delete next[key];return next}

// Hidden layers are temporarily protected without changing saved explicit locks.
export function effectiveStampLocks(locks,visibility){let out={};for(let key of stampLayers)if(stampLayerLocked(locks,key)||!editorLayerVisible(visibility,key))out[key]=true;return out}

export function stampRange(x1,y1,x2,y2,w=30,h=20){
 if(![x1,y1,x2,y2].every(Number.isInteger)||Math.min(x1,x2,y1,y2)<0||Math.max(x1,x2)>=w||Math.max(y1,y2)>=h)throw Error('範囲外');
 return {x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x1-x2)+1,h:Math.abs(y1-y2)+1};
}
export function copyStampRange(stamps,rect,locks,rows=[]){
 return {w:rect.w,h:rect.h,stamps:stamps.filter(a=>stampLayers.includes(a.layer)&&!stampProtected(locks,a.layer,a.subLayer,rows)&&a.x>=rect.x&&a.x<rect.x+rect.w&&a.y>=rect.y&&a.y<rect.y+rect.h).map(a=>({x:a.x-rect.x,y:a.y-rect.y,layer:a.layer,asset:a.asset,...(a.subLayer?{subLayer:a.subLayer}:{})}))};
}
// Overlay-only paste: preserve existing stamps, skip locked/hidden targets.
export function planStampRangePaste(stamps,clip,x,y,locks,w=30,h=20,rows=[]){
 if(!clip||![x,y,clip.w,clip.h].every(Number.isInteger)||x<0||y<0||clip.w<1||clip.h<1||x+clip.w>w||y+clip.h>h||!Array.isArray(clip.stamps))throw Error('貼り付け範囲がマップ外です');
 let result=[...stamps],occupied=new Set(stamps.map(a=>a.x+','+a.y+','+a.layer+','+(a.subLayer||''))),added=0,skipped=0;
 for(let a of clip.stamps){
  if(!stampLayers.includes(a.layer)||!a.asset||![a.x,a.y].every(Number.isInteger)||a.x<0||a.y<0||a.x>=clip.w||a.y>=clip.h)throw Error('コピー内容不正');
  let nx=x+a.x,ny=y+a.y,key=nx+','+ny+','+a.layer+','+(a.subLayer||'');
  if(a.subLayer&&!rows.some(v=>v.id===a.subLayer&&v.role===a.layer))throw Error('貼り付け先に同じ副レイヤーがありません');
  if(stampProtected(locks,a.layer,a.subLayer,rows)||occupied.has(key)){skipped++;continue}
  occupied.add(key);result.push({x:nx,y:ny,layer:a.layer,asset:a.asset,...(a.subLayer?{subLayer:a.subLayer}:{})});added++;
 }
 return {stamps:result,added,skipped};
}

/* Optional per-map stamp sublayers. Default stamps retain their original role and order.
 * Sub-layer visibility/locks are editor-only; export and runtime always include them. */
export function stampSubLayers(m,role){return (Array.isArray(m.stampSubLayers)?m.stampSubLayers:[]).filter(v=>v.role===role)}
export function validateStampSubLayers(m){let rows=m.stampSubLayers;if(rows===undefined)return !(m.stamps||[]).some(a=>a.subLayer);if(!Array.isArray(rows)||rows.length>48)return false;let ids=new Set();for(let v of rows){if(!v||typeof v.id!=='string'||!/^sl-[a-z0-9-]{1,48}$/.test(v.id)||ids.has(v.id)||!stampLayers.includes(v.role)||typeof v.name!=='string'||!cleanLayerLabel(v.name)||v.name!==cleanLayerLabel(v.name)||v.hidden!==undefined&&typeof v.hidden!=='boolean'||v.locked!==undefined&&typeof v.locked!=='boolean')return false;ids.add(v.id)}return !(m.stamps||[]).some(a=>a.subLayer&&!rows.some(v=>v.id===a.subLayer&&v.role===a.layer))}
export function stampProtected(locks,layer,sub,rows=[]){if(stampLayerLocked(locks,layer))return true;if(!sub)return false;let v=rows.find(v=>v.id===sub&&v.role===layer);return !v||v.hidden===true||v.locked===true}
export function orderedStamps(m,role,editor=false){let rows=stampSubLayers(m,role),rank=new Map(rows.map((v,i)=>[v.id,i+1]));return (m.stamps||[]).filter(a=>a.layer===role&&(!editor||!rows.find(v=>v.id===a.subLayer)?.hidden)).sort((a,b)=>(rank.get(a.subLayer)||0)-(rank.get(b.subLayer)||0))}
export function addStampSubLayer(m,role,id,name){let rows=m.stampSubLayers||[];let next=[...rows,{role,id,name:cleanLayerLabel(name)||'新規レイヤー'}];if(!validateStampSubLayers({...m,stampSubLayers:next}))throw Error('副レイヤーの形式または上限が不正');return next}
export function editStampSubLayer(m,id,patch){let rows=m.stampSubLayers||[];if(!rows.some(v=>v.id===id))throw Error('副レイヤーがありません');let next=rows.map(v=>v.id===id?{...v,...('name'in patch?{name:cleanLayerLabel(patch.name)||v.name}:{}),...('hidden'in patch?{hidden:!!patch.hidden}:{}),...('locked'in patch?{locked:!!patch.locked}:{})}:v);return next}
export function moveStampSubLayer(m,id,delta){let rows=[...(m.stampSubLayers||[])],i=rows.findIndex(v=>v.id===id);if(i<0||![-1,1].includes(delta))return rows;let indices=rows.map((v,j)=>v.role===rows[i].role?j:-1).filter(j=>j>=0),j=indices[indices.indexOf(i)+delta];if(j!==undefined)[rows[i],rows[j]]=[rows[j],rows[i]];return rows}
export function removeStampSubLayer(m,id){if((m.stamps||[]).some(v=>v.subLayer===id))throw Error('画像がある副レイヤーは削除できません。先に画像を消去してください');return (m.stampSubLayers||[]).filter(v=>v.id!==id)}

/* Duplicate one editable image sublayer at the same coordinates, with a fresh ID.
 * No target edits before validation; target's existing layers/stamps are untouched. */
export function planStampSubLayerDuplicate(source,target,id,newId,assetIds){
 if(!validateStampSubLayers(source)||!validateStampSubLayers(target))throw Error('副レイヤー形式不正');
 let v=(source.stampSubLayers||[]).find(a=>a.id===id);
 if(!v||stampProtected(effectiveStampLocks(source.editorStampLocks,source.editorLayerVisibility),v.role,id,source.stampSubLayers))throw Error('非表示・ロック中の副レイヤーは複製できません');
 if(stampLayerLocked(effectiveStampLocks(target.editorStampLocks,target.editorLayerVisibility),v.role))throw Error('複製先の親レイヤーは保護されています');
 let rows=addStampSubLayer(target,v.role,newId,v.name),stamps=[...(target.stamps||[])],added=0,seen=new Set();
 for(let a of source.stamps||[])if(a.subLayer===id){
  if(!Number.isInteger(a.x)||!Number.isInteger(a.y)||a.x<0||a.y<0||a.x>=target.map.w||a.y>=target.map.h||!assetIds.has(a.asset))throw Error('画像素材・座標を確認してください');
  let key=a.x+','+a.y;if(seen.has(key))throw Error('副レイヤー内に重複座標があります');seen.add(key);
  stamps.push({x:a.x,y:a.y,layer:v.role,asset:a.asset,subLayer:newId});added++;
 }
 return {rows,stamps,added};
}
