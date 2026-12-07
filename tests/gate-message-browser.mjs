import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook="window.__gateRead=()=>({dialog,rest:dialogRest,map:mapId,flags:run?.flags,mode:activeConversation?.dialogMode,speaker:uiText({text:'{speaker}'},'dialogText',false)});";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 await page.locator('#newProject').click();let d=page.getByRole('dialog',{name:'新規RPG作成',exact:true});await d.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('通行制限検査');await d.getByRole('button',{name:'新規RPGを作成',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 let p=await download();let m=p.world.maps[0];m.map.tiles=Array(600).fill(1);m.portals=[{x:15,y:11,to:'dest',tx:15,ty:10,requires:'ready'}];m.mobs=[];p.world.maps.push({...structuredClone(m),id:'dest',name:'遺跡',portals:[]});p.world.start={x:15,y:10};p.rpg.eventRules=[{map:m.id,x:14,y:10,trigger:'action',text:'許可した',flag:'ready',enemy:-1,invisible:true},{map:m.id,x:16,y:10,trigger:'action',text:'通った',flag:'next',requires:'',enemy:-1,invisible:true}];
 await page.locator('#file').setInputFiles({name:'gate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('読み込み成功'));
 await page.locator('[data-mode="map"]').click();let input=page.getByLabel('通行条件未達のメッセージ',{exact:true});await input.evaluate(el=>{for(let x=el.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true});await input.fill('祭りが終わるまで待とう。');p=await download();assert.equal(p.world.maps[0].portals[0].lockedMessage,'祭りが終わるまで待とう。');
 await page.locator('[data-mode="scenario"]').click();await page.getByPlaceholder('話者・文章・フラグを検索').fill('next');await page.locator('#workspace').getByRole('button',{name:/｜.*通った$/}).click();
 let detail=page.locator('#workspace .workdetail');await detail.locator('label').filter({hasText:/^先に完了するイベント/}).locator('select').selectOption('ready');let eventMessage=detail.getByLabel('イベント条件未達のメッセージ',{exact:true});await eventMessage.fill('許可が必要です');p=await download();assert.equal(p.rpg.eventRules.find(e=>e.flag==='next').requires,'ready');assert.equal(p.rpg.eventRules.find(e=>e.flag==='next').lockedMessage,'許可が必要です');
 await eventMessage.fill('');assert.ok(!('lockedMessage' in (await download()).rpg.eventRules.find(e=>e.flag==='next')));await eventMessage.fill('許可が必要です');
 await page.locator('#play').click();await page.keyboard.press('z');await page.keyboard.press('ArrowDown');
 const read=()=>page.evaluate(()=>window.__gateRead());await page.waitForFunction(()=>window.__gateRead().dialog==='祭りが終わるまで待とう。');let q=await read();assert.equal(q.map,m.id);assert.equal(q.mode,'text');assert.equal(q.speaker,'');assert.ok(!q.flags.ready);
 await page.keyboard.press('z');await page.keyboard.press('ArrowUp');await page.waitForTimeout(250);await page.keyboard.press('ArrowRight');await page.waitForTimeout(250);await page.keyboard.press('z');await page.waitForFunction(()=>window.__gateRead().dialog==='許可が必要です');assert.ok(!(await read()).flags.next);await page.keyboard.press('z');await page.keyboard.press('ArrowLeft');await page.waitForTimeout(250);await page.keyboard.press('ArrowLeft');await page.waitForTimeout(250);await page.keyboard.press('z');await page.waitForFunction(()=>window.__gateRead().dialog==='許可した');await page.keyboard.press('z');await page.waitForFunction(()=>window.__gateRead().flags.ready===true);
 await page.keyboard.press('ArrowRight');await page.waitForTimeout(250);await page.keyboard.press('ArrowDown');await page.waitForFunction(()=>window.__gateRead().map==='dest');
 await page.locator('#play').click();assert.deepEqual(errors,[]);console.log('Actual portal and event gate editors, condition selection, message clear/save, locked dialogue, no flag mutation, unlock by event and map transfer');
}finally{await browser.close()}
