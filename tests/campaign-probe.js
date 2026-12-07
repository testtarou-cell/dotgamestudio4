
// Test-only, read-only observation and input planning. No flag, position, HP,
// game settings or production function are mutated. Actual input is Playwright.
window.__campaignProbe=()=>{
 const busy=!!(playerStep||combatAnimation||performance.now()-mapFadeStart<(p.world.fadeMs||0));
 const phase=endingOpen?'ending':titleOpen?'title':sceneOpen?'scene':shopOpen?'shop':run?.battle?'battle':eventSequence?'sequence':dialog?'dialog':menu?'menu':'walk';
 return {phase,busy,waiting:eventSequence?.waiting||'',map:mapId,x:px,y:py,foot:freePosition?{...freePosition}:null,flags:{...run?.flags},party:run?.party.map(a=>({name:a.name,hp:a.hp,mp:a.mp,level:a.level})),gold:run?.gold,log:run?.log,objective:RPG.currentObjective(run,p.rpg),npcs:mobs().map(a=>({name:a.name,x:a.x,y:a.y,ox:a.ox,oy:a.oy,traffic:a.traffic,moveType:a.moveType,radius:a.radius})),debug:debugEntries.slice(-12)};
};
window.__campaignBattleKey=()=>{
 let b=run.battle,actor=RPG.currentActor(run);if(!b||!actor)return null;
 let cmd=RPG.simulationAction(run,p.rpg,'skills'),match=cmd.match(/^skill:(\d+)(?::(\d+))?$/),wanted=match?1:({attack:0,item:2,guard:3})[cmd];
 if(wanted===undefined)throw Error('unsupported policy '+cmd);
 if(b.skillMenu){
  if(!match)return 'x';
  let entries=RPG.learnedSkills(p.rpg,actor),i=entries.findIndex(e=>e.i===Number(match[1])),menu=b.skillMenu;
  if(menu.target!==undefined){
   if(menu.index!==i)return 'x';
   let targets=RPG.skillTargets(run,entries[i].skill),j=match[2]===undefined?targets.findIndex(t=>t.i===b.target):targets.findIndex(t=>t.i===Number(match[2]));
   return j<0||j===menu.target?'z':'ArrowDown';
  }
  return i===menu.index?'z':'ArrowDown';
 }
 return combatIndex===wanted?'z':'ArrowDown';
};
window.__campaignPlan=(flag,allowYield=false)=>{
 let e=p.rpg.eventRules.find(a=>a.flag===flag),m=currentMap(),dest=e.map||'main';
 const dirs=[['ArrowDown',0,1,0],['ArrowLeft',-1,0,1],['ArrowRight',1,0,2],['ArrowUp',0,-1,3]];
 let target=e,portal=false;
 if(m.id!==dest){
  const q=[{id:m.id,first:null}],seen=new Set([m.id]);let first=null;
  for(let a of q){if(a.id===dest){first=a.first;break}for(let v of p.world.maps.find(x=>x.id===a.id).portals||[])if((!v.requires||run.flags[v.requires])&&!seen.has(v.to)){seen.add(v.to);q.push({id:v.to,first:a.first||v})}}
  if(!first)throw Error('unreachable map '+dest);target=first;portal=true;
 }
 if(m.travelMode==='atlas'){
  let current=atlasSelected(m);if(current===target)return ['z'];
  let q=[{v:current,path:[]}],seen=new Set([current]);
  for(let {v,path} of q){for(let [key,dx,dy] of dirs){let next=m.portals.filter(b=>(b.x-v.x)*dx+(b.y-v.y)*dy>0).sort((b,c)=>{let score=a=>Math.hypot(a.x-v.x,a.y-v.y)+2*Math.abs((a.x-v.x)*dy-(a.y-v.y)*dx);return score(b)-score(c)})[0];if(!next){let i=m.portals.indexOf(v);next=m.portals[(i+m.portals.length+(dx<0||dy<0?-1:1))%m.portals.length]}if(next===target)return [...path,key,'z'];if(!seen.has(next)){seen.add(next);q.push({v:next,path:[...path,key]})}}}
  return [];
 }
 const touch=!portal&&target.trigger==='touch',on=(x,y)=>target.x===x&&target.y===y,goal=(x,y,d)=>portal||touch?on(x,y):actionTarget(target,x,y,d,p.world.facingInteraction===true);
 if(!portal&&!touch&&goal(px,py,direction))return ['z'];
 let solid=(x,y)=>[...p.events,...p.rpg.eventRules].some(e=>(e.map||'main')===m.id&&e.solid&&e.trigger!=='touch'&&e.x===x&&e.y===y&&(!e.flag||!run.flags[e.flag]));
 let noPortal=(x,y)=>m.portals.some(a=>a.x===x&&a.y===y)&&!(portal&&on(x,y));
 let blocked=(x,y)=>solid(x,y)||mobs().some(a=>playerBlockedByNPC(a,x,y)&&(!allowYield||a.moveType==='fixed'||a.traffic==='fixed'));
 let free=m.freeMovement===true,from=free?(freePosition||cellAnchor(px,py)):{x:px,y:py},nodes=[{...from,cx:px,cy:py,d:direction,prev:-1,key:''}],seen=new Set([from.x+','+from.y+','+direction]);
 // Already standing on a portal/touch tile requires exiting and entering again.
 for(let i=0;i<nodes.length&&i<180000;i++){
  let n=nodes[i];
  if(i>0&&goal(n.cx,n.cy,n.d)&&(!(portal||touch)||n.entered)){
   let path=[];for(let j=i;nodes[j].prev>=0;j=nodes[j].prev)path.push(nodes[j].key);path.reverse();if(!portal&&!touch)path.push('z');return path;
  }
  for(let [key,dx,dy,d] of dirs){
   let q;
   if(free){let f=freeStep(m,n,dx*4,dy*4,(x,y)=>blocked(x,y)||noPortal(x,y)&&(x!==n.cx||y!==n.cy));if(!f.moved)continue;q={x:f.x,y:f.y,cx:f.cell.x,cy:f.cell.y,entered:f.entered}}
   else{let x=n.x+dx,y=n.y+dy;if(blocked(x,y)||noPortal(x,y)||!movementPath(m,n.x,n.y,x,y))continue;q={x,y,cx:x,cy:y,entered:true}}
   let id=q.x+','+q.y+','+d;if(seen.has(id))continue;seen.add(id);nodes.push({...q,d,prev:i,key});
  }
 }
 return [];
};
window.__campaignGoals=()=>p.rpg.objectives.map(o=>o.complete);

// Read-only menu and persisted progression observation for browser resume checks.
window.__campaignMenu=()=>({menuIndex,menu:p.screens.menu.filter(n=>n.type==='button'&&n.visible).map(n=>n.action),titleIndex,title:titleButtons().map(n=>n.action),shopMode,shopIndex,shopEntries:shopOpen?shopEntries():[]});
window.__campaignProgress=()=>JSON.parse(JSON.stringify({mapId,px,py,foot:currentMap().freeMovement===true?freePosition:null,flags:run.flags,variables:run.variables,party:run.party,gold:run.gold,items:run.items,quests:run.quests,questProgress:run.questProgress,bestiary:run.bestiary}));
