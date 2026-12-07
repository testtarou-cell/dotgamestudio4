import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
let hook=await readFile(new URL('./campaign-probe.js',import.meta.url),'utf8');
const marker='let e=p.rpg.eventRules.find(a=>a.flag===flag),m=currentMap()';
assert.ok(hook.includes(marker));hook=hook.replace(marker,'let e=typeof flag==="object"?flag:p.rpg.eventRules.find(a=>a.flag===flag),m=currentMap()');
hook+=`
window.__facility=()=>JSON.parse(JSON.stringify({
 menu:p.screens.menu.filter(n=>n.type==='button'&&n.visible).map(n=>n.action),menuIndex,
 shopMode,shopIndex,entries:shopOpen?shopEntries():[],gold:run.gold,items:run.items,
 party:run.party.map(a=>({hp:a.hp,mp:a.mp,maxHp:a.maxHp,maxMp:a.maxMp,gear:a.gear,equipDef:a.equipDef})),
 fieldPage,fieldIndex,fieldEntries:fieldPage?fieldEntries():[]
}));
window.__facilityTarget=speaker=>p.rpg.eventRules.find(e=>e.speaker===speaker);
`;
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 for(const sample of ['demo','heroClassic']){
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.addInitScript(()=>{let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}});
  await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle',timeout:60000});
  await page.waitForFunction(()=>typeof window.__facility==='function',null,{timeout:10000});await page.locator('#'+sample).click();await page.waitForFunction(()=>/読み込みました|読み込み失敗/.test(document.querySelector('#status').textContent),null,{timeout:60000});
  assert.match(await page.locator('#status').textContent(),/読み込みました/);
  await page.locator('#play').click();await page.keyboard.press('z');
  const read=()=>page.evaluate(()=>window.__campaignProbe()),ui=()=>page.evaluate(()=>window.__facility());
  const press=async k=>{await page.keyboard.press(k);await page.waitForFunction(()=>!window.__campaignProbe().busy,null,{timeout:12000})};
  async function choose(index,current,len){
   assert.ok(index>=0&&index<len);for(let i=0;i<(index-current+len)%len;i++)await press('ArrowDown');await press('z');
  }
  async function menu(action){await press('Enter');assert.equal((await read()).phase,'menu');const v=await ui();await choose(v.menu.indexOf(action),v.menuIndex,v.menu.length)}
  async function reachShop(speaker){
   const target=await page.evaluate(s=>window.__facilityTarget(s),speaker);assert.ok(target,speaker+' missing');
   for(let i=0;i<600;i++){
    const q=await read();if(q.phase==='shop')return;
    if(q.busy){await page.waitForTimeout(80);continue}
    if(q.phase==='dialog'||q.phase==='scene'||q.phase==='sequence'&&['dialogue','choice','battleResult'].includes(q.waiting)){await press('z');continue}
    if(q.phase==='sequence'){await page.waitForTimeout(100);continue}
    assert.equal(q.phase,'walk',JSON.stringify(q));
    let path=await page.evaluate(e=>window.__campaignPlan(e),target);
    if(!path.length)path=await page.evaluate(e=>window.__campaignPlan(e,true),target);
    if(!path.length){await page.waitForTimeout(300);continue}
    for(let k of path.slice(0,6)){await press(k);let v=await read();if(v.phase!=='walk'||v.map!==q.map)break}
   }
   throw Error('facility unreachable '+speaker+' '+JSON.stringify(await read()));
  }
  if(sample==='demo')await menu('shop');else await reachShop('道具屋の主人');
  assert.equal((await read()).phase,'shop');
  let u=await ui();assert.equal(u.shopMode,'choose');await choose(0,u.shopIndex,u.entries.length);
  u=await ui();assert.equal(u.shopMode,'buy');let armor=u.entries.find(e=>e.label==='旅人の服');assert.ok(armor&&armor.price<=u.gold);
  let gold=u.gold,quantity=u.items[armor.i]||0;await choose(u.entries.indexOf(armor),u.shopIndex,u.entries.length);
  u=await ui();assert.equal(u.gold,gold-armor.price);assert.equal(u.items[armor.i],quantity+1);
  await press('x');u=await ui();await choose(1,u.shopIndex,u.entries.length);u=await ui();assert.equal(u.shopMode,'sell');
  let entry=u.entries.find(e=>e.i===armor.i);assert.ok(entry);gold=u.gold;
  await choose(u.entries.indexOf(entry),u.shopIndex,u.entries.length);u=await ui();assert.equal(u.gold,gold+entry.price);assert.equal(u.items[armor.i],quantity);
  await press('x');await press('x');
  for(let i=0;i<20&&(await read()).phase!=='walk';i++){const q=await read();if(q.phase==='dialog'||q.phase==='sequence'&&q.waiting==='dialogue')await press('z');else await page.waitForTimeout(100)}
  assert.equal((await read()).phase,'walk');console.log('Actual browser buy/sell',sample,armor.label,armor.price,entry.price);
  if(sample==='demo'){
   await reachShop('宿屋');u=await ui();assert.equal(u.shopMode,'inn');
   const price=Number(u.entries[0].label.match(/(\d+)G/)[1]);gold=u.gold;assert.ok(gold>=price);
   await press('z');u=await ui();assert.equal(u.gold,gold-price);assert.ok(u.party.every(a=>a.hp===a.maxHp&&a.mp===a.maxMp));
   console.log('Actual browser inn',sample,price);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
