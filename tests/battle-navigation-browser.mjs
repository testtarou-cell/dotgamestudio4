import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook="window.__navRead=()=>({index:combatIndex,target:run?.battle?.target,choosing:!!run?.battle?.attackTarget,skill:!!run?.battle?.skillMenu,hp:run?.battle?.group.map(e=>e.hp),navigation:p.world.battleCommandNavigation,columns:battleCommandColumns(p.world.battleUI),busy:!!combatAnimation});";
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const read=()=>page.evaluate(()=>window.__navRead());
 const press=async k=>{await page.keyboard.press(k);await page.waitForFunction(()=>!window.__navRead().busy)};
 const configure=async(mode,cols)=>{
  await page.locator('[data-mode="ui"]').click();
  await page.locator('#tools select').first().selectOption('battle');
  await page.getByLabel('コマンド選択方式',{exact:true}).selectOption(mode);
  let preset=page.locator('#inspector label').filter({hasText:/^プリセット/}).locator('select');
  if(await preset.inputValue()==='standard')await preset.selectOption('dq');
  await page.getByRole('button',{name:'コマンド窓',exact:true}).click();
  await page.getByRole('spinbutton',{name:'列数',exact:true}).fill(String(cols));
 };
 const start=async()=>{
  await page.locator('[data-mode="database"]').click();
  await page.getByRole('button',{name:'敵グループ・戦闘試算',exact:true}).click();
  let d=page.locator('dialog[open]');
  await d.getByRole('button',{name:'＋ 敵を追加',exact:true}).click();
  await d.getByRole('button',{name:'▶ 編成を戦闘試遊（保存しない）',exact:true}).click();
  assert.equal((await read()).hp.length,2);
 };
 const stop=()=>page.locator('#play').click();
 // Existing project: legacy remains default, right selects enemy rather than command.
 assert.equal((await read()).navigation,undefined);
 await configure('legacy',3);await start();await press('ArrowRight');
 assert.equal((await read()).index,0);assert.equal((await read()).target,1);
 await press('ArrowDown');assert.equal((await read()).index,1);await stop();
 for(let cols=1;cols<=5;cols++){
  await configure('layout',cols);await start();
  assert.equal((await read()).columns,cols);
  await press('ArrowRight');assert.equal((await read()).index,cols===1?0:1);assert.equal((await read()).target,0);
  if(cols>1)await press('ArrowLeft');
  await press('ArrowDown');assert.equal((await read()).index,cols===5?0:cols);
  await press('ArrowUp');assert.equal((await read()).index,0);
  if(cols===3){
   await press('ArrowRight');await press('z');assert.equal((await read()).skill,true);await press('x');await press('ArrowLeft');
   let before=await read();await press('z');assert.equal((await read()).choosing,true);await press('ArrowRight');
   assert.equal((await read()).target,1);assert.deepEqual((await read()).hp,before.hp);
   await press('x');assert.equal((await read()).choosing,false);assert.equal((await read()).target,0);assert.deepEqual((await read()).hp,before.hp);
   await press('z');await press('ArrowRight');await press('z');let after=await read();
   assert.equal(after.choosing,false);assert.equal(after.hp[0],before.hp[0]);assert.ok(after.hp[1]<before.hp[1]);
  }
  await stop();
 }
 // Export retains per-project mode; new project defaults to layout navigation.
 const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
 assert.equal(JSON.parse(await readFile(await d.path(),'utf8')).world.battleCommandNavigation,'layout');
 await page.locator('#newProject').click();let dialog=page.getByRole('dialog',{name:'新規RPG作成',exact:true});
 await dialog.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('方向選択検査');
 await dialog.getByRole('button',{name:'新規RPGを作成',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 assert.equal((await read()).navigation,'layout');assert.deepEqual(errors,[]);
 console.log('Battle UI actual controls: legacy, 1–5 columns, magic, attack target cancel and confirm, project export/new default');
}finally{await browser.close()}
