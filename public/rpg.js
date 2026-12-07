// RPG domain module: deterministic state, independent of DOM.
export function defaults(){return {assets:[],actors:[{name:'リオ',hp:40,mp:12,atk:9,def:3,asset:''},{name:'ノア',hp:28,mp:20,atk:6,def:2,asset:''}],enemies:[{name:'迷い草',hp:18,atk:5,def:1,xp:12,gold:8},{name:'時の番人',hp:55,atk:9,def:3,xp:35,gold:30}],items:[{name:'薬草',heal:20,price:8},{name:'旅人の剣',atk:4,price:25}],formations:[],quests:[{name:'森の時計',description:'迷い草を倒す',enemy:0,reward:20}],eventRules:[]}}
function member(a,index){return {...a,...(a.extraStats?{extraStats:{...a.extraStats}}:{}),actorIndex:index,maxHp:a.hp,maxMp:a.mp,level:1,xp:0,equip:0}}
// Optional stats are intentionally display/growth data, not combat modifiers.
export const extraStatPresets=[['speed','すばやさ'],['luck','運'],['magicPower','魔力'],['magicDefense','魔法防御'],['dexterity','器用さ'],['vitality','体力'],['intelligence','知力'],['spirit','精神力']];
export function extraStatDefinitions(r){return (Array.isArray(r.extraStats)?r.extraStats:[]).filter(d=>d&&typeof d.id==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(d.id)&&typeof d.label==='string'&&d.label.trim()).slice(0,24)}
export const coreStatusFields=[['level','レベル'],['job','職業'],['hp','HP'],['mp','MP'],['atk','攻撃力'],['def','防御力'],['xp','経験値'],['weapon','武器'],['armor','防具'],['accessory','装飾品']];
export function statusFieldOptions(r){return [...coreStatusFields,...extraStatDefinitions(r).map(d=>['extra:'+d.id,d.label])]}
export function statusFields(r){let options=new Map(statusFieldOptions(r));return Array.isArray(r.statusFields)?r.statusFields.filter(x=>x&&options.has(x.id)&&typeof x.label==='string').slice(0,34):[...options].map(([id,label])=>({id,label}))}
export function statusValue(r,a,id){
 if(!a)return null;
 if(id.startsWith('extra:')){let n=a.extraStats?.[id.slice(6)];return Number.isFinite(n)&&n>=0?n:null}
 switch(id){
 case 'level':return a.level??1;
 case 'job':return r.jobs?.[a.jobId]?.name||null;
 case 'hp':return (a.hp??0)+'/'+(a.maxHp??a.hp??0);
 case 'mp':return (a.mp??0)+'/'+(a.maxMp??a.mp??0);
 case 'atk':return (a.atk||0)+(a.equip||0);
 case 'def':return (a.def||0)+(a.equipDef||0);
 case 'xp':return a.xp??0;
 case 'weapon':case 'armor':case 'accessory':return r.items[gearAt(a,id)]?.name||'なし';
 default:return null;
 }
}
export function statusRows(r,a){return statusFields(r).flatMap(({id,label})=>{let value=statusValue(r,a,id);return value===null?[]:[{id,label,value:String(value)}]})}
export function growExtraStats(a,r){for(let {id} of extraStatDefinitions(r)){let n=a.extraStats?.[id],inc=a.extraStatGrowth?.[id];if(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(inc)&&inc>=0)a.extraStats[id]=Math.min(999999,n+inc)}}

// The optional reserve is stored alongside the active party; no duplicate mutable actor copies.
export function rosterMembers(s){return [...s.party,...(Array.isArray(s.reserve)?s.reserve:[])]}
export function partyRosterIssues(s,r){
 if(!Array.isArray(s.party)||s.party.length<1||s.party.length>4||s.reserve!==undefined&&!Array.isArray(s.reserve))return ['編成形式が不正'];
 const all=rosterMembers(s),ids=new Set(),gearCounts=new Map(),issues=[];
 if(all.length>64)return ['仲間は最大64人'];
 for(let a of all){
  if(!a||!Number.isInteger(a.actorIndex)||!r.actors[a.actorIndex]||ids.has(a.actorIndex)){issues.push('仲間IDが不正または重複');continue}
  ids.add(a.actorIndex);
  if(!['hp','mp','maxHp','maxMp','level','xp','atk','def'].every(k=>Number.isFinite(a[k])&&a[k]>=0)||a.maxHp<1||a.level<1||a.hp>a.maxHp||a.mp>a.maxMp)issues.push('仲間の能力値が不正: '+a.actorIndex);
  if(a.gear!==undefined&&(!a.gear||typeof a.gear!=='object'||Array.isArray(a.gear)||Object.entries(a.gear).some(([slot,id])=>!gearSlots.some(([k])=>k===slot)||!Number.isInteger(id)||id< -1||id>=0&&gearSlot(r.items[id])!==slot)))issues.push('装備形式が不正: '+a.actorIndex);
  for(let id of equippedIds(a)){if(!r.items[id])issues.push('装備参照が不正: '+id);gearCounts.set(id,(gearCounts.get(id)||0)+1)}
 }
 for(let [id,count] of gearCounts)if(!Number.isSafeInteger(s.items?.[id])||s.items[id]<count)issues.push('装備在庫不足: '+id);
 return issues;
}
export function validPartySelection(r,ids){return Array.isArray(ids)&&ids.length>=1&&ids.length<=4&&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<64&&!!r.actors[i])}
export function switchParty(s,r,ids){
 if(s.battle||!validPartySelection(r,ids)||partyRosterIssues(s,r).length)return false;
 const pool=new Map(rosterMembers(s).map(a=>[a.actorIndex,a]));
 for(let id of ids)if(!pool.has(id))pool.set(id,member(r.actors[id],id));
 const party=ids.map(id=>pool.get(id)),reserve=[...pool.values()].filter(a=>!ids.includes(a.actorIndex));
 if(!party.some(a=>a.hp>0)||partyRosterIssues({...s,party,reserve},r).length)return false;
 s.party=party;s.reserve=reserve;return true;
}
export function recruit(s,r,index){
 if(!Number.isInteger(index)||!r.actors[index])return false;
 if(Array.isArray(s.reserve)){
  if(index<0||index>=64||rosterMembers(s).some(a=>a.actorIndex===index)||rosterMembers(s).length>=64)return false;
  let a=member(r.actors[index],index),party=s.party.length<4?[...s.party,a]:s.party,reserve=s.party.length<4?s.reserve:[...s.reserve,a];
  if(partyRosterIssues({...s,party,reserve},r).length)return false;
  s.party=party;s.reserve=reserve;return true;
 }
 if(s.party.length>=4||s.party.some(a=>a.actorIndex===index||a.name===r.actors[index].name))return false;s.party.push(member(r.actors[index],index));return true;
}
// Optional initial loadout. Omitted settings preserve legacy gold/items.
export function initialLoadoutIssues(r){
 let issues=[],valid=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 if(r.startGold!==undefined&&!valid(r.startGold,0,999999))issues.push({index:-1,field:'startGold',message:'初期所持金が範囲外'});
 if(r.startItems!==undefined&&(!r.startItems||typeof r.startItems!=='object'||Array.isArray(r.startItems)))issues.push({index:-1,field:'startItems',message:'初期所持品の形式不正'});
 else if(r.startItems!==undefined)for(let [id,n] of Object.entries(r.startItems))if(!/^(0|[1-9][0-9]*)$/.test(id)||!r.items[Number(id)]||!valid(n,1,99))issues.push({index:-1,field:'startItems',message:'初期所持品の参照・個数不正: '+id});
 let owned=r.startItems===undefined?{0:3}:r.startItems||{},used={};
 for(let [i,a] of r.actors.entries()){
  if(!a||a.startGear===undefined)continue;
  if(!a.startGear||typeof a.startGear!=='object'||Array.isArray(a.startGear)){issues.push({index:i,field:'startGear',message:'初期装備形式不正'});continue}
  for(let [slot,id] of Object.entries(a.startGear)){
   if(!gearSlots.some(([k])=>k===slot)||!Number.isInteger(id)||id<0||gearSlot(r.items[id])!==slot){issues.push({index:i,field:'startGear.'+slot,message:'初期装備の種類・参照不正'});continue}
   if(i<Math.max(1,Math.min(4,r.startPartyCount??4))){used[id]=(used[id]||0)+1;if(used[id]>(owned[id]||0))issues.push({index:i,field:'startGear.'+slot,message:'初期所持品が不足しています'})}
  }
 }
 return issues;
}
export function state(r){
 let s={party:r.actors.slice(0,Math.max(1,Math.min(4,r.startPartyCount??4))).map(member),gold:Number.isSafeInteger(r.startGold)&&r.startGold>=0&&r.startGold<=999999?r.startGold:20,items:r.startItems===undefined?{0:3}:{},flags:{},variables:{},quests:{},questProgress:{},battle:null,log:'',turn:0};
 if(r.startItems&&typeof r.startItems==='object'&&!Array.isArray(r.startItems))for(let [id,n] of Object.entries(r.startItems))if(/^(0|[1-9][0-9]*)$/.test(id)&&r.items[Number(id)]&&Number.isSafeInteger(n)&&n>=1&&n<=99)s.items[id]=n;
 for(let [i,a] of s.party.entries())for(let [slot] of gearSlots){let id=a.startGear?.[slot];if(Number.isInteger(id)&&id>=0)equipGear(s,r,i,slot,id)}
 return s;
}
export function startBattle(s,r,id,ids=[]){if(!r.enemies[id])return false;let group=[id,...ids].slice(0,4).filter(i=>r.enemies[i]).map(i=>({id:i,...r.enemies[i],maxHp:r.enemies[i].hp}));s.battle={...group[0],group,target:0,guards:[],cursor:0,partyConditions:[],round:1};s.log=group.map(e=>e.name).join('・')+' が現れた！';for(let e of group)recordMonster(s,e.id,'seen');s.turn=0;return true}
export function selectTarget(s,d){let b=s.battle;if(!b)return;let alive=b.group.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);if(alive.length)b.target=alive[(alive.indexOf(b.target)+alive.length+d)%alive.length]}
export function command(s,r,cmd,trace=()=>{},random=Math.random){
 const b=s.battle;if(!b)return;
 let living=s.party.filter(a=>a.hp>0),a=currentActor(s);if(!a){s.log='全滅した';s.battle=null;return}
 if(!b.group.some(e=>e.hp>0)){winBattle(s,r,b,random);return}
 if(!b.group[b.target]||b.group[b.target].hp<=0)b.target=b.group.findIndex(e=>e.hp>0);
 let e=b.group[b.target],damage=0,heal=0,label='の行動',notes=[],ai=s.party.indexOf(a);b.partyConditions??=[];b.cursor??=s.turn%living.length;
 let match=typeof cmd==='string'?cmd.match(/^skill:(\d+)(?::(\d+))?$/):null,skill=null,targets=[];
 if(cmd==='magic'||match){let id=cmd==='magic'?0:Number(match[1]);skill=learnedSkills(r,a).find(v=>v.i===id)?.skill;if(!skill){s.log='未習得の技';return}if(a.mp<skill.mp){s.log='MPが足りない';return}let options=skillTargets(s,skill),scope=skillScope(skill),chosen=match?.[2]===undefined?null:Number(match[2]);if(!options.length||chosen!==null&&!options.some(v=>v.i===chosen)){s.log='対象が不正';return}targets=scope==='all'?options:scope==='self'?options:chosen!==null?options.filter(v=>v.i===chosen):skill.kind==='heal'?[options.reduce((x,y)=>x.hp/x.maxHp<y.hp/y.maxHp?x:y)]:allySkill(skill)?[options[0]]:[options.find(v=>v.i===b.target)||options[0]]}
 else if(cmd==='item'&&!(s.items[0]>0)){s.log='薬草がない';return}
 else if(!['attack','item','run','guard'].includes(cmd))return;
 if(cmd==='run'){s.battle=null;s.log='逃げ出した';return}
 if(skipCondition(b.partyConditions,ai,notes,a.name)){label='行動不能'}
 else if(skill){a.mp-=skill.mp;label=skill.name;for(let t of targets){if(skill.kind==='heal'){let ally=s.party[t.i],base=skill.power+a.level*2,n=Math.min(ally.maxHp-ally.hp,base);trace({kind:'heal',actor:a.name,target:ally.name,skill:skill.name,power:skill.power,level:a.level,base,amount:n,hpBefore:ally.hp,hpAfter:ally.hp+n,mpCost:skill.mp});ally.hp+=n;heal+=n}else if(skill.kind==='cure'){let ally=s.party[t.i],condition=b.partyConditions[t.i];b.partyConditions[t.i]=null;notes.push(ally.name+' '+conditionName(condition.kind)+'解除');trace({kind:'cure',actor:a.name,target:ally.name,condition:condition.kind,mpCost:skill.mp})}else if(skill.kind==='revive'){let ally=s.party[t.i],n=Math.max(1,Math.floor(ally.maxHp*skill.power/100));ally.hp=Math.min(ally.maxHp,n);b.partyConditions[t.i]=null;heal+=ally.hp;notes.push(ally.name+' 蘇生');trace({kind:'revive',actor:a.name,target:ally.name,hpBefore:0,hpAfter:ally.hp,mpCost:skill.mp})}else{let foe=b.group[t.i],base=skill.kind==='physical'?Math.max(1,a.atk+a.equip+skill.power-foe.def):skill.power+a.level*2,n=elementalDamage(base,foe,skill.element);trace({kind:skill.kind,actor:a.name,target:foe.name,skill:skill.name,atk:a.atk,equip:a.equip,def:foe.def,power:skill.power,level:a.level,element:skill.element,rate:elementRate(foe,skill.element),base,amount:n,hpBefore:foe.hp,hpAfter:Math.max(0,foe.hp-n),mpCost:skill.mp});foe.hp=Math.max(0,foe.hp-n);damage+=n;if(n&&foe.condition?.kind==='sleep')delete foe.condition;if(foe.hp>0&&validCondition(skill.condition)&&!foe.immune?.includes(skill.condition.kind)){foe.condition={...skill.condition};notes.push(foe.name+' '+conditionName(skill.condition.kind))}}}}
 else if(cmd==='attack'){let base=Math.max(1,a.atk+a.equip-e.def),critical=chance(a.criticalRate,random);damage=critical?Math.floor(base*1.5):base;if(critical){damage=Math.max(base+1,damage);label='会心の一撃'}trace({kind:'attack',actor:a.name,target:e.name,atk:a.atk,equip:a.equip,def:e.def,base,critical,amount:damage,hpBefore:e.hp,hpAfter:Math.max(0,e.hp-damage)});e.hp=Math.max(0,e.hp-damage);if(damage&&e.condition?.kind==='sleep')delete e.condition}
 else if(cmd==='item'){s.items[0]--;let t=living.reduce((x,y)=>x.hp/x.maxHp<y.hp/y.maxHp?x:y);heal=Math.min(t.maxHp-t.hp,r.items[0]?.heal||20);t.hp+=heal;label='薬草'}
 else if(cmd==='guard'){b.guards.push(ai);label='防御'}
 if(b.group.every(e=>e.hp<=0)){winBattle(s,r,b,random);return}
 if(b.group[b.target]?.hp<=0)b.target=b.group.findIndex(e=>e.hp>0);
 s.log=a.name+' '+label+' '+(damage?damage+' ダメージ':heal?'HP '+heal+' 回復':'');s.turn++;let after=s.party.filter(a=>a.hp>0);b.cursor=after.indexOf(a)+1;
 if(b.cursor>=after.length){
  b.cursor=0;
  for(let [i,f] of b.group.filter(e=>e.hp>0).entries()){
   let targets=s.party.filter(a=>a.hp>0);if(!targets.length)break;
   let holder=[f.condition];if(skipCondition(holder,0,notes,f.name)){f.condition=holder[0];continue}
   enemyAction(s,b,f,i,notes,trace);
  }
  for(let [i,t] of s.party.entries())if(t.hp>0)poisonTick(t,b.partyConditions,i,notes);
  for(let f of b.group)if(f.hp>0){let h=[f.condition];poisonTick(f,h,0,notes);f.condition=h[0]}
  b.guards=[];b.round=(b.round||1)+1;s.log+=' / 敵の反撃';
  if(s.party.every(a=>a.hp===0)){s.battle=null;s.log='全滅した';return}
  if(b.group.every(e=>e.hp===0)){winBattle(s,r,b,random);return}
  if(b.group[b.target]?.hp<=0)b.target=b.group.findIndex(e=>e.hp>0)
 }
 if(notes.length)s.log+=' / '+notes.join('・');
}
function chance(rate,random){return Number.isInteger(rate)&&rate>0&&rate<=100&&(rate===100||random()*100<rate)}
function winBattle(s,r,b,random){let xp=b.group.reduce((n,e)=>n+e.xp,0),gold=b.group.reduce((n,e)=>n+e.gold,0);s.gold+=gold;for(let a of s.party){gainExperience(a,r,xp);a.hp=Math.min(a.maxHp,a.hp+8);a.mp=Math.min(a.maxMp,a.mp+3)}advanceQuests(s,r,b.group.map(e=>e.id));for(let e of b.group)recordMonster(s,e.id,'defeated');let drops=[];for(let e of b.group){let id=e.dropItem,n=e.dropCount??1;if(Number.isInteger(id)&&id>=0&&r.items[id]&&Number.isInteger(n)&&n>=1&&n<=99&&chance(e.dropRate,random)){let before=s.items[id]||0;if(Number.isSafeInteger(before)&&before>=0&&Number.isSafeInteger(before+n)){s.items[id]=before+n;drops.push(r.items[id].name+'×'+n)}}}s.battle=null;s.log='勝利！ '+xp+' EXP / '+gold+' G'+(drops.length?' / 入手 '+drops.join('・'):'')}
export const conditions=[['none','なし'],['poison','毒'],['sleep','睡眠'],['paralysis','麻痺']];
export function conditionName(kind){return conditions.find(([k])=>k===kind)?.[1]||''}
export function validCondition(c){return !!c&&['poison','sleep','paralysis'].includes(c.kind)&&Number.isInteger(c.turns)&&c.turns>=1&&c.turns<=5}
function skipCondition(holder,i,notes,name){let c=holder[i];if(!validCondition(c)||c.kind==='poison')return false;notes.push(name+' '+conditionName(c.kind));holder[i]=c.turns===1?null:{...c,turns:c.turns-1};return true}
function poisonTick(t,holder,i,notes){let c=holder[i];if(!validCondition(c)||c.kind!=='poison')return;let n=Math.max(1,Math.floor(t.maxHp/10));t.hp=Math.max(0,t.hp-n);notes.push(t.name+' 毒'+n);holder[i]=c.turns===1?null:{...c,turns:c.turns-1}}
export function allySkill(skill){return ['heal','cure','revive'].includes(skill?.kind)}
export function skillScope(skill){return skill.scope==='all'?'all':['heal','cure'].includes(skill.kind)&&skill.scope==='self'?'self':'single'}
export function skillTargets(s,skill){let scope=skillScope(skill),a=currentActor(s);return (allySkill(skill)?s.party:s.battle?.group||[]).map((t,i)=>({i,name:t.name,hp:t.hp,maxHp:t.maxHp})).filter(t=>(skill.kind==='revive'?t.hp===0:t.hp>0)&&(skill.kind!=='cure'||validCondition(s.battle?.partyConditions?.[t.i]))&&(scope!=='self'||s.party[t.i]===a))}
export function demo(){let r=defaults();r.eventRules=[{x:15,y:8,text:'時計が止まった。森の魔物を倒してくれ。',enemy:-1,flag:'intro'},{x:15,y:5,text:'迷い草が道を塞いでいる！',enemy:0,flag:'forest'},{x:15,y:2,text:'時の番人が立ちはだかる！',enemy:1,flag:'boss',requires:'forest'},{x:17,y:10,text:'薬草を使って旅を続けよう。',enemy:-1,flag:''}];return r}

export const elements=[['none','無属性'],['fire','炎'],['ice','氷'],['lightning','雷'],['holy','光']];
export function defaultSkills(){return [{name:'攻撃魔法',kind:'damage',element:'none',mp:3,power:12,level:1}]}
export function sampleSkills(){return [...defaultSkills(),{name:'火炎',kind:'damage',element:'fire',mp:4,power:18,level:1},{name:'氷結',kind:'damage',element:'ice',mp:4,power:18,level:2},{name:'癒しの光',kind:'heal',element:'holy',mp:4,power:22,level:1},{name:'強撃',kind:'physical',element:'none',mp:0,power:5,level:2},{name:'炎の嵐',kind:'damage',element:'fire',mp:6,power:13,level:2,scope:'all'},{name:'毒の刃',kind:'physical',element:'none',mp:2,power:3,level:1,condition:{kind:'poison',turns:3}}]}
export function currentActor(s){let living=s.party.filter(a=>a.hp>0);return living.length?living[(s.battle?.cursor??s.turn)%living.length]:null}
export function learnedSkills(r,a){if(!a)return [];let available=Array.isArray(a.skillIds)?new Set(a.skillIds):null;return (r.skills||defaultSkills()).map((skill,i)=>({skill,i})).filter(({skill,i})=>skill&&typeof skill.name==='string'&&['damage','heal','physical','cure','revive'].includes(skill.kind)&&elements.some(([k])=>k===skill.element)&&Number.isInteger(skill.mp)&&skill.mp>=0&&skill.mp<=999&&Number.isInteger(skill.power)&&skill.power>=1&&skill.power<=(skill.kind==='revive'?100:9999)&&Number.isInteger(skill.level)&&skill.level>=1&&skill.level<=99&&a.level>=skill.level&&(!available||available.has(i)))}
function elementRate(enemy,element){let v=element==='none'?100:enemy.resist?.[element];return Number.isFinite(v)?Math.max(0,Math.min(200,v)):100}
export function elementalDamage(power,enemy,element){return Math.max(0,Math.floor(power*elementRate(enemy,element)/100))}

export const enemyMoves=[['attack','通常攻撃'],['strong','強攻撃'],['all','全体攻撃'],['heal','自己回復']];
export function chooseEnemyMove(f,round){let p=Array.isArray(f.pattern)?f.pattern.filter(v=>enemyMoves.some(([k])=>k===v)):[];let move=f.phase&&f.hp*100<=f.maxHp*f.phase.threshold&&enemyMoves.some(([k])=>k===f.phase.move)?f.phase.move:p.length?p[(Math.max(1,round)-1)%p.length]:'attack';return move==='heal'&&f.hp>=f.maxHp?'attack':move}
function enemyAction(s,b,f,index,notes,trace){let targets=s.party.filter(a=>a.hp>0);if(!targets.length)return;let move=chooseEnemyMove(f,b.round||1);if(move==='heal'){let n=Math.min(f.maxHp-f.hp,Math.max(1,Math.floor(f.maxHp/8)));f.hp+=n;notes.push(f.name+' 回復'+n);return}if(move!=='attack')notes.push(f.name+' '+enemyMoves.find(([k])=>k===move)[1]);for(let t of move==='all'?targets:[targets[index%targets.length]]){let j=s.party.indexOf(t),power=Math.max(1,Math.floor(f.atk*(move==='strong'?1.5:move==='all'?.7:1))),guard=b.guards.includes(j)?Math.ceil(power/2):0,n=Math.max(1,power-t.def-(t.equipDef||0)-guard);trace({kind:'enemy',actor:f.name,target:t.name,move,atk:f.atk,power,def:t.def,equipDef:t.equipDef||0,guard,amount:n,hpBefore:t.hp,hpAfter:Math.max(0,t.hp-n)});t.hp=Math.max(0,t.hp-n);if(b.partyConditions[j]?.kind==='sleep')b.partyConditions[j]=null;if(t.hp>0&&validCondition(f.inflict)&&!t.immune?.includes(f.inflict.kind)){b.partyConditions[j]={...f.inflict};notes.push(t.name+' '+conditionName(f.inflict.kind))}}}
export function defaultGrowth(){return {hp:5,mp:0,atk:2,def:0,xp:20}}
export function sampleJobs(){return [{name:'勇者',growth:{hp:6,mp:2,atk:2,def:1,xp:20}},{name:'魔法使い',growth:{hp:3,mp:4,atk:1,def:0,xp:20}},{name:'戦士',growth:{hp:8,mp:0,atk:3,def:2,xp:22}}]}
export function growthAt(r,a,level){let base=defaultGrowth(),job=r.jobs?.[a.jobId],custom=a.growth||job?.growth||{},curve=a.growthCurve||job?.growthCurve,row=Array.isArray(curve)?curve.find(v=>v.level===level):null;for(let k of Object.keys(base)){let v=row?.[k]??custom[k]??base[k];base[k]=Number.isInteger(v)?Math.max(k==='xp'?1:0,Math.min(9999,v)):base[k]}return base}
export function gainExperience(a,r,xp){a.xp+=Math.max(0,Math.floor(xp)||0);while(a.level<99){let g=growthAt(r,a,a.level+1),need=a.level*g.xp;if(a.xp<need)break;a.xp-=need;a.level++;a.maxHp+=g.hp;a.hp=Math.min(a.maxHp,a.hp+g.hp);a.maxMp+=g.mp;a.mp=Math.min(a.maxMp,a.mp+g.mp);a.atk+=g.atk;a.def+=g.def;growExtraStats(a,r)}if(a.level===99)a.xp=0;return a}
export function installSampleJobs(r){r.jobs=sampleJobs();for(let [i,a] of r.actors.entries())a.jobId=i===0?0:i===2?2:1;return r}

export const gearSlots=[['weapon','武器'],['armor','防具'],['accessory','装飾品']];
export function gearSlot(item){return gearSlots.some(([k])=>k===item?.slot)?item.slot:item?.atk>0?'weapon':null}
export function equippedIds(a){return a.gear?Object.values(a.gear).filter(i=>Number.isInteger(i)&&i>=0):Number.isInteger(a.equipItem)&&a.equipItem>=0?[a.equipItem]:[]}
export function gearAt(a,slot){return a.gear?.[slot]??(slot==='weapon'&&!a.gear?a.equipItem??-1:-1)}
export function availableItem(s,id,except=null){return Math.max(0,(s.items[id]||0)-rosterMembers(s).filter(a=>a!==except).reduce((n,a)=>n+equippedIds(a).filter(i=>i===id).length,0))}
export function equipGear(s,r,index,slot,id){let a=s.party[index];if(!a||!gearSlots.some(([k])=>k===slot)||!Number.isInteger(id)||id< -1)return false;if(id>=0&&(gearSlot(r.items[id])!==slot||availableItem(s,id,a)<1))return false;let gear={...(a.gear||{weapon:gearAt(a,'weapon')})};gear[slot]=id;let ids=Object.values(gear).filter(i=>i>=0);a.gear=gear;a.equipItem=gear.weapon??-1;a.equip=ids.reduce((n,i)=>n+(r.items[i]?.atk||0),0);a.equipDef=ids.reduce((n,i)=>n+(r.items[i]?.def||0),0);return true}
// Recommend gear for one actor without moving another actor's equipment or changing inventory.
export function recommendedGear(s,r,index){
 let a=s.party[index];if(!a)return null;
 let gear={},atk=0,def=0;
 for(let [slot] of gearSlots){
  let current=gearAt(a,slot),best=-1,score=0;
  for(let [id,item] of r.items.entries()){
   if(gearSlot(item)!==slot||availableItem(s,id,a)<1)continue;
   let value=(item.atk||0)+(item.def||0);if(!Number.isFinite(value))continue;
   if(value>score||(value===score&&id===current)){score=value;best=id}
  }
  gear[slot]=best;if(best>=0){atk+=r.items[best].atk||0;def+=r.items[best].def||0}
 }
 return {gear,atk,def};
}
export function equipRecommendedGear(s,r,index){
 let plan=recommendedGear(s,r,index);if(!plan)return false;
 let a=s.party[index];a.gear=plan.gear;a.equipItem=plan.gear.weapon;a.equip=plan.atk;a.equipDef=plan.def;return true;
}
export function shopPrice(item,selling=false){let price=item?.price;if(!Number.isSafeInteger(price)||price<0)return null;let n=selling?(item.sellPrice??Math.floor(price/2)):price;return Number.isSafeInteger(n)&&n>=0&&(!selling||n<=price)?n:null}
export function shopStock(r,source){return Array.isArray(source?.shopItems)?[...new Set(source.shopItems)].filter(i=>Number.isInteger(i)&&r.items[i]):r.items.map((_,i)=>i)}
export function restInn(s,price){if(!Number.isSafeInteger(price)||price<0||s.gold<price)return false;s.gold-=price;for(let a of s.party){a.hp=a.maxHp;a.mp=a.maxMp}return true}
export function questStages(q){return Array.isArray(q.stages)&&q.stages.length?q.stages:[{enemy:q.enemy,count:1}]}
export function advanceQuests(s,r,defeated){s.questProgress??={};for(let [i,q] of r.quests.entries()){if(s.quests[i]||q.requires&&!s.flags[q.requires])continue;let stages=questStages(q),p=s.questProgress[i]||{stage:0,count:0};for(let id of defeated){let t=stages[p.stage];if(!t||id!==t.enemy)continue;p.count++;if(p.count>=t.count){p.stage++;p.count=0}}s.questProgress[i]=p;if(p.stage>=stages.length){s.quests[i]=true;s.gold+=Math.max(0,Math.floor(q.reward)||0)}}}
export function installSampleFacilities(r){let armor=r.items.length;r.items.push({name:'旅人の服',slot:'armor',def:2,price:12},{name:'守りの指輪',slot:'accessory',def:1,atk:1,price:18});r.quests.push({name:'旅の腕試し',description:'序盤の敵を順番に倒そう',enemy:0,reward:20,stages:[{enemy:0,count:1},{enemy:r.enemies.length>2?2:1,count:1}]});return armor}

export function validFormation(r,ids){return Array.isArray(ids)&&ids.length>=1&&ids.length<=4&&ids.every(i=>Number.isInteger(i)&&i>=0&&r.enemies[i]&&Number.isSafeInteger(r.enemies[i].hp)&&r.enemies[i].hp>0)}
export function formationFields(r,ids){if(!validFormation(r,ids))throw Error('敵編成が不正');return {enemy:ids[0],extraEnemies:ids.slice(1).join(',')}}
export function sampleFormations(r){let result=[],seen=new Set();for(let e of r.eventRules||[]){for(let c of [e,...(Array.isArray(e.commands)?e.commands.filter(c=>c.type==='battle'):[])]){if(!(c.enemy>=0))continue;let ids=[c.enemy,...String(c.extraEnemies||'').split(',').filter(s=>s.trim()).map(Number)],key=ids.join(',');if(validFormation(r,ids)&&!seen.has(key)){seen.add(key);result.push({name:ids.map(i=>r.enemies[i].name).join('・'),members:ids})}}}if(!result.length&&validFormation(r,[0]))result.push({name:r.enemies[0].name,members:[0]});return result.slice(0,64)}
export function simulationAction(s,r,policy){let a=currentActor(s),b=s.battle,foes=b.group.filter(e=>e.hp>0);if(!a||!foes.length||policy==='attack')return 'attack';let skills=learnedSkills(r,a).filter(({skill})=>skill.mp<=a.mp),hurt=s.party.map((t,i)=>({t,i})).filter(({t})=>t.hp>0).sort((a,b)=>a.t.hp/a.t.maxHp-b.t.hp/b.t.maxHp)[0];if(hurt&&hurt.t.hp/hurt.t.maxHp<.45){let heal=skills.find(({skill})=>skill.kind==='heal'&&(skillScope(skill)!=='self'||hurt.t===a));if(heal)return 'skill:'+heal.i+(skillScope(heal.skill)==='single'?':'+hurt.i:'');if(s.items[0]>0)return 'item'}let support=skills.find(({skill})=>skill.kind==='revive'&&skillTargets(s,skill).length)||skills.find(({skill})=>skill.kind==='cure'&&skillTargets(s,skill).length);if(support)return 'skill:'+support.i+(skillScope(support.skill)==='single'?':'+skillTargets(s,support.skill)[0].i:'');let target=b.group[b.target],best={cmd:'attack',score:Math.min(target.hp,Math.max(1,a.atk+a.equip-target.def))};for(let {skill,i} of skills.filter(e=>!allySkill(e.skill))){let targets=skillScope(skill)==='all'?foes:[target],score=targets.reduce((n,f)=>n+Math.min(f.hp,elementalDamage(skill.kind==='physical'?Math.max(1,a.atk+a.equip+skill.power-f.def):skill.power+a.level*2,f,skill.element)),0);if(score>best.score)best={cmd:'skill:'+i,score}}return best.cmd}
export function simulateBattle(r,ids,{level=1,policy='attack',maxActions=200}={}){if(!validFormation(r,ids)||!Number.isInteger(level)||level<1||level>99||!['attack','skills'].includes(policy))throw Error('試算条件が不正');let data=JSON.parse(JSON.stringify(r)),s=state(data);if(!s.party.length||s.party.some(a=>!Number.isFinite(a.hp)||a.hp<1||!Number.isFinite(a.atk)||!Number.isFinite(a.def)||!Number.isFinite(a.mp)))throw Error('仲間の能力値が不正');for(let a of s.party){while(a.level<level){gainExperience(a,data,a.level*growthAt(data,a,a.level+1).xp-a.xp)}a.hp=a.maxHp;a.mp=a.maxMp}startBattle(s,data,ids[0],ids.slice(1));let actions=0,lastRound=1,limit=Number.isInteger(maxActions)?Math.max(1,Math.min(200,maxActions)):200;let seed=123456789,random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};while(s.battle&&actions<limit){lastRound=s.battle.round;command(s,data,simulationAction(s,data,policy),()=>{},random);actions++}return {result:s.battle?'limit':s.log.startsWith('勝利')?'win':'lose',actions,rounds:lastRound,remainingHp:s.party.reduce((n,a)=>n+a.hp,0),maxHp:s.party.reduce((n,a)=>n+a.maxHp,0),survivors:s.party.filter(a=>a.hp>0).length,remainingMp:s.party.reduce((n,a)=>n+a.mp,0)}}

function recordMonster(s,id,field){
 if(!Number.isInteger(id)||id<0)return;
 if(!s.bestiary||typeof s.bestiary!=='object'||Array.isArray(s.bestiary))s.bestiary={};
 let old=s.bestiary[id]||{},seen=Number.isSafeInteger(old.seen)&&old.seen>=0?old.seen:0,defeated=Number.isSafeInteger(old.defeated)&&old.defeated>=0?old.defeated:0;
 if(field==='seen')seen=Math.min(999999,seen+1);else defeated=Math.min(999999,defeated+1);
 s.bestiary[id]={seen:Math.max(seen,defeated),defeated};
}
export function bestiaryRows(s,r){return r.enemies.map((e,i)=>{let a=s?.bestiary?.[i],seen=Number.isSafeInteger(a?.seen)&&a.seen>0?Math.min(999999,a.seen):0,defeated=seen&&Number.isSafeInteger(a?.defeated)&&a.defeated>0?Math.min(seen,a.defeated):0;return {i,name:seen?e.name:'？？？',seen,defeated,...(seen?{hp:e.hp,atk:e.atk,def:e.def}: {})}})}
export function validObjective(o){return !!o&&typeof o.text==='string'&&o.text.trim().length>0&&Array.from(o.text).length<=80&&typeof o.complete==='string'&&o.complete.trim().length>0&&o.complete.length<=64&&!/[\u0000-\u001f\u007f]/.test(o.complete)&&typeof(o.requires??'')==='string'&&(o.requires??'').length<=64&&!/[\u0000-\u001f\u007f]/.test(o.requires||'')&&o.complete!==o.requires}
export function objectiveRows(s,r){return (Array.isArray(r.objectives)?r.objectives:[]).slice(0,64).filter(validObjective).filter(o=>s?.flags?.[o.complete]===true||!o.requires||s?.flags?.[o.requires]===true).map(o=>({text:o.text,done:s?.flags?.[o.complete]===true}))}
export function currentObjective(s,r){return objectiveRows(s,r).find(o=>!o.done)?.text||''}
