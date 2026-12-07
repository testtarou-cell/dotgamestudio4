// Image generation briefs and non-destructive asset pack staging.
export const artKinds=[
 ['walk','歩行キャラ','3 columns × 4 rows; 12 equally sized cells, one identical character per cell; rows facing down, left, right, up; columns step-left, idle, step-right. Target each cell 24×32 px, sheet 72×128 px. Flat pure magenta background or true transparency. All feet aligned, equal body scale. No border or text.'],
 ['face','顔グラ','One head-and-shoulders portrait, square 48×48 px target, face large and clearly readable. No frame, letters or interface.'],
 ['standing','大型立ち絵','One full character, 96×112 px target, transparent background or flat magenta. No text, no frame.'],
 ['battleActor','戦闘用味方','One left-facing battle pose, 32×40 px target, entire weapon and character visible, isolated on transparent or flat magenta background.'],
 ['enemy','敵画像','Single monster, 96×96 px target, transparent or flat magenta, no floor, no text.'],
 ['battle','戦闘背景','Landscape 3:2, target 240×160 px. Side-view environment with clear combat space in center and foreground. No characters, text, interface, frame or icons.'],
 ['map','マップ背景','Top-down RPG map, aspect 3:2, target 480×320 px, 30×20 logical tiles of 16 px. Clear walkable paths and doors. No characters, lettering or HUD.'],
 ['object','マップオブジェクト','One isolated object, aligned to a 16px tile grid, transparent or flat pure magenta background. No characters, interface or labels.'],
 ['ui','UI素材','One isolated pixel art window frame or cursor, transparent outside the shape, no lettering, no example screenshot.'],
 ['scene','一枚絵','Landscape 3:2, 240×160 target, narrative illustration without subtitles, UI, borders or logos.']
];
export function imageBrief(kind,idea,context={}){let spec=artKinds.find(x=>x[0]===kind);if(!spec)throw Error('不明な素材種別');if(!String(idea).trim())throw Error('制作指示を入力してください');return ['Generate ONLY the actual game asset image, NOT a promotional poster, design dashboard, mockup, infographic, roadmap or tutorial.','Game: '+String(context.name||'original RPG').slice(0,160),'Region: '+String(context.map||'').slice(0,120),'Asset: '+spec[1],spec[2],'Art direction: polished classic 16-bit JRPG pixel art, controlled pixel clusters, crisp readable silhouettes, rich but coherent palette, no blur or vector gradients. Match any supplied character reference; maintain identity and outfit across all frames.','Description: '+String(idea).slice(0,2000),'The output must be the standalone asset only.'].join('\n')}
export function planArtPack(existing,incoming,idFactory,mode='replace'){
 let out=existing.slice(),used=new Set(out.map(a=>a.id)),backups=0,added=0,replaced=0;
 for(let a of incoming){let i=out.findIndex(b=>b.id===a.id);if(i<0){out.push(a);used.add(a.id);added++;continue}let id;for(let tries=0;tries<100;tries++){id=idFactory();if(id&&!used.has(id))break;id=null}if(!id)throw Error('素材IDを生成できません');used.add(id);if(mode==='add'){out.push({...a,id});added++}else{let old=out[i];out.push({...old,id,name:old.name+'（差し替え前）',backupOf:old.id});out[i]=a;backups++;replaced++}}
 return {assets:out,added,replaced,backups}
}
// Explicit alias targets from a generated art pack. Preserve existing IDs so that
// saves, maps, events and NPC references do not require rewriting.
export function resolveArtTargets(existing,incoming){
 let byId=new Map(existing.map(a=>[a.id,a])),seen=new Set(),list=[],matched=0;
 for(let a of incoming){
  let targets=(a.replaceIds||[]).filter(id=>byId.has(id));
  if(!targets.length)targets=[a.id];
  for(let id of targets){
   if(seen.has(id))throw Error('素材の適用先が重複: '+id);seen.add(id);
   let old=byId.get(id);
   if(old&&['顔グラ','大型立ち絵'].includes(old.category)&&old.category!==a.category)throw Error('顔・立ち絵を他用途で置換できません: '+id);
   if(old&&a.category==='歩行'&&(old.cols!==3||old.rows!==4))throw Error('歩行素材の適用先が不正: '+id);
   if(old&&id!==a.id)matched++;
   const {replaceIds,...asset}=a;
   // A repeated import must not create another identical backup.
   if(old&&old.dot?.pixels===asset.dot?.pixels&&old.dot?.palette===asset.dot?.palette&&old.dot?.width===asset.dot?.width&&old.dot?.height===asset.dot?.height&&old.dot?.transparent===asset.dot?.transparent&&old.cols===asset.cols&&old.rows===asset.rows&&JSON.stringify(old.directionRows||[])===JSON.stringify(asset.directionRows||[]))continue;
   list.push({...asset,id});
  }
 }
 return {list,matched};
}
export function validateArtAliases(a){
 if(a.replaceIds===undefined)return [];
 if(!Array.isArray(a.replaceIds)||a.replaceIds.length>8||a.replaceIds.some(x=>typeof x!=='string'||!x||x.length>100)||new Set(a.replaceIds).size!==a.replaceIds.length)throw Error('素材適用先IDが不正: '+a.id);
 return a.replaceIds.slice();
}

export function applyGeneratedWalk(data,asset){
 if(asset.cols!==3||asset.rows!==4||asset.category!=='歩行')throw Error('歩行素材が必要です');
 const targets=new Set(validateArtAliases(asset));if(!data.assets.some(a=>a.id===asset.id))data.assets.push(asset);
 let count=0;const apply=a=>{if(a&&targets.has(a.asset)){a.asset=asset.id;count++}};
 for(let a of data.actors||[])apply(a);
 for(let m of data.maps||[])for(let a of m.mobs||[])apply(a);
 for(let a of [...(data.events||[]),...(data.eventRules||[])])apply(a);
 return count;
}

// Inspect actual referenced artwork, not just installed pack entries.
export function artProductionQueue(data){
 const byId=new Map((data.assets||[]).map(a=>[a.id,a])),rows=[];
 const add=(kind,name,id,region='')=>{let a=byId.get(id),expected=kind==='enemy'?[96,96]:[240,160],sizeOk=a?.dot?.width===expected[0]&&a?.dot?.height===expected[1]&&(a.cols||1)===1&&(a.rows||1)===1;let status=!a?'missing':!sizeOk?'size':a.artOrigin==='ai-generated-individual'?'ready':'interim';rows.push({kind,name,id:id||'',region,status})};
 for(let e of data.enemies||[])add('enemy',e.name,e.asset);
 for(let m of data.maps||[])if(m.travelMode!=='atlas'&&!['world','inn','home'].includes(m.id))add('battle',m.name,m.battle,m.name);
 return rows;
}

// Fit enemy art without stretching; battle backgrounds use centered cover cropping.
export function artFitRect(sw,sh,w,h,cover=false){
 if(![sw,sh,w,h].every(n=>Number.isFinite(n)&&n>0))throw Error('画像寸法が不正です');
 let scale=cover?Math.max(w/sw,h/sh):Math.min(w/sw,h/sh),dw=Math.max(1,Math.round(sw*scale)),dh=Math.max(1,Math.round(sh*scale));
 return {x:Math.floor((w-dw)/2),y:Math.floor((h-dh)/2),w:dw,h:dh};
}
export function removeMagenta(rgba){let out=new Uint8ClampedArray(rgba);for(let i=0;i<out.length;i+=4)if(out[i]>=235&&out[i+1]<=35&&out[i+2]>=235)out[i+3]=0;return out}

// Technical measurements, not a subjective aesthetic grade.
export function artMetrics(rgba,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4)throw Error('画像寸法が不正');
 let count=0,partial=0,edge=0,colors=new Map(),r=0,g=0,b=0;
 for(let i=0;i<w*h;i++){let j=i*4,a=rgba[j+3];if(!a)continue;count++;if(a<255)partial++;let x=i%w,y=Math.floor(i/w);if(x===0||y===0||x===w-1||y===h-1)edge++;let c=(rgba[j]>>3)<<11|(rgba[j+1]>>2)<<5|rgba[j+2]>>3;colors.set(c,(colors.get(c)||0)+1);r+=rgba[j];g+=rgba[j+1];b+=rgba[j+2]}
 return {coverage:count/(w*h),partial,edge,colors:colors.size,mean:count?[r/count,g/count,b/count]:[0,0,0],palette:[...colors].sort((a,b)=>b[1]-a[1]).slice(0,32).map(([c])=>[(c>>11)*255/31,((c>>5)&63)*255/63,(c&31)*255/31].map(Math.round))};
}
export function matchPalette(rgba,palette,strength=1){
 if(!palette.length||!Number.isFinite(strength)||strength<0||strength>1)throw Error('基準パレットが不正');
 let out=new Uint8ClampedArray(rgba);for(let j=0;j<out.length;j+=4){if(!out[j+3])continue;let best=null,d=Infinity;for(let c of palette){let n=(out[j]-c[0])**2+(out[j+1]-c[1])**2+(out[j+2]-c[2])**2;if(n<d){d=n;best=c}}for(let k=0;k<3;k++)out[j+k]=Math.round(out[j+k]*(1-strength)+best[k]*strength)}return out;
}
export function imageQuality(rgba,w,h,kind){let m=artMetrics(rgba,w,h),warnings=[];if(!m.coverage)warnings.push('完全透明');if(kind==='enemy'&&m.coverage>.92)warnings.push('透過背景を確認');if(kind==='enemy'&&m.edge)warnings.push('外周への接触・切れを確認');if(kind==='battle'&&m.coverage<1)warnings.push('戦闘背景に透明画素');if(m.partial)warnings.push('半透明画素あり');return {...m,warnings}}
