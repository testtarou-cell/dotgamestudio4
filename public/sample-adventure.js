import * as RPG from './rpg.js';
import {expandEventCommands,selectEventPage,createSequence,takeCommand,applyFlagCommand,applyVariableCommand,chooseFlag} from './event-sequence.js';
export const sampleGoals={
 time:[['intro','大時計の異変を調べる'],['forest','森の魔物を倒す'],['ruins','時の遺跡の番兵を倒す'],['past','百年前の村で記憶をたどる'],['future','未来の研究所を解放する'],['boss','時の狭間でクロノスを倒す']],
 hero:[['seal0','村長から旅の話を聞く'],['seal1','生命の聖印を取り戻す'],['seal2','記憶の聖印を取り戻す'],['seal3','祈りの聖印を取り戻す'],['seal4','守護の聖印を取り戻す'],['seal5','潮の聖印を取り戻す'],['seal6','再生の聖印を取り戻す'],['seal7','希望の聖印を取り戻す'],['seal8','魔王との最後の戦いに勝つ']]
};
export function installSampleAdventure(p,kind){
 let r=p.rpg,goals=sampleGoals[kind];if(!goals||!goals.every(([flag])=>r.eventRules.some(e=>e.flag===flag)))throw Error('見本目的の参照不正');
 r.objectives=goals.map(([complete,text],i)=>({complete,text,requires:i?goals[i-1][0]:''}));r.journalEnabled=true;
 return p;
}
// Static story dependency replay. Each step assumes the corresponding event
// succeeds; does not run commands, combat or actual traversal.
export function replaySampleGates(p,kind){
 let r=p.rpg,goals=sampleGoals[kind],s=RPG.state(r),map=p.world.maps[0].id,steps=[];
 function route(from,to){let seen=new Set([from]),q=[[from]];for(let path of q){let id=path.at(-1);if(id===to)return path;for(let v of p.world.maps.find(m=>m.id===id)?.portals||[])if(p.world.maps.some(m=>m.id===v.to)&&!seen.has(v.to)&&(!v.requires||s.flags[v.requires]===true)){seen.add(v.to);q.push([...path,v.to])}}return null}
 for(let [flag,text] of goals||[]){
  let list=r.eventRules.filter(e=>e.flag===flag);if(list.length!==1)throw Error('イベント重複・欠落: '+flag);let e=list[0],destination=e.map||'main',path=route(map,destination);
  if(!path||e.requires&&!s.flags[e.requires]||RPG.currentObjective(s,r)!==text)throw Error('未解放の経路・前提・目的: '+flag);
  let page=selectEventPage(e,s.flags,s.variables),commands=page||e.commandMode==='sequence'?expandEventCommands(page?.commands||e.commands,r):null;
  let fights=commands?commands.filter(c=>c.type==='battle'):(e.enemy>=0?[e]:[]);
  for(let c of fights)if(!r.enemies[c.enemy])throw Error('敵参照なし: '+flag);
  s.flags[flag]=true;if(Number.isInteger(e.recruit))RPG.recruit(s,r,e.recruit);
  map=destination;steps.push({flag,map,path,battles:fights.length,party:s.party.length,ending:e.effect==='ending'});
 }
 if(!steps.at(-1)?.ending||RPG.currentObjective(s,r))throw Error('エンディング・目的完了未到達');
 return {steps,party:s.party.length,ending:true};
}

/* Continuous domain-level campaign test: no per-battle resets or fabricated
 * wins. Runs the production combat, branch, flag, recruitment and growth logic.
 * The static portal graph is separately checked; this is NOT a browser walk. */
export function replaySampleCampaign(p,kind,{seed=123456789,maxActions=200}={}){
 const gates=replaySampleGates(p,kind),r=p.rpg,run=RPG.state(r),steps=[];
 let rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const fight=c=>{
  const extra=String(c.extraEnemies||'').split(',').filter(v=>v.trim()).map(Number),ids=[c.enemy,...extra];
  if(!RPG.validFormation(r,ids)||!RPG.startBattle(run,r,c.enemy,extra))throw Error('戦闘編成不正');
  let before=run.gold,actions=0;
  while(run.battle&&actions<maxActions){RPG.command(run,r,RPG.simulationAction(run,r,'skills'),()=>{},rng);actions++}
  if(run.battle||!run.log.startsWith('勝利'))throw Error('連続戦闘失敗: '+ids.map(i=>r.enemies[i].name).join('・')+' / '+run.log+' / '+actions+'手');
  return {ids,actions,goldGain:run.gold-before};
 };
 for(let gate of gates.steps){
  let e=r.eventRules.find(a=>a.flag===gate.flag),battles=[],oldParty=run.party.length;
  if(e.requires&&!run.flags[e.requires])throw Error('実行前提不成立: '+e.flag);
  let page=selectEventPage(e,run.flags,run.variables);
  if(page||e.commandMode==='sequence'){
   let seq=createSequence(e,expandEventCommands(page?.commands||e.commands,r));
   for(let i=0;i<65;i++){
    let c=takeCommand(seq);if(!c)break;
    if(applyFlagCommand(seq,c,run.flags)||applyVariableCommand(seq,c,run.variables))continue;
    if(c.type==='choice'){seq.choice=c;seq.waiting='choice';if(!chooseFlag(seq,run.flags,0))throw Error('選択肢の実行失敗');seq.waiting='';continue}
    if(c.type==='battle')battles.push(fight(c));
    else if(c.type==='heal')for(let a of run.party){a.hp=a.maxHp;a.mp=a.maxMp}
    else if(['dialogue','scene','wait','flash','sound','camera','cameraReset','bgm'].includes(c.type))continue;
    else throw Error('連続検査未対応命令: '+c.type);
   }
  }else if(e.enemy>=0)battles.push(fight(e));
  else if(e.effect==='heal')for(let a of run.party){a.hp=a.maxHp;a.mp=a.maxMp}
  if(e.flag&&!run.flags[e.flag]){
   run.flags[e.flag]=true;
   if(Number.isFinite(e.rewardGold)&&e.rewardGold>0)run.gold+=Math.floor(e.rewardGold);
   if(Number.isInteger(e.rewardItem)&&r.items[e.rewardItem])run.items[e.rewardItem]=(run.items[e.rewardItem]||0)+Math.max(1,Math.floor(e.rewardCount||1));
   if(Number.isInteger(e.recruit))RPG.recruit(run,r,e.recruit);
  }
  if(RPG.currentObjective(run,r)===sampleGoals[kind].find(a=>a[0]===gate.flag)?.[1])throw Error('目的未更新: '+gate.flag);
  steps.push({flag:gate.flag,battles,gold:run.gold,party:run.party.map(a=>({name:a.name,level:a.level,hp:a.hp,mp:a.mp})),recruited:run.party.length-oldParty});
 }
 if(RPG.currentObjective(run,r)||steps.at(-1)?.flag!==sampleGoals[kind].at(-1)[0])throw Error('全目的未完了');
 const saved=JSON.parse(JSON.stringify(run));
 if(saved.battle||!saved.flags[steps.at(-1).flag]||RPG.currentObjective(saved,r))throw Error('進行のJSON往復不一致');
 return {steps,party:run.party.length,gold:run.gold,bestiary:RPG.bestiaryRows(saved,r),ending:true};
}

/* Authored additions to the two NEW sample builds, not imported/user projects.
 * Append item/skill IDs so existing references keep their meanings. */
export function installSampleQuality(p,kind){
 let r=p.rpg;if(r.sampleQuality===1)return p;
 if(!['time','hero'].includes(kind)||!r.actors[0]||!r.items[0])throw Error('見本の初期設定不正');
 let hero=kind==='hero',starter=r.items.length;
 r.items.push(hero?{name:'父の剣',slot:'weapon',atk:2,price:0,sellPrice:0}:{name:'旅の時計',slot:'accessory',def:1,price:0,sellPrice:0});
 r.startItems={...(r.startItems??{0:3}),[starter]:1};
 r.actors[0].startGear={...r.actors[0].startGear,[hero?'weapon':'accessory']:starter};
 r.actors[0].criticalRate=5;
 r.skills.push({name:'浄化',kind:'cure',element:'holy',mp:3,power:1,level:2},{name:'命の灯火',kind:'revive',element:'holy',mp:8,power:35,level:3});
 for(let [i,e] of r.enemies.entries()){
  e.dropItem=0;e.dropRate=i===0?100:40;e.dropCount=1;
 }
 let boss=r.enemies[hero?7:1];boss.hp=Math.max(boss.hp,hero?180:145);boss.pattern=['attack','strong','all'];boss.phase={threshold:35,move:'all'};
 if(hero){r.enemies[2].resist={ice:150,fire:75};r.enemies[3].resist={fire:150,ice:50};r.enemies[6].pattern=['attack','heal','all'];}
 else{r.enemies[2].pattern=['attack','strong'];r.enemies[3].resist={lightning:150};r.enemies[3].pattern=['attack','all','strong']}
 const hints=hero?{
  seal0:'父の剣を装備している。危険を感じたら、村の宿屋や道具屋を訪ねよう。',
  seal2:'砂の魔神には氷、水晶の先にある氷の騎士には炎が効く。魔法の使い分けが鍵だ。',
  seal7:'天空の番人は傷を癒やす。皆で力を合わせ、一気に攻めよう。',
  seal8:'闇の力が弱まると魔王は全員を攻撃する。仲間のHPに気を配ろう。'
 }:{
  intro:'旅の時計を身につけた。SELECTの冒険記録で次の目的を確かめよう。',
  forest:'キノコは炎に弱い。毒を受けたら回復や浄化で立て直そう。',
  ruins:'番兵は重い一撃を繰り出す。防御も忘れないで。',
  boss:'クロノスの力が弱まると全員が狙われる。最後まで、誰かを置き去りにしない。'
 };
 for(let [flag,line] of Object.entries(hints)){let e=r.eventRules.find(v=>v.flag===flag);if(!e)continue;e.text+='\n'+line;if(e.commandMode==='sequence'){let c=(e.commands||[]).find(c=>c.type==='dialogue');if(c)c.text+='\n'+line}}
 if(RPG.initialLoadoutIssues(r).length)throw Error('見本装備の整合性不正');
 r.sampleQuality=1;return p;
}
