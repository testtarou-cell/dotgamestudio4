// Read-only asset reference index and quality checks for Studio3 projects.
export function assetReferences(p){
 const refs=[];const add=(obj,key,path,label)=>{let id=obj?.[key];if(typeof id==='string'&&id)refs.push({id,path:path+'.'+key,label})};
 let w=p.world||{},r=p.rpg||{};
 for(let k of ['title','ending','battle'])add(w,k,'world','作品 '+k);
 if(Array.isArray(w.opening?.cues))for(let [i,c] of w.opening.cues.entries())add(c,'asset','world.opening.cues.'+i,'オープニング '+(i+1));
 for(let [i,m] of (w.maps||[]).entries()){
  let path='world.maps.'+i,n=m.name||m.id;
  for(let k of ['background','foreground','battle'])add(m,k,path,n+' '+k);
  for(let [j,row] of (m.tileImages||[]).entries())for(let [k,id] of (Array.isArray(row)?row:[]).entries())add(row,k,path+'.tileImages.'+j,n+' 地形');
  for(let key of ['mobs','mapObjects','stamps','effects'])for(let [j,a] of (m[key]||[]).entries()){let q=path+'.'+key+'.'+j;add(a,'asset',q,n+' '+key+' '+(a.name||j+1));if(key==='mobs')add(a,'portrait',q,n+' NPC顔')}
 }
 for(let [i,a] of (r.actors||[]).entries()){let path='rpg.actors.'+i;for(let k of ['asset','battleAsset','portrait','standing'])add(a,k,path,a.name+' '+k);for(let [j] of (a.faces||[]).entries())add(a.faces,j,path+'.faces',a.name+' 表情 '+(j+1));for(let [j] of (Array.isArray(a.standingVariants)?a.standingVariants:[]).entries())add(a.standingVariants,j,path+'.standingVariants',a.name+' 大型立ち絵 '+(j+2))}
 for(let [i,a] of (r.enemies||[]).entries())add(a,'asset','rpg.enemies.'+i,a.name+' 敵画像');
 for(let [list,path] of [[p.events||[],'events'],[r.eventRules||[],'rpg.eventRules']])for(let [i,e] of list.entries()){
  let q=path+'.'+i,n=(e.map||'main')+' '+(e.speaker||'イベント')+' #'+(i+1);for(let k of ['asset','portrait','standing','scene'])add(e,k,q,n+' '+k);
  const commands=(list,path,label)=>{for(let [j,c] of (list||[]).entries())for(let k of ['asset','portrait','standing','scene'])add(c,k,path+'.'+j,label+' コマンド '+(j+1)+' '+k)};
  commands(e.commands,q+'.commands',n);for(let [j,page] of (e.pages||[]).entries())commands(page.commands,q+'.pages.'+j+'.commands',n+' ページ '+(j+1));
 }
 for(let [i,e] of (r.commonEvents||[]).entries())for(let [j,c] of (e.commands||[]).entries())for(let k of ['asset','portrait','standing','scene'])add(c,k,'rpg.commonEvents.'+i+'.commands.'+j,'共通 '+e.name+' '+(j+1));
 for(let [key,arr] of Object.entries(p.screens||{}))for(let [i,n] of (arr||[]).entries())add(n,'asset','screens.'+key+'.'+i,key+' UI部品 '+(i+1));
 return refs;
}
export function assetAudit(p){
 const assets=p.rpg?.assets||[],refs=assetReferences(p),byId=new Map(),counts=new Map(),duplicates=[],bad=[];
 for(let a of assets){if(byId.has(a.id))duplicates.push(a.id);byId.set(a.id,a);if(a.dot){let {width:w,height:h}=a.dot,cols=a.cols||1,rows=a.rows||1;if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1||w%cols||h%rows)bad.push({id:a.id,name:a.name,issue:'フレーム寸法が不正'})}else if(a.mapRef&&!(p.world?.maps||[]).some(m=>m.id===a.mapRef))bad.push({id:a.id,name:a.name,issue:'参照マップなし'});else if(!a.data&&!a.mapRef)bad.push({id:a.id,name:a.name,issue:'画像データなし'});}
 for(let r of refs)counts.set(r.id,(counts.get(r.id)||0)+1);
 return {refs,counts,duplicates,bad,missing:refs.filter(r=>!byId.has(r.id)),unreferenced:assets.filter(a=>!counts.has(a.id))};
}
export function setDirectionRow(rows,dir,row){if(!Array.isArray(rows)||rows.length!==4||new Set(rows).size!==4||!rows.every(n=>Number.isInteger(n)&&n>=0&&n<4)||!Number.isInteger(dir)||dir<0||dir>3||!Number.isInteger(row)||row<0||row>3)throw Error('方向の行指定が不正');let out=rows.slice(),other=out.indexOf(row);out[other]=out[dir];out[dir]=row;return out}
export function compareFrame(a,rows,dir,phase){if(!a?.dot||a.cols!==3||a.rows!==4||a.dot.width%3||a.dot.height%4)return null;let w=a.dot.width/3,h=a.dot.height/4,frame=rows[dir]*3+[1,0,1,2][phase%4];return {x:frame%3*w,y:Math.floor(frame/3)*h,w,h}}
