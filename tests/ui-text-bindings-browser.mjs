import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook="window.__bindingRead=()=>({text:uiText({text:'{objective} / {var:score} / {flag:king}',actor:0},'hud',false),flags:run?.flags,variables:run?.variables});";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 await page.locator('#newProject').click();let d=page.getByRole('dialog',{name:'新規RPG作成',exact:true});await d.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('文字連携試験');await d.getByRole('button',{name:'新規RPGを作成',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 await page.locator('[data-mode="ui"]').click();await page.locator('#tools select').first().selectOption('hud');await page.getByLabel('実ゲームで使用',{exact:true}).selectOption('on');
 await page.getByRole('button',{name:'＋ 文字',exact:true}).click();await page.getByRole('button',{name:'文字連携ヘルプ・変数を挿入',exact:true}).click();
 d=page.locator('dialog[open]');await d.getByLabel('文字連携を検索',{exact:true}).fill('objective');assert.match(await d.textContent(),/冒険の目的・図鑑・HUD/);await d.getByRole('button',{name:'選んだ文字を挿入',exact:true}).click();await d.getByRole('button',{name:'目的の設定を開く',exact:true}).click();
 d=page.locator('dialog[open]');await d.getByRole('button',{name:'＋ 目的を追加',exact:true}).click();await d.getByLabel('目的の文章',{exact:true}).fill('王に会う');await d.getByLabel('完了フラグ',{exact:true}).fill('king');await d.getByRole('button',{name:'冒険設定を適用',exact:true}).click();
 let p=await download();assert.ok(p.screens.hud.some(n=>n.text.includes('{objective}')));assert.equal(p.rpg.objectives[0].text,'王に会う');
 p.rpg.objectives.push({text:'森に行く',requires:'king',complete:'forest'});p.rpg.eventRules=[{map:'main',x:15,y:11,flag:'king',text:'',trigger:'touch',invisible:true,enemy:-1,commandMode:'sequence',commands:[{type:'variable',key:'score',op:'add',value:3}]}];
 await page.locator('#file').setInputFiles({name:'bindings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('読み込み成功'));
 await page.locator('#play').click();await page.keyboard.press('z');let read=()=>page.evaluate(()=>window.__bindingRead());assert.equal((await read()).text,'王に会う / 0 / OFF');await page.keyboard.press('ArrowDown');await page.waitForFunction(()=>window.__bindingRead().flags.king===true);assert.equal((await read()).text,'森に行く / 3 / ON');
 await page.locator('#play').click();assert.deepEqual(errors,[]);console.log('UI text help: actual insertion, objective settings shortcut, runtime variable and flag progression');
}finally{await browser.close()}
