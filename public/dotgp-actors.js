// ACTR: initial visual snapshot, not event execution or persistent actor state.
// Header map count, per-map 8B directory (record ordinal, count, omitted count),
// 16B records: image/frame u16, x/y/depth i16, target w/h u16, kind u8, reserved.
import {characterSize} from './character-art.js';
import {validRows} from './character-designer.js';
import {imageRecord} from './dotgp-images.js';
export const ACTOR_LIMIT=64;
function directionRows(a){let rows=a.directionRows;if(!a.directionRowsEdited&&/^actor[012]$/.test(a.id)&&JSON.stringify(rows)==='[0,2,1,3]')rows=[0,3,1,2];return validRows(rows)?rows:[0,3,1,2]}
function idleFrame(a){return a.cols===3&&a.rows===4?directionRows(a)[0]*3+1:0}
// WALK: u32 asset count + four direction rows (down,left,right,up) per asset.
// 255,255,255,255 marks a non-walking or unconverted image.
export function encodeWalkRows(assets,index,imageBytes){let out=new Uint8Array(4+4*assets.length);new DataView(out.buffer).setUint32(0,assets.length,true);out.fill(255,4);for(let [i,a] of assets.entries()){let im=imageRecord(index,i,imageBytes);if(im&&im.cols===3&&im.rows===4&&im.width%3===0&&im.height%4===0)out.set(directionRows(a),4+4*i)}return out}
export function readWalkRows(data,i,assetCount){if(!(data instanceof Uint8Array)||data.length!==4+4*assetCount||new DataView(data.buffer,data.byteOffset,data.byteLength).getUint32(0,true)!==assetCount||!Number.isInteger(i)||i<0||i>=assetCount)throw Error('WALK形式不正');let rows=[...data.subarray(4+i*4,8+i*4)];if(rows.every(v=>v===255))return null;if(!validRows(rows))throw Error('WALK方向不正');return rows}
export function encodeInitialActors(p,index,imageBytes){
 const maps=p.world.maps,assets=p.rpg.assets,ids=new Map(assets.map((a,i)=>[a.id,i])),records=[],dirs=[];
 for(const [mi,m] of maps.entries()){
  const offset=records.length;let omitted=0;
  function actorRecord(a,kind){
   let image=ids.get(a.asset),asset=assets[image],im=image===undefined?null:imageRecord(index,image,imageBytes);
   if(!im||im.width%im.cols||im.height%im.rows||im.width/im.cols>320||im.height/im.rows>320||!Number.isInteger(a.x)||!Number.isInteger(a.y)||a.x<0||a.x>=30||a.y<0||a.y>=20)return null;
   const {w,h}=a.asset==='hero-chest'&&kind===2?{w:16,h:16}:characterSize(m,asset,a);
   return {image,frame:idleFrame(asset),x:a.x*16+Math.floor((16-w)/2),y:a.y*16+16-h,depth:(a.y+1)*16,w,h,kind};
  }
  if(m.travelMode!=='atlas'){
   const hero=p.rpg.actors?.[0],leader=hero?actorRecord({...hero,x:p.world.start?.x??15,y:p.world.start?.y??10},0):null;
   // Leave room for the hero on every walking map, including portal destinations.
   // Preserve event -> leader -> mob tie order on the starting map.
   const cap=ACTOR_LIMIT-(leader?1:0);
   function add(a,kind,limit){let rec=actorRecord(a,kind);if(!rec||records.length-offset>=limit){omitted++;return}records.push(rec)}
   for(const e of [...(p.events||[]),...(p.rpg.eventRules||[])])if((e.map||'main')===m.id&&e.asset&&!e.invisible&&!e.bakedVisual)add(e,2,cap);
   if(mi===0&&hero){if(leader)records.push(leader);else omitted++}
   for(const mob of m.mobs||[])add(mob,1,mi===0?ACTOR_LIMIT:cap);
  }
  dirs.push({offset,count:records.length-offset,omitted:Math.min(65535,omitted)});
 }
 const out=new Uint8Array(4+8*maps.length+16*records.length),v=new DataView(out.buffer);v.setUint32(0,maps.length,true);
 dirs.forEach((d,i)=>{let q=4+8*i;v.setUint32(q,d.offset,true);v.setUint16(q+4,d.count,true);v.setUint16(q+6,d.omitted,true)});
 records.forEach((r,i)=>{let q=4+8*maps.length+16*i;v.setUint16(q,r.image,true);v.setUint16(q+2,r.frame,true);v.setInt16(q+4,r.x,true);v.setInt16(q+6,r.y,true);v.setInt16(q+8,r.depth,true);v.setUint16(q+10,r.w,true);v.setUint16(q+12,r.h,true);out[q+14]=r.kind});
 return out;
}
export function readInitialActors(data,map,index,imageBytes){
 if(!(data instanceof Uint8Array)||data.length<4)throw Error('ACTR形式不正');
 const v=new DataView(data.buffer,data.byteOffset,data.byteLength),n=v.getUint32(0,true),head=4+8*n;
 if(n<1||n>64||head>data.length||(data.length-head)%16||!Number.isInteger(map)||map<0||map>=n)throw Error('ACTR範囲不正');
 let expected=0,result=null;
 for(let i=0;i<n;i++){
  let q=4+i*8,offset=v.getUint32(q,true),count=v.getUint16(q+4,true),omitted=v.getUint16(q+6,true);
  if(offset!==expected||count>ACTOR_LIMIT||head+16*(offset+count)>data.length)throw Error('ACTR索引不正');
  expected+=count;if(i!==map)continue;
  let actors=[];for(let j=0;j<count;j++){let k=head+16*(offset+j),image=v.getUint16(k,true),frame=v.getUint16(k+2,true),x=v.getInt16(k+4,true),y=v.getInt16(k+6,true),depth=v.getInt16(k+8,true),w=v.getUint16(k+10,true),h=v.getUint16(k+12,true),kind=data[k+14],im=imageRecord(index,image,imageBytes);if(!im||im.width%im.cols||im.height%im.rows||im.width/im.cols>320||im.height/im.rows>320||frame>=im.cols*im.rows||!w||w>48||!h||h>64||kind>2||data[k+15])throw Error('ACTR人物不正');actors.push({image,frame,x,y,depth,w,h,kind})}result={actors,omitted};
 }
 if(head+16*expected!==data.length)throw Error('ACTR末尾不正');return result;
}
