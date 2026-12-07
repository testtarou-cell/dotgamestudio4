import {decodeDot} from './sdot.js';
import {validatePixelCollision,tileFootClear} from './pixel-tools.js';
import {validateStampSubLayers} from './map-layers.js';
import {eventAudit,expandEventCommands} from './event-sequence.js';
// Strict, append-only import: never silently substitute a different database or asset.
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id), xy=o=>Number.isInteger(o?.x)&&Number.isInteger(o?.y)&&o.x>=0&&o.x<30&&o.y>=0&&o.y<20;
const keys=new Set(['asset','portrait','standing','scene','background','foreground','battle','battleAsset']);
function walkAssets(o,fn){if(!o||typeof o!=='object')return;if(Array.isArray(o)){for(let a of o)walkAssets(a,fn);return}for(let [k,v] of Object.entries(o)){if(keys.has(k)&&typeof v==='string'&&v)o[k]=fn(v);else if(k==='tileImages'&&Array.isArray(v))o[k]=v.map(row=>Array.isArray(row)?row.map(id=>typeof id==='string'&&id?fn(id):id):row);else if(['faces','standingVariants'].includes(k)&&Array.isArray(v))o[k]=v.map(id=>typeof id==='string'&&id?fn(id):id);else walkAssets(v,fn)}}
function indexAssets(p){if(!Array.isArray(p.rpg?.assets))throw Error('素材一覧が不正');let out=new Map();for(let a of p.rpg.assets){if(!a||typeof a.id!=='string'||!a.id||out.has(a.id))throw Error('素材ID重複・不正');out.set(a.id,a)}return out}
function validateImage(a){if(a.dot){decodeDot(a.dot);let c=a.cols??1,d=a.rows??1;if(!Number.isInteger(c)||!Number.isInteger(d)||c<1||d<1||a.dot.width%c||a.dot.height%d)throw Error('フレーム寸法不正: '+a.id)}else if(!a.mapRef&&!(typeof a.data==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(a.data)))throw Error('未対応画像形式: '+a.id)}
export function planComponentTransfer(target,source,options){
 let kind=options?.kind,src=indexAssets(source),dst=indexAssets(target),added=[],used=new Set(),map=null,event=null,removedPortals=0,removedNpcs=0,renames=new Map();
 const transferAsset=id=>{
  if(renames.has(id))return renames.get(id);
  let a=src.get(id);if(!a)throw Error('素材が見つかりません: '+id);validateImage(a);
  let copy=structuredClone(a),newId=id;
  if(a.mapRef){if(!map||a.mapRef!==options.sourceId)throw Error('他マップ参照素材は移植不可: '+id);newId=options.newId+'-image-'+added.length;while(dst.has(newId)||used.has(newId))newId+='-copy';copy.id=newId;copy.mapRef=map.id}
  else if(dst.has(id)){if(!eq(dst.get(id),a))throw Error('同じIDの異なる素材: '+id);renames.set(id,id);return id}
  if(used.has(newId)||dst.has(newId))throw Error('素材ID衝突: '+newId);
  used.add(newId);renames.set(id,newId);added.push(copy);return newId
 };
 if(kind==='asset'){transferAsset(options.sourceId)}
 else if(kind==='map'){
  let m=source.world?.maps?.find(a=>a.id===options.sourceId);
  if(!m||!validId(options.newId)||target.world.maps.length>=64||target.world.maps.some(a=>a.id===options.newId)||m.map?.w!==30||m.map?.h!==20||!Array.isArray(m.map.tiles)||m.map.tiles.length!==600||m.map.tiles.some(v=>![0,1,2,3].includes(v))||!validatePixelCollision(m)||!validateStampSubLayers(m)||!Array.isArray(m.portals))throw Error('マップ・移植先IDが不正');
  map=structuredClone(m);map.id=options.newId;map.name=(m.name||m.id)+'（移植）';
  // External portals, NPCs and separate event lists are deliberately not imported.
  removedPortals=map.portals.filter(a=>a.to!==m.id||a.requires).length;map.portals=map.portals.filter(a=>a.to===m.id&&!a.requires).map(a=>({...a,to:map.id}));removedNpcs=(map.mobs||[]).length;map.mobs=[];
  for(let a of map.portals)if(!xy(a)||!xy({x:a.tx,y:a.ty})||map.travelMode!=='atlas'&&!tileFootClear(map,a.tx,a.ty))throw Error('自己ポータルの座標不正');
  walkAssets(map,transferAsset);
 }else if(kind==='event'){
  let list=source.rpg.eventRules||[],e=list[options.index],m=target.world.maps.find(a=>a.id===options.targetMap);
  if(!Number.isInteger(options.index)||!e||!xy(e)||!m||m.travelMode==='atlas'||!xy(options)||!tileFootClear(m,options.x,options.y))throw Error('イベント・配置先不正');
  // Map only referenced ordinal entries; exact unique data match, no fuzzy names.
  function ordinal(table,id,allowNone=false){
   if(allowNone&&(id===undefined||id===-1))return id;
   let from=table==='music'?source.world.music:source.rpg[table],to=table==='music'?target.world.music:target.rpg[table];
   if(!Number.isInteger(id)||id<0||!from?.[id]||!Array.isArray(to))throw Error('参照が不正: '+table+' '+id);
   if(eq(from,to)){checkOrdinalArt(table,from[id]);return id}
   let found=to.map((v,i)=>eq(v,from[id])?i:-1).filter(i=>i>=0);
   if(found.length!==1)throw Error('参照先を一意に特定できません: '+table+' '+id);
   checkOrdinalArt(table,from[id]);return found[0]
  }
  function checkOrdinalArt(table,row){
   if(!['actors','enemies','items'].includes(table))return;
   walkAssets(structuredClone(row),id=>{if(!src.has(id)||!dst.has(id)||!eq(src.get(id),dst.get(id)))throw Error('参照DBの素材が一致しません: '+id);return id})
  }
  function extraIds(v){if(v===undefined||v==='')return v;if(typeof v!=='string'||v.split(',').some(x=>!/^\d+$/.test(x.trim())))throw Error('追加敵参照不正');return v.split(',').map(x=>ordinal('enemies',Number(x))).join(',')}
  function remap(c){
   if(c.type==='dialogue'&&c.speakerActor!==undefined)c.speakerActor=ordinal('actors',c.speakerActor,true);
   if(c.type==='battle'){c.enemy=ordinal('enemies',c.enemy);if(c.extraEnemies!==undefined)c.extraEnemies=extraIds(c.extraEnemies)}
   if(c.type==='bgm')c.track=ordinal('music',c.track,true);
  }
  if([...(target.events||[]),...(target.rpg.eventRules||[])].some(a=>(a.map||'main')===m.id&&a.x===options.x&&a.y===options.y)||[...(m.mobs||[]),...m.portals].some(a=>a.x===options.x&&a.y===options.y)||(target.world.start?.map||target.world.maps[0]?.id)===m.id&&options.x===(target.world.start?.x??15)&&options.y===(target.world.start?.y??18)||target.world.maps.some(a=>(a.portals||[]).some(q=>q.to===m.id&&q.tx===options.x&&q.ty===options.y)))throw Error('配置先に既存イベント・NPC・出入口・開始地点があります');
  event=structuredClone(e);event.map=m.id;event.x=options.x;event.y=options.y;
  if(event.speakerActor!==undefined)event.speakerActor=ordinal('actors',event.speakerActor,true);if(event.enemy!==undefined)event.enemy=ordinal('enemies',event.enemy,true);if(event.extraEnemies!==undefined)event.extraEnemies=extraIds(event.extraEnemies);if(event.shopItems!==undefined){if(!Array.isArray(event.shopItems))throw Error('店舗在庫不正');event.shopItems=event.shopItems.map(id=>ordinal('items',id))}
  // Reject any global flag/variable interaction instead of guessing a namespace.
  if(event.flag||event.requires||event.recruit>=0||event.rewardItem>=0||event.rewardGold>0)throw Error('フラグ・報酬・加入のあるイベントは個別移植未対応');
  for(let list of [event.commands,...(event.pages||[]).map(p=>p.commands)].filter(Array.isArray)){
   if(list.some(c=>['flag','ifFlag','choice','variable','ifVariable','common','party'].includes(c.type)||c.type==='move'&&c.target!=='player'))throw Error('共有状態・NPC参照コマンドは個別移植未対応');
   expandEventCommands(list,source.rpg);
   for(let c of list)remap(c);
  }
  if((event.pages||[]).some(p=>p.conditions?.some(c=>c.kind!=='always')))throw Error('フラグ・変数条件ページは個別移植未対応');
  walkAssets(event,transferAsset);
  // Identical actor/enemy entries can still reference a conflicting asset ID.
  for(let id of [event.speakerActor,...[event.commands,...(event.pages||[]).map(p=>p.commands)].filter(Array.isArray).flat().filter(c=>c.type==='dialogue').map(c=>c.speakerActor)].filter(i=>Number.isInteger(i)&&i>=0)){
   let actor=target.rpg.actors[id];walkAssets(structuredClone(actor),asset=>{if(!dst.has(asset)||!eq(dst.get(asset),src.get(asset)))throw Error('話者素材が一致しません: '+asset);return asset});
  }
  let issues=eventAudit({world:target.world,rpg:{...target.rpg,assets:[...target.rpg.assets,...added],eventRules:[event]}}).filter(x=>x.issues.length);if(issues.length)throw Error(issues[0].issues.join(' / '));
 }else throw Error('移植種別不正');
 if(target.rpg.assets.length+added.length>4096)throw Error('素材件数上限');
 return {assets:[...target.rpg.assets,...added],maps:map?[...target.world.maps,map]:target.world.maps,events:event?[...target.rpg.eventRules,event]:target.rpg.eventRules,addedAssets:added.length,map,event,removedPortals,removedNpcs};
}
