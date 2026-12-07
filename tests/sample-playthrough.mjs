import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8'),hook=await readFile(new URL('./campaign-probe.js',import.meta.url),'utf8');
assert.ok(html.includes('</script></html>'));
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 for(let sample of ['demo','heroClassic']){
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.addInitScript(()=>{let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}});
  await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle',timeout:60000});
  await page.locator('#'+sample).click();await page.waitForFunction(()=>/読み込みました|読み込み失敗/.test(document.querySelector('#status').textContent),null,{timeout:60000});
  assert.match(await page.locator('#status').textContent(),/読み込みました/);
  let goals=await page.evaluate(()=>window.__campaignGoals());assert.equal(goals.length,sample==='demo'?6:9);
  await page.locator('#play').click();await page.keyboard.press('z');
  const read=()=>page.evaluate(()=>window.__campaignProbe());
  const press=async k=>{await page.keyboard.press(k);await page.waitForFunction(()=>!window.__campaignProbe().busy,null,{timeout:12000})};
  const menuRead=()=>page.evaluate(()=>window.__campaignMenu());
  const progress=()=>page.evaluate(()=>window.__campaignProgress());
  const select=async (kind,action)=>{
   const m=await menuRead(),i=m[kind].indexOf(action);assert.ok(i>=0,kind+' missing '+action);
   for(let n=0;n<(i-m[kind+'Index']+m[kind].length)%m[kind].length;n++)await press('ArrowDown');
   await press('z');
  };
  async function saveAndResume(){
   const before=await progress();
   await press('Enter');assert.equal((await read()).phase,'menu');
   await select('menu','save');
   assert.match(await page.locator('#status').textContent(),/ゲーム進行を保存しました/);
   await page.locator('#play').click();await page.locator('#play').click();
   assert.equal((await read()).phase,'title');
   await select('title','load');
   assert.equal((await read()).phase,'walk');assert.match(await page.locator('#status').textContent(),/ゲームを再開しました/);
   assert.deepEqual(await progress(),before,'resumed position, flags, party, inventory and progress must match');
   console.log('Actual browser save/resume',sample,before.mapId,before.px,before.py,before.gold);
  }
  let last='',stalled=0,actions=0,resumed=false;
  for(let count=0;count<5000;count++){
   let q=await read();
   if(q.phase==='ending'){assert.ok(goals.every(f=>q.flags[f]),JSON.stringify(q));assert.equal(q.party.length,sample==='demo'?3:4);console.log('Actual browser ending',sample,JSON.stringify(q));break}
   if(q.phase==='title')throw Error('unexpected title '+JSON.stringify(q));
   if(q.party.every(a=>a.hp===0)||q.log?.includes('全滅'))throw Error('campaign defeat '+JSON.stringify(q));
   let next=goals.find(f=>!q.flags[f]);if(next!==last){last=next;console.log('Campaign milestone',sample,next,JSON.stringify(q.party),q.map,q.x,q.y)}
   if(q.busy){await page.waitForTimeout(80);continue}
   if(!resumed&&q.phase==='walk'&&q.flags[goals[1]]){await saveAndResume();resumed=true;continue}
   if(q.phase==='battle'){let k=await page.evaluate(()=>window.__campaignBattleKey());assert.ok(k);await press(k);actions++;continue}
   if(q.phase==='dialog'||q.phase==='scene'||q.phase==='sequence'&&['dialogue','choice','battleResult'].includes(q.waiting)){await press('z');continue}
   if(q.phase==='shop'||q.phase==='menu'){await press('x');continue}
   if(q.phase==='sequence'){await page.waitForTimeout(100);continue}
   assert.ok(next,'all flags without ending');let path=await page.evaluate(flag=>window.__campaignPlan(flag),next);if(!path.length)path=await page.evaluate(flag=>window.__campaignPlan(flag,true),next);
   if(!path.length){if(++stalled>20)throw Error('No path '+JSON.stringify(q));await page.waitForTimeout(300);continue}
   let before=[q.map,q.x,q.y,q.foot?.x,q.foot?.y,q.phase].join(',');
   for(let k of path.slice(0,6)){await press(k);let v=await read();if(v.phase!=='walk'||v.map!==q.map)break}
   let after=await read();if([after.map,after.x,after.y,after.foot?.x,after.foot?.y,after.phase].join(',')===before){if(++stalled>20)throw Error('stalled '+JSON.stringify(after))}else stalled=0;
  }
  let end=await read();assert.equal(end.phase,'ending',JSON.stringify(end));assert.ok(actions>0);assert.ok(resumed,'mid-campaign save/load required');assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
