import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const hook=await readFile(new URL('./campaign-probe.js',import.meta.url),'utf8')+
 "\nwindow.__rosterRead=()=>JSON.parse(JSON.stringify({party:run?.party,reserve:run?.reserve,flags:run?.flags,variables:run?.variables,gold:run?.gold,items:run?.items}));";
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('http://127.0.0.1:8765/',r=>r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html.replace('</script></html>',hook+'\n</script></html>')}));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 await page.locator('#newProject').click();
 let d=page.getByRole('dialog',{name:'新規RPG作成',exact:true});
 await d.getByRole('textbox',{name:'新しい作品名',exact:true}).fill('4組の旅 検査用');
 await d.getByRole('button',{name:'新規RPGを作成',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('新規RPGを作成しました'));
 // Author a deterministic project fixture via JSON import, never mutate game state.
 let p=await download();
 p.rpg.actors=Array.from({length:20},(_,i)=>({name:'仲間'+i,hp:40,mp:12,atk:30,def:3,asset:''}));
 p.rpg.startPartyCount=4;p.rpg.startItems={0:3,1:1};p.rpg.actors[0].startGear={weapon:1};
 p.rpg.enemies[0].hp=1;p.rpg.enemies[0].xp=200;
 const sw=(y,flag,text,actors)=>({map:'main',x:15,y,flag,text,trigger:'touch',invisible:true,enemy:-1,commandMode:'sequence',commands:[{type:'party',actors}]});
 p.rpg.eventRules=[{map:'main',x:15,y:9,flag:'training',text:'訓練',enemy:0},
 sw(11,'b','B組へ',[4]),sw(12,'c','C組へ',[8,9,10,11]),sw(13,'d','D組へ',[12,13,14,15]),sw(14,'a','A組へ',[0,1,2,3]),sw(15,'extra','追加仲間',[16,17,18,19]),sw(16,'final','合流',[0,4,8,12])];
 await page.locator('#file').setInputFiles({name:'roster.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('読み込み成功'));
 // Verify the event command editing controls, not just imported data.
 await page.locator('[data-mode="scenario"]').click();
 await page.locator('.worklist').getByRole('button',{name:/B組へ/}).click();
 for(let i=2;i<=4;i++)await page.getByLabel('交代メンバー '+i,{exact:true}).selectOption(String(i+3));
 assert.deepEqual((await download()).rpg.eventRules[1].commands[0].actors,[4,5,6,7]);
 await page.locator('#play').click();await page.keyboard.press('z');
 const read=()=>page.evaluate(()=>window.__rosterRead());
 const probe=()=>page.evaluate(()=>window.__campaignProbe());
 const press=async k=>{await page.keyboard.press(k);await page.waitForFunction(()=>!window.__campaignProbe().busy,null,{timeout:12000})};
 await press('z');await press('z');await press('z');
 await page.waitForFunction(()=>window.__campaignProbe().flags.training===true);
 while((await probe()).phase==='dialog')await press('z');
 let original=await read();assert.ok(original.party[0].level>1);assert.equal(original.party[0].gear.weapon,1);
 const move=async(flag,ids)=>{await press('ArrowDown');await page.waitForFunction(f=>window.__campaignProbe().flags[f]===true,flag);assert.deepEqual((await read()).party.map(a=>a.actorIndex),ids)};
 await move('b',[4,5,6,7]);
 let saved=await read();assert.deepEqual(saved.reserve,original.party);
 await press('Enter');let menu=await page.evaluate(()=>window.__campaignMenu());
 for(let i=0;i<menu.menu.indexOf('save');i++)await press('ArrowDown');await press('z');
 assert.match(await page.locator('#status').textContent(),/ゲーム進行を保存しました/);
 await page.locator('#play').click();await page.locator('#play').click();await press('ArrowDown');await press('z');
 assert.equal((await probe()).y,11);assert.deepEqual(await read(),saved);
 await move('c',[8,9,10,11]);await move('d',[12,13,14,15]);await move('a',[0,1,2,3]);assert.deepEqual((await read()).party,original.party);
 await move('extra',[16,17,18,19]);await move('final',[0,4,8,12]);
 let final=await read();assert.equal(final.party.length+final.reserve.length,20);assert.deepEqual(final.party[0],original.party[0]);
 assert.deepEqual(final.items,original.items);assert.equal(final.gold,original.gold);assert.ok(final.flags.training);
 await page.locator('#play').click();
 assert.deepEqual(errors,[]);
 console.log('Actual browser 20-member roster: command UI, battle growth, A/B/C/D/A, B save/title reload, final 4 of 20 with preserved equipment and progress');
}finally{await browser.close()}
