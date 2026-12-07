import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook="window.__drawTexts=[];const __fillText=g.fillText.bind(g);g.fillText=(t,...args)=>{window.__drawTexts.push(String(t));if(window.__drawTexts.length>1000)window.__drawTexts.splice(0,500);return __fillText(t,...args)};window.__statusRead=()=>({drawn:window.__drawTexts.slice(-150),shop:shopOpen,page:fieldPage,item:fieldItem,entries:fieldEntries(),hud:customScreen('hud'),saved:saveResultOpen,party:run?.party?.map(a=>a.name),text:uiText({text:'{actor} {hp}/{maxHp} {stat:speed} {objective}',actor:0},fieldPage==='statusDetail'?'statusDetail':'hud',false)});";
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 await page.locator('#newProject').click();let d=page.getByRole('dialog',{name:'新規RPG作成',exact:true});
 await d.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('UI能力試験');
 await d.getByRole('button',{name:'新規RPGを作成',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 await page.locator('[data-mode="database"]').click();
 await page.locator('.worktabs').getByRole('button',{name:'任意能力値の定義',exact:true}).click();
 d=page.locator('dialog[open]');await d.getByLabel('標準能力',{exact:true}).selectOption('speed');await d.getByRole('button',{name:'＋ 標準能力を追加',exact:true}).click();await d.getByRole('button',{name:'閉じる',exact:true}).click();
 await page.getByLabel('すばやさの使用',{exact:true}).selectOption('on');
 await page.getByRole('spinbutton',{name:'すばやさ 初期値',exact:true}).fill('17');
 await page.getByRole('spinbutton',{name:'すばやさ Lv増加量',exact:true}).fill('2');
 await page.locator('.worktabs').getByRole('button',{name:'詳細項目・表示順',exact:true}).click();
 d=page.locator('dialog[open]');await d.getByLabel('表示名 1',{exact:true}).fill('成長Lv');await d.getByRole('button',{name:'詳細項目を適用',exact:true}).click();
 await page.locator('[data-mode="ui"]').click();
 for(let screen of ['hud','status','statusDetail','shop','save']){
  await page.locator('#tools select').first().selectOption(screen);
  await page.getByLabel('実ゲームで使用',{exact:true}).selectOption('on');
 }
 let p=await download();assert.equal(p.rpg.actors[0].extraStats.speed,17);assert.equal(p.rpg.statusFields[0].label,'成長Lv');
 for(let screen of ['hud','status','statusDetail','shop','save']){assert.equal(p.world.customScreens[screen],true);assert.ok(p.screens[screen].length>0)}
 // Add a shop command through fixture import; authoring fields above were real controls.
 p.screens.menu.push({...p.screens.menu.find(n=>n.type==='button'),action:'shop',text:'ショップ'});
 await page.locator('#file').setInputFiles({name:'status.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('読み込み成功'));
 const read=()=>page.evaluate(()=>window.__statusRead());
 await page.locator('#play').click();await page.keyboard.press('z');
 assert.match((await read()).text,/17/);assert.ok((await read()).drawn.some(t=>t.includes('HP')&&t.includes('MP')));await page.keyboard.press('Enter');
 for(let i=0;i<3;i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('z');assert.equal((await read()).page,'status');
 await page.keyboard.press('z');let q=await read();assert.equal(q.page,'statusDetail');assert.ok(q.entries.some(e=>e.label.includes('すばやさ')&&e.label.includes('17')));assert.ok(q.entries.some(e=>e.label.includes('成長Lv')));assert.ok(q.drawn.some(t=>t.includes('つよさ')));for(let i=0;i<10;i++)await page.keyboard.press('ArrowDown');assert.ok((await read()).drawn.some(t=>t.includes('すばやさ')&&t.includes('17')));
 await page.keyboard.press('x');assert.equal((await read()).page,'status');await page.keyboard.press('x');
 // Status menu remains on same selected command; save is two entries down.
 await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await page.keyboard.press('z');
 assert.match((await read()).saved,/保存しました/);await page.keyboard.press('x');assert.equal((await read()).saved,'');
 for(let i=0;i<3;i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('z');assert.equal((await read()).shop,true);assert.ok((await read()).drawn.some(t=>t.includes('買う')));await page.keyboard.press('z');assert.ok((await read()).drawn.some(t=>t.includes('薬草')));await page.keyboard.press('x');await page.keyboard.press('x');assert.equal((await read()).shop,false);
 await page.locator('#play').click();assert.deepEqual(errors,[]);
 console.log('UI status: optional actor values and labels, custom HUD/status/shop/save saved, actual status detail navigation and save result');
}finally{await browser.close()}
