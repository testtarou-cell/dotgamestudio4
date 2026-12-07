import {decodeLeafPixels} from './hero-leaf-ideal.js';
// Image packs are loaded only when the ESP32 sample is selected.
const loadPacks=async()=> (await Promise.all([import('./hero-hq-pixels-0.js'),import('./hero-hq-pixels-1.js'),import('./hero-hq-pixels-2.js')])).flatMap(a=>a.default);
const order=['main','forest','cave','desert','snow','sea','fire','sky','castle'];
const assetId=id=>id==='capital'?'hero-capital-hq':'hero-map'+(id==='world'?12:order.indexOf(id));
function requireMap(data,id){let m=data.maps.find(m=>m.id===id);if(!m)throw Error('マップなし: '+id);return m}
const set=(obj,pt,x='x',y='y')=>{if(!Array.isArray(pt)||pt.length!==2)throw Error('座標なし');obj[x]=pt[0];obj[y]=pt[1]};
export function applyIdealRegions(data,records,dots){
 const byId=new Map(records.map(r=>[r.id,r]));
 if(byId.size!==10||!['forest','cave','desert','snow','sea','fire','sky','castle','capital','world'].every(id=>byId.has(id)))throw Error('高品質マップパック不完全');
 if(data.maps.some(m=>m.id==='capital'))throw Error('王都が重複しています');
 const capital={id:'capital',name:'王都グランベル',map:{w:30,h:20,tiles:Array(600).fill(2)},portals:[],mobs:[],mapObjects:[],stamps:[],subtitle:'王国の城門広場',battle:'classic-battle-5'};
 data.maps.push(capital);
 for(let r of records){
  let m=requireMap(data,r.id),dot=dots.get(r.id),id=assetId(r.id);
  if(!dot||dot.width!==480||dot.height!==320||r.tiles.length!==600||r.tiles.some(t=>![0,1,2,3].includes(t)))throw Error('画像/地形形式: '+r.id);
  data.assets=data.assets.filter(a=>a.id!==id);data.assets.push({id,name:m.name+'（高品質歩行用）',category:'背景',cols:1,rows:1,dot});
  Object.assign(m,{background:id,foreground:'',mapImageMode:'baked',classicArt:false,tileImages:[],mapObjects:[],stamps:[],spriteWidth:16,spriteHeight:25});
  m.map.tiles=r.tiles.slice();
  let l=r.layout;
  if(r.id==='world'){m.travelMode='atlas';m.spriteWidth=12;m.spriteHeight=19;continue}
  for(let e of data.eventRules.filter(e=>e.map===m.id)){
   let pos=e.flag?.startsWith('seal')?l.event:e.flag?.startsWith('chest-')?l.chest:l.hint;
   if(!pos)throw Error('イベント座標なし '+m.id+' '+e.speaker);
   set(e,pos);if(l.bakedChest&&e.flag?.startsWith('chest-'))e.bakedVisual=true;
  }
  if(m.id==='capital'){m.mobs=(l.mobs||[]).map(([x,y],i)=>({name:['衛兵','商人','王都の住人'][i],x,y,asset:['hero-npc2','hero-npc0','hero-npc1'][i],radius:2,interval:900,moveType:'random',text:['王宮へようこそ。','港から旅の品が届いたよ。','聖印の勇者さま、旅のご無事を。'][i]}))}
  else for(let [i,n] of (m.mobs||[]).entries()){if(!l.mobs?.[i])throw Error('NPC座標なし '+m.id);set(n,l.mobs[i]);n.radius=2;n.moveType='random'}
 }
 // Preserve the original chapter flags and link topology. The capital is a new
 // intermediary between the harbor and the existing throne-room interior.
 let sea=requireMap(data,'sea'),throne=requireMap(data,'throne'),seaThrone=sea.portals.find(p=>p.to==='throne'),throneSea=throne.portals.find(p=>p.to==='sea');
 if(!seaThrone||!throneSea)throw Error('王宮リンクなし');
 seaThrone.to='capital';throneSea.to='capital';
 capital.portals=[{to:'sea',requires:''},{to:'throne',requires:''},{to:'world',requires:''}];
 const spots=byId.get('world').layout.spots,world=requireMap(data,'world');
 world.portals.push({to:'capital',requires:'seal4'});
 for(let m of data.maps){
  let r=byId.get(m.id),l=r?.layout;
  if(m.id==='world'){
   for(let p of m.portals){set(p,spots[p.to]);set(p,p.to==='main'?[15,18]:byId.get(p.to).layout.entry,'tx','ty')}
   continue;
  }
  for(let p of m.portals){
   if(l){let i=order.indexOf(m.id);let from=m.id==='capital'?(p.to==='sea'?l.back:p.to==='throne'?l.throne:l.world):p.to==='world'?l.world:p.to==='capital'?l.capital:p.to===order[i-1]?l.back:p.to===order[i+1]?l.forward:null;set(p,from)}
   if(p.to==='world'){set(p,spots[m.id],'tx','ty');continue}
   if(p.to==='capital'){set(p,m.id==='throne'?byId.get('capital').layout.throneReturn:byId.get('capital').layout.entry,'tx','ty');continue}
   if(m.id==='capital'&&p.to==='throne'){set(p,[15,17],'tx','ty');continue}
   if(m.id==='capital'&&p.to==='sea'){set(p,byId.get('sea').layout.capitalReturn,'tx','ty');continue}
   let target=byId.get(p.to);
   if(target){let prev=order.indexOf(m.id)<order.indexOf(p.to);set(p,prev?target.layout.entry:target.layout.returnFromNext,'tx','ty')}
  }
 }
 // Remove only unused classic terrain images, not other artwork or legacy assets.
 const usedTiles=new Set(data.maps.flatMap(m=>(m.tileImages||[]).flat()));data.assets=data.assets.filter(a=>!a.id.startsWith('classic-tile-')||usedTiles.has(a.id));
 data.espProfile??={};data.espProfile.mapStorage='RGB565 baked maps; tile/strip streaming planned; atlas selection';return data
}
export async function installIdealRegions(data){let records=await loadPacks(),dots=new Map();for(let r of records){let bytes=Uint8Array.from(atob(r.packed),c=>c.charCodeAt(0)),raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());dots.set(r.id,decodeLeafPixels(raw))}return applyIdealRegions(data,records,dots)}
