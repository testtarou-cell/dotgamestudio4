import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook="window.__navState=()=>({stack:customNav.map(x=>({...x})),menu,titleOpen,fieldPage});";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const read=()=>page.evaluate(()=>window.__navState());
 const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 await page.locator('#newProject').click();let d=page.getByRole('dialog',{name:'新規RPG作成',exact:true});
 await d.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('自由画面試験');
 await d.getByRole('button',{name:'新規RPGを作成',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 await page.locator('[data-mode="ui"]').click();
 async function add(name){await page.getByRole('button',{name:'＋ 画面を追加',exact:true}).click();let d=page.locator('dialog[open]');await d.getByLabel('画面名',{exact:true}).fill(name);await d.getByRole('button',{name:'画面を作成',exact:true}).click();return (await download()).world.uiPages.at(-1).id}
 let a=await add('人物紹介'),b=await add('用語集');
 await page.locator('#tools select').first().selectOption(a);
 await page.getByRole('button',{name:'＋ ボタン',exact:true}).click();await page.getByLabel('操作',{exact:true}).selectOption('goto:'+b);
 await page.locator('#tools select').first().selectOption('menu');
 await page.getByRole('button',{name:'＋ ボタン',exact:true}).click();await page.getByLabel('操作',{exact:true}).selectOption('goto:'+a);
 let p=await download();assert.equal(p.world.uiPages.length,2);assert.equal(p.screens[a].at(-1).action,'goto:'+b);
 await page.getByRole('button',{name:'画面遷移一覧・検査',exact:true}).click();d=page.locator('dialog[open]');assert.match(await d.textContent(),/要確認 0件/);await d.getByRole('button',{name:'閉じる',exact:true}).click();
 // Add a second root link on title by actual UI.
 await page.locator('#tools select').first().selectOption('title');await page.getByRole('button',{name:'＋ ボタン',exact:true}).click();await page.getByLabel('操作',{exact:true}).selectOption('goto:'+a);
 p=await download();assert.ok(p.screens.title.some(n=>n.action==='goto:'+a));
 // Import exported project; actual buttons and game state are then exercised.
 await page.locator('#file').setInputFiles({name:'pages.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('読み込み成功'));
 await page.locator('#play').click();
 // Click the title link by its actual logical coordinates.
 const canvas=page.locator('#c');const click=async n=>{let rect=await canvas.boundingBox();await page.mouse.click(rect.x+(n.x+n.w/2)*rect.width/240,rect.y+(n.y+n.h/2)*rect.height/160)};
 await click(p.screens.title.find(n=>n.action==='goto:'+a));assert.equal((await read()).stack.at(-1).id,a);
 await click(p.screens[a].at(-1));assert.equal((await read()).stack.at(-1).id,b);
 await page.keyboard.press('x');assert.equal((await read()).stack.at(-1).id,a);await page.keyboard.press('x');assert.equal((await read()).stack.length,0);assert.equal((await read()).titleOpen,true);
 // Start from title, then enter menu and select custom link.
 let title=p.screens.title.filter(n=>n.type==='button'&&n.visible&&(['new','load','settings','close'].includes(n.action)||n.action.startsWith('goto:'))).sort((a,b)=>a.y-b.y||a.x-b.x);
 let from=title.findIndex(n=>n.action==='goto:'+a),to=title.findIndex(n=>n.action==='new');for(let i=0;i<(to-from+title.length)%title.length;i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('z');assert.equal((await read()).titleOpen,false);
 await page.keyboard.press('Enter');let menu=p.screens.menu.filter(n=>n.type==='button'&&n.visible);for(let i=0;i<menu.findIndex(n=>n.action==='goto:'+a);i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('z');assert.equal((await read()).stack.at(-1).id,a);
 await page.keyboard.press('z');assert.equal((await read()).stack.at(-1).id,b);await page.keyboard.press('x');await page.keyboard.press('x');assert.equal((await read()).menu,true);
 await page.locator('#play').click();assert.deepEqual(errors,[]);console.log('Actual custom pages: add, assign, audit, JSON, title/menu entry, canvas tap, key navigation and back');
}finally{await browser.close()}
