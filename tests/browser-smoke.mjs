import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.addInitScript(()=>{
  const original=CanvasRenderingContext2D.prototype.fillText;
  window.battleSmokeText=[];
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){
   if(this.canvas.id==='c'){window.battleSmokeText.push(String(text));if(window.battleSmokeText.length>2000)window.battleSmokeText.splice(0,1000)}
   return original.call(this,text,...args);
  };
 });
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle',timeout:60000});
 await page.waitForFunction(()=>document.querySelector('#buildInfo')?.textContent.includes('JST'));
 const expectedBuild=JSON.parse(await readFile(new URL('../public/build-info.json',import.meta.url),'utf8'));
 const buildLabel=await page.locator('#buildInfo').textContent();
 assert.ok(buildLabel.includes(expectedBuild.version),buildLabel);
 assert.ok(buildLabel.includes(expectedBuild.commit.slice(0,7)),buildLabel);
 assert.ok((await page.locator('#buildInfo').getAttribute('title')).includes(expectedBuild.commit));
 const unknownPage=await browser.newPage();
 try{await unknownPage.route('**/build-info.json',route=>route.fulfill({status:503,body:'unavailable'}));await unknownPage.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});await unknownPage.waitForFunction(()=>document.querySelector('#buildInfo')?.textContent.includes('バージョン不明'));assert.ok(!(await unknownPage.locator('#buildInfo').textContent()).includes(expectedBuild.version));}finally{await unknownPage.close();}

 // Beginner workflow: same explicit two-click task at desktop and narrow viewport.
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  const start=performance.now();await page.locator('#shortcutHelp').click();
  const guide=page.getByRole('dialog',{name:'制作操作ガイド'});
  assert.equal(await guide.getByRole('button').count(),12);
  await guide.getByRole('button',{name:'データベースを検査する',exact:true}).click();
  await page.locator('dialog[open]').getByRole('heading',{name:'データベース総合検査',exact:true}).waitFor();
  console.log('Studio3 guide: database audit',width,'2 clicks',Math.round(performance.now()-start)+' ms');
  await page.locator('dialog[open]').getByRole('button',{name:'閉じる',exact:true}).click();
  await page.locator('#shortcutHelp').click();
  await guide.getByRole('button',{name:'画面をデザインする',exact:true}).click();
  assert.equal(await page.locator('#heading').textContent(),'UIデザイナー');
  await page.locator('#shortcutHelp').click();
  await guide.getByRole('button',{name:'マップを編集する',exact:true}).click();
  assert.equal(await page.locator('#heading').textContent(),'マップエディタ');
 }
 await page.setViewportSize({width:1440,height:900});

 // Geometry regression: empty palette space must not exceed padding, even at wide/zoomed viewports.
 for(const width of [1440,1920,3520,390]){
  await page.setViewportSize({width,height:900});
  for(const view of ['部分表示','全体表示']){
   await page.getByRole('button',{name:view,exact:true}).click();
   const layout=await page.evaluate(()=>{
    const bar=document.querySelector('#tools .fixed-tools'),buttons=[...bar.querySelectorAll('button')],r=bar.getBoundingClientRect(),last=Math.max(...buttons.map(b=>b.getBoundingClientRect().bottom)),tools=document.querySelector('#tools').getBoundingClientRect(),canvas=document.querySelector('#mapOverview.active')||document.querySelector('#c'),c=canvas.getBoundingClientRect();
    return {empty:r.bottom-last,gap:c.top-tools.bottom,buttonCount:buttons.length,canvasWidth:c.width,canvasHeight:c.height,barHeight:r.height,overflow:bar.scrollWidth-bar.clientWidth};
   });
   assert.ok(layout.buttonCount>=10,JSON.stringify(layout));
   assert.ok(layout.empty>=0&&layout.empty<=14,JSON.stringify({width,view,...layout}));
   assert.ok(layout.gap>=0&&layout.gap<=24,JSON.stringify({width,view,...layout}));
   assert.ok(layout.overflow<=2,JSON.stringify({width,view,...layout}));
   assert.ok(Math.abs(layout.canvasWidth/layout.canvasHeight-1.5)<.02,JSON.stringify(layout));
   console.log('map layout',width,view,layout);
  }
 }
 await page.setViewportSize({width:1200,height:900});
 await page.getByRole('button',{name:'全体表示',exact:true}).click();
 await page.locator('#tools').getByRole('button',{name:'画像配置',exact:true}).click();
 const lock=page.getByRole('button',{name:'オブジェクトスタンプ 編集可',exact:true});
 await lock.click();
 assert.equal(await page.getByRole('button',{name:'オブジェクトスタンプ ロック中',exact:true}).getAttribute('aria-pressed'),'true');
 await page.locator('#tools').getByRole('button',{name:'消去',exact:true}).click();
 assert.ok(await page.getByRole('button',{name:'オブジェクトスタンプ ロック中',exact:true}).isVisible());
 await page.getByRole('button',{name:'スタンプロックを全解除',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'オブジェクトスタンプ 編集可',exact:true}).getAttribute('aria-pressed'),'false');
 await page.locator('#tools').getByRole('button',{name:'選択',exact:true}).click();

 const collision=page.locator('#tools').getByRole('button',{name:/^通行判定 (ON|OFF)$/});
 if((await collision.textContent()).endsWith('OFF'))await collision.click();
 const opacity=page.locator('#tools .collision-opacity-range');
 await opacity.evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}))});
 const clearPixels=await page.locator('#mapOverview').evaluate(c=>c.toDataURL());
 await opacity.evaluate(e=>{e.value='100';e.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.notEqual(await page.locator('#mapOverview').evaluate(c=>c.toDataURL()),clearPixels);
 await opacity.evaluate(e=>{e.value='35';e.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.equal(await page.evaluate(()=>localStorage.getItem('studio3-collision-opacity')),'35');
 assert.equal(await page.locator('#inspector .collision-opacity-range').inputValue(),'35');
 await collision.click();await collision.click();
 assert.equal(await opacity.inputValue(),'35');
 await collision.click();
 console.log('Collision overlay: opacity, canvas change and persistent preference');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#mobileNav').click();
 assert.equal(await page.locator('#mobileNav').getAttribute('aria-expanded'),'true');
 await page.locator('#studioNav [data-mode="map"]').click();
 assert.equal(await page.locator('#mobileNav').getAttribute('aria-expanded'),'false');
 await page.locator('#mobileProps').click();
 assert.ok(await page.locator('#inspector').isVisible());
 await page.keyboard.press('Escape');
 assert.ok(!(await page.locator('#inspector').isVisible()));
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'部分表示',exact:true}).click();

 async function load(id){
  const status=await page.locator('#status').textContent();
  await page.locator('#'+id).click();
  await page.waitForFunction(old=>{const v=document.querySelector('#status')?.textContent;return v!==old&&(/読み込みました|読み込み失敗/.test(v||''))},status,{timeout:60000});
  assert.match(await page.locator('#status').textContent(),/読み込みました/);
  await page.locator('[data-mode="map"]').click();
  await page.getByRole('button',{name:'部分表示',exact:true}).click();
  const layerGroup=page.locator('#inspector details').filter({has:page.locator('summary', {hasText:'レイヤー名の管理'})}).last();
  await layerGroup.evaluate(e=>{e.open=true;for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
  const layerName=page.getByRole('textbox',{name:'配置物の表示名',exact:true});
  await layerName.fill('家具・建物テスト');
  await layerName.press('Tab');
  assert.ok(await page.locator('#tools').getByRole('button',{name:/^家具・建物テスト (ON|OFF)$/}).isVisible());
  await page.locator('#globalUndo').click();
  assert.ok(await page.locator('#tools').getByRole('button',{name:'配置物 ON',exact:true}).isVisible());
  await page.locator('#tools').getByRole('button',{name:'配置物 ON',exact:true}).click();
  assert.ok(await page.locator('#tools').getByRole('button',{name:'配置物 OFF',exact:true}).isVisible());
  await page.locator('#tools').getByRole('button',{name:'画像配置',exact:true}).click();
  await page.getByRole('button',{name:'オブジェクトスタンプ 編集可',exact:true}).click();
  const [layerExport]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const layerProject=JSON.parse(await readFile(await layerExport.path(),'utf8'));
  const editedMap=layerProject.world.maps.find(m=>m.editorLayerVisibility?.object===false);
  assert.ok(editedMap);assert.equal(editedMap.editorStampLocks.object,true);
  assert.equal(layerProject.world.maps.filter(m=>m.editorStampLocks?.object===true).length,1);
  await page.locator('#globalUndo').click();
  assert.ok(await page.getByRole('button',{name:'オブジェクトスタンプ 編集可',exact:true}).isVisible());
  await page.locator('#globalUndo').click();
  assert.ok(await page.locator('#tools').getByRole('button',{name:'配置物 ON',exact:true}).isVisible());
  await page.locator('#tools').getByRole('button',{name:'選択',exact:true}).click();
  await page.locator('#tools').getByRole('button',{name:'画像範囲選択',exact:true}).click();
  const rangeCanvas=page.locator('#mapOverview');
  const rangeBounds=await rangeCanvas.boundingBox();
  await rangeCanvas.click({position:{x:rangeBounds.width*1.5/30,y:rangeBounds.height*1.5/20}});
  assert.ok(await page.locator('#tools').getByRole('button',{name:'画像範囲をコピー',exact:true}).isDisabled());
  await rangeCanvas.click({position:{x:rangeBounds.width*3.5/30,y:rangeBounds.height*4.5/20}});
  assert.match(await page.locator('#tools').textContent(),/3×4マス選択中/);
  assert.ok(await page.locator('#tools').getByRole('button',{name:'画像範囲をコピー',exact:true}).isEnabled());
  await page.locator('#tools').getByRole('button',{name:'画像範囲選択を解除',exact:true}).click();
  assert.ok(await page.locator('#tools').getByRole('button',{name:'画像範囲をコピー',exact:true}).isDisabled());
  // Create a real stamp using the visible palette, then copy/paste through the UI.
  const emptyCells=[];for(let y=1;y<19;y++)for(let x=1;x<29;x++)if(!(editedMap.stamps||[]).some(a=>a.x===x&&a.y===y))emptyCells.push({x,y});
  assert.ok(emptyCells.length>=2);
  const source=emptyCells[0],destination=emptyCells.find(a=>a.x!==source.x||a.y!==source.y);
  const clickCell=async q=>{const b=await rangeCanvas.boundingBox();await rangeCanvas.click({position:{x:b.width*(q.x+.5)/30,y:b.height*(q.y+.5)/20}})};
  const exportedMap=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);let p=JSON.parse(await readFile(await d.path(),'utf8'));return p.world.maps.find(m=>m.id===editedMap.id)};
  await page.locator('#tools').getByRole('button',{name:'画像配置',exact:true}).click();
  await page.locator('#inspector .stamp-grid button').first().click();
  await clickCell(source);
  let withStamp=await exportedMap(),stamp=withStamp.stamps.find(a=>a.x===source.x&&a.y===source.y);
  assert.ok(stamp,'source stamp placed through palette');
  await page.locator('#tools').getByRole('button',{name:'画像範囲選択',exact:true}).click();
  await clickCell(source);await clickCell(source);
  await page.locator('#tools').getByRole('button',{name:'画像範囲をコピー',exact:true}).click();
  assert.match(await page.locator('#tools').textContent(),/コピー 1件/);
  await clickCell(destination);
  let pasted=await exportedMap();
  assert.equal(pasted.stamps.length,withStamp.stamps.length+1);
  assert.deepEqual(pasted.stamps.find(a=>a.x===destination.x&&a.y===destination.y),{...stamp,x:destination.x,y:destination.y});
  await clickCell(destination);
  assert.deepEqual((await exportedMap()).stamps,pasted.stamps);
  await page.locator('#globalUndo').click();
  assert.deepEqual((await exportedMap()).stamps,withStamp.stamps);
  await page.locator('#globalUndo').click();
  assert.deepEqual((await exportedMap()).stamps||[],editedMap.stamps||[]);
  // Named layers: same coordinate, targeted erasure, protection, explicit cleanup.
  await page.locator('#tools').getByRole('button',{name:'画像配置',exact:true}).click();
  await page.locator('#inspector').getByRole('button',{name:'＋ 配置物に副レイヤー',exact:true}).click();
  let firstLayer=(await exportedMap()).stampSubLayers.at(-1);
  let layerRow=page.locator('#inspector .context-actions').filter({has:page.getByRole('button',{name:'空の副レイヤーを削除',exact:true})});
  await layerRow.last().locator('input').fill('家具テスト');
  await layerRow.last().locator('input').press('Tab');
  await page.locator('#inspector .stamp-grid button').first().click();
  await clickCell(source);
  await page.locator('#inspector').getByRole('button',{name:'＋ 配置物に副レイヤー',exact:true}).click();
  let secondLayer=(await exportedMap()).stampSubLayers.at(-1);
  await page.locator('#inspector .stamp-grid button').first().click();
  await clickCell(source);
  let layered=await exportedMap();
  assert.equal(layered.stampSubLayers.find(a=>a.id===firstLayer.id).name,'家具テスト');
  assert.equal(layered.stamps.filter(a=>a.x===source.x&&a.y===source.y).length,2);
  // The PNG and actual static package exports must ignore editor-only hide/lock.
  // One representative sample keeps browser CI runtime bounded.
  if(id==='demo'){
   const artGroup=page.locator('#inspector details').filter({has:page.locator('summary',{hasText:'マップ画像・配置オブジェクト'})}).last();
   const png=async()=>{await artGroup.evaluate(e=>{e.open=true;for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});const [d]=await Promise.all([page.waitForEvent('download'),artGroup.getByRole('button',{name:'マップ画像をPNG出力（キャラなし）',exact:true}).click()]);return readFile(await d.path())};
   const layr=async()=>{await page.locator('#cydExport').click();const dialog=page.locator('dialog[open]'),button=dialog.getByRole('button',{name:'実機SD検査用 dotGP をダウンロード',exact:true});assert.ok(await button.isEnabled(),'representative sample must export');const [d]=await Promise.all([page.waitForEvent('download',{timeout:60000}),button.click()]);const b=await readFile(await d.path());await dialog.getByRole('button',{name:'閉じる',exact:true}).click();for(let i=0;i<b.readUInt32LE(8);i++){let o=12+i*16;if(b.subarray(o,o+4).toString()==='LAYR'){let p=b.readUInt32LE(o+4);return b.subarray(p,p+b.readUInt32LE(o+8))}}throw Error('LAYR missing')};
   const pngBefore=await png(),layrBefore=await layr();
   await layerRow.last().getByRole('button',{name:'隠す',exact:true}).click();
   await layerRow.last().getByRole('button',{name:'ロック',exact:true}).click();
   assert.equal((await exportedMap()).stampSubLayers.at(-1).hidden,true);
   assert.deepEqual(await png(),pngBefore,'PNG must include hidden editor sublayers');
   assert.deepEqual(await layr(),layrBefore,'dotGP LAYR must include hidden editor sublayers');
   await page.locator('#globalUndo').click();await page.locator('#globalUndo').click();
   assert.deepEqual((await exportedMap()).stampSubLayers,layered.stampSubLayers);
  }

  const [beforeDuplicate]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const duplicateProject=JSON.parse(await readFile(await beforeDuplicate.path(),'utf8'));
  const duplicateTarget=duplicateProject.world.maps.find(m=>m.id!==editedMap.id&&m.editorLayerVisibility?.object!==false&&!m.editorStampLocks?.object);
  assert.ok(duplicateTarget);
  await layerRow.last().getByRole('button',{name:'副レイヤーを複製',exact:true}).click();
  const duplicateDialog=page.locator('dialog[open]');
  await duplicateDialog.getByLabel('複製先マップ',{exact:true}).selectOption(duplicateTarget.id);
  await duplicateDialog.getByRole('button',{name:'複製を実行',exact:true}).click();
  const [duplicateDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const duplicated=JSON.parse(await readFile(await duplicateDownload.path(),'utf8')).world.maps.find(m=>m.id===duplicateTarget.id);
  const copiedLayer=duplicated.stampSubLayers.at(-1);assert.notEqual(copiedLayer.id,secondLayer.id);
  assert.equal(copiedLayer.name,secondLayer.name);
  assert.equal(duplicated.stamps.length,(duplicateTarget.stamps||[]).length+1);
  assert.equal(duplicated.stamps.at(-1).subLayer,copiedLayer.id);
  await page.locator('#globalUndo').click();
  const [restoredDuplicate]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.deepEqual(JSON.parse(await readFile(await restoredDuplicate.path(),'utf8')).world.maps.find(m=>m.id===duplicateTarget.id),duplicateTarget);

  await layerRow.last().getByRole('button',{name:'上へ',exact:true}).click();
  assert.deepEqual((await exportedMap()).stampSubLayers.slice(-2).map(a=>a.id),[secondLayer.id,firstLayer.id]);
  await layerRow.last().getByRole('button',{name:'ロック',exact:true}).click();
  await page.locator('#tools').getByRole('button',{name:'消去',exact:true}).click();
  await page.getByLabel('消去対象',{exact:true}).selectOption('object');
  await page.getByLabel('消去する画像副レイヤー',{exact:true}).selectOption(firstLayer.id);
  await clickCell(source);
  assert.equal((await exportedMap()).stamps.filter(a=>a.x===source.x&&a.y===source.y).length,2);
  await page.getByLabel('消去する画像副レイヤー',{exact:true}).selectOption(secondLayer.id);
  await clickCell(source);
  assert.deepEqual((await exportedMap()).stamps.filter(a=>a.x===source.x&&a.y===source.y).map(a=>a.subLayer),[firstLayer.id]);
  await page.locator('#globalUndo').click();
  assert.equal((await exportedMap()).stamps.filter(a=>a.x===source.x&&a.y===source.y).length,2);
  // Restore sample without relying on the bounded Undo history.
  await page.getByLabel('消去する画像副レイヤー',{exact:true}).selectOption(secondLayer.id);
  await clickCell(source);
  await layerRow.last().getByRole('button',{name:'ロック解除',exact:true}).click();
  await page.getByLabel('消去する画像副レイヤー',{exact:true}).selectOption(firstLayer.id);
  await clickCell(source);
  await layerRow.last().getByRole('button',{name:'空の副レイヤーを削除',exact:true}).click();
  await layerRow.last().getByRole('button',{name:'空の副レイヤーを削除',exact:true}).click();
  assert.deepEqual((await exportedMap()).stamps||[],editedMap.stamps||[]);
  assert.deepEqual((await exportedMap()).stampSubLayers||[],editedMap.stampSubLayers||[]);


  await page.locator('#tools').getByRole('button',{name:'地形範囲選択',exact:true}).click();
  await clickCell({x:1,y:1});await clickCell({x:3,y:4});
  assert.match(await page.locator('#tools').textContent(),/3×4マス選択中/);
  assert.ok(await page.locator('#tools').getByRole('button',{name:'地形・通行判定をコピー',exact:true}).isEnabled());
  await page.locator('#tools').getByRole('button',{name:'地形範囲選択を解除',exact:true}).click();
  assert.ok(await page.locator('#tools').getByRole('button',{name:'地形・通行判定をコピー',exact:true}).isDisabled());
  // Find a valid changed terrain paste on the actual sample, not a hard-coded location.
  const [terrainDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const terrainProject=JSON.parse(await readFile(await terrainDownload.path(),'utf8'));
  const terrainPlan=await page.evaluate(async ({project,id})=>{
   const {copyTerrainRange,planTerrainPaste}=await import('/terrain-range.js');
   const {projectRoutePoints}=await import('/route-navigation.js');
   const m=project.world.maps.find(m=>m.id===id),points=projectRoutePoints(project,m),candidates=[];
   for(let y=1;y<19;y++)for(let x=1;x<29;x++){try{const clip=copyTerrainRange(m,{x,y,w:1,h:1},points);candidates.push({x,y,clip})}catch{}}
   // Prefer a real pixel override; otherwise open a safe blocked target too.
   // The planner guards all route points; a sample may have only one passable terrain type.
   const sources=candidates.filter(a=>a.clip.cells[0].mask!==null||a.clip.cells[0].tile<2).sort((a,b)=>Number(b.clip.cells[0].mask!==null)-Number(a.clip.cells[0].mask!==null));
   let attempts=0;
   for(let a of sources)for(let b of candidates){
    if(JSON.stringify(a.clip.cells)===JSON.stringify(b.clip.cells)||a.x===b.x&&a.y===b.y)continue;
    if(++attempts>80)return null;
    try{let plan=planTerrainPaste(m,a.clip,b.x,b.y,points);if(plan.changed)return {source:{x:a.x,y:a.y},destination:{x:b.x,y:b.y},tiles:plan.tiles,masks:plan.pixelCollision}}catch{}
   }return null;
  },{project:terrainProject,id:editedMap.id});
  assert.ok(terrainPlan,'sample must allow a safe changed terrain paste');
  const terrainOriginal=terrainProject.world.maps.find(m=>m.id===editedMap.id);
  await clickCell(terrainPlan.source);await clickCell(terrainPlan.source);
  await page.locator('#tools').getByRole('button',{name:'地形・通行判定をコピー',exact:true}).click();
  assert.match(await page.locator('#tools').textContent(),/地形コピー 1×1マス/);
  await clickCell(terrainPlan.destination);
  const terrainPasted=await exportedMap();
  assert.deepEqual(terrainPasted.map.tiles,terrainPlan.tiles);
  assert.deepEqual(terrainPasted.pixelCollision||{},terrainPlan.masks);
  assert.deepEqual(terrainPasted.stamps||[],terrainOriginal.stamps||[]);
  assert.deepEqual(terrainPasted.portals,terrainOriginal.portals);
  await clickCell(terrainPlan.destination);
  assert.deepEqual((await exportedMap()).map.tiles,terrainPlan.tiles);
  await page.locator('#globalUndo').click();
  const terrainRestored=await exportedMap();
  assert.deepEqual(terrainRestored.map.tiles,terrainOriginal.map.tiles);
  assert.deepEqual(terrainRestored.pixelCollision||{},terrainOriginal.pixelCollision||{});

  await page.locator('#tools').getByRole('button',{name:'選択',exact:true}).click();
  const npcGroup=page.locator('#inspector details').filter({has:page.locator('summary',{hasText:'NPC・住人'})}).last();
  await npcGroup.evaluate(e=>{e.open=true;for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
  let npcOriginal=await exportedMap(),addedNpc=!npcOriginal.mobs?.length;
  if(addedNpc){await npcGroup.getByRole('button',{name:'＋ 住人を追加',exact:true}).click();npcOriginal=await exportedMap()}
  assert.ok(npcOriginal.mobs.length);
  await npcGroup.getByRole('button',{name:'NPCの移動設定を一括編集',exact:true}).click();
  let npcDialog=page.locator('dialog[open]');
  await npcDialog.getByRole('checkbox').first().check();
  let traffic=npcOriginal.mobs[0].traffic==='pass'?'fixed':'pass';
  await npcDialog.getByLabel('一括通行設定',{exact:true}).selectOption(traffic);
  await npcDialog.getByRole('button',{name:'一括変更を適用',exact:true}).click();
  let npcAfter=await exportedMap();assert.deepEqual(npcAfter.mobs,[{...npcOriginal.mobs[0],traffic},...npcOriginal.mobs.slice(1)]);
  await page.locator('#globalUndo').click();assert.deepEqual((await exportedMap()).mobs,npcOriginal.mobs);
  await npcGroup.evaluate(e=>{e.open=true;for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
  await npcGroup.getByRole('button',{name:'NPCをまとめて複製',exact:true}).click();
  let duplicateNpc=page.locator('dialog[open]');await duplicateNpc.getByRole('checkbox').first().check();
  await duplicateNpc.getByRole('button',{name:'NPC複製を実行',exact:true}).click();
  let npcCopy=await exportedMap();assert.equal(npcCopy.mobs.length,npcOriginal.mobs.length+1);assert.deepEqual(npcCopy.mobs.slice(0,-1),npcOriginal.mobs);assert.match(npcCopy.mobs.at(-1).name,/複製/);
  await page.locator('#globalUndo').click();assert.deepEqual((await exportedMap()).mobs,npcOriginal.mobs);
  if(addedNpc)await page.locator('#globalUndo').click();
  await page.locator('[data-mode="scenario"]').click();
  const eventExport=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8')).rpg.eventRules};
  let eventBefore=await eventExport();assert.ok(eventBefore.length);
  await page.getByRole('button',{name:'章・場面を一括編集',exact:true}).click();
  let eventDialog=page.locator('dialog[open]');await eventDialog.getByRole('checkbox',{name:'イベント 1',exact:true}).check();
  await eventDialog.getByRole('checkbox',{name:'章名を変更',exact:true}).check();
  await eventDialog.getByRole('textbox',{name:'章名',exact:true}).fill('一括分類テスト');
  await eventDialog.getByRole('button',{name:'分類を一括変更',exact:true}).click();
  assert.deepEqual(await eventExport(),[{...eventBefore[0],chapter:'一括分類テスト'},...eventBefore.slice(1)]);
  await page.locator('#globalUndo').click();assert.deepEqual(await eventExport(),eventBefore);
  await page.getByRole('button',{name:'全イベントの総合検査',exact:true}).click();
  const audit=page.locator('dialog[open]');
  await audit.waitFor();
  assert.match(await audit.textContent(),/問題 0件/);
  await audit.getByRole('button',{name:'閉じる',exact:true}).click();
 }
 async function startEvent(text){
  await page.locator('.worklist button').filter({hasText:text}).first().click();
  await page.getByRole('button',{name:'▶ このイベントだけ試遊（保存しない）',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#play')?.textContent==='編集に戻る');
 }
 async function stopEvent(){
  await page.locator('#play').click();
  await page.waitForFunction(()=>document.querySelector('#play')?.textContent==='テストプレイ');
  assert.deepEqual(errors,[]);
 }
 async function espSmoke(){
  await page.locator('#dataExchange').click();
  await page.locator('dialog[open]').getByRole('button',{name:'ESP32互換性検査（試験）',exact:true}).click();
  const d=page.locator('dialog[open]');
  assert.match(await d.textContent(),/実機ランタイム未実装/);
  const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:'互換性レポートJSON出力',exact:true}).click()]);
  const report=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(report.runtimeReady,false);assert.equal(report.hardwareVerified,false);assert.ok(report.mapCount>0);assert.ok(report.sdotCount>0);
  console.log('ESP draft audit',report.project,report.mapCount,report.sdotCount,report.issues.length);
  await d.getByRole('button',{name:'閉じる',exact:true}).click();
  const [mapExport]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const project=JSON.parse(await readFile(await mapExport.path(),'utf8'));
  const result=await page.evaluate(async p=>{const {encodeMaps,mapRecord,mapBlocked}=await import('/dotgp-maps.js');const {blockedPixel}=await import('/pixel-tools.js');const bytes=encodeMaps(p.world.maps);return {size:bytes.length,count:p.world.maps.length,match:p.world.maps.every((m,i)=>{let rec=mapRecord(bytes,i);return rec.tiles.every((v,j)=>v===m.map.tiles[j])&&[[0,0],[8,14],[100,100],[479,319]].every(([x,y])=>mapBlocked(rec,x,y)===blockedPixel(m,x,y))})}},project);
  assert.equal(result.size,8+19804*result.count);assert.ok(result.match);assert.equal(result.count,report.mapCount);
  const start=await page.evaluate(async p=>{const {encodeMaps,mapRecord,encodeStart,readStart}=await import('/dotgp-maps.js');let bytes=encodeMaps(p.world.maps);return {start:readStart(encodeStart(p.world),bytes),modes:p.world.maps.every((m,i)=>{let r=mapRecord(bytes,i);return ['freeMovement','pixelSweep','pixelDetour','npcYield'].every(k=>r[k]===(m[k]===true))})}},project);assert.equal(start.start.x,project.world.start?.x??15);assert.equal(start.start.y,project.world.start?.y??10);assert.ok(start.modes);
  const portals=await page.evaluate(async p=>{const {encodePortals,readPortals}=await import('/dotgp-portals.js');let q=encodePortals(p.world.maps),rows=readPortals(q.data,q.flags,p.world.maps.length),expected=p.world.maps.flatMap((m,i)=>(m.portals||[]).map(v=>({map:i,x:v.x,y:v.y,to:p.world.maps.findIndex(a=>a.id===v.to),tx:v.tx,ty:v.ty,requires:v.requires||''})));return {count:rows.length,match:JSON.stringify(rows)===JSON.stringify(expected)}},project);assert.ok(portals.match);assert.ok(portals.count>0);
  const visualRefs=await page.evaluate(async p=>{const {encodeMapImages,mapImages}=await import('/dotgp-map-images.js');let data=encodeMapImages(p.world.maps,p.rpg.assets);return p.world.maps.every((m,i)=>{let row=mapImages(data,i,p.world.maps.length,p.rpg.assets.length);return ['background','foreground','battle'].every(k=>row[k]===(m[k]?p.rpg.assets.findIndex(a=>a.id===m[k]):null))})},project);assert.ok(visualRefs);
  const actorReport=await page.evaluate(async p=>{const {packDotgpDraft,readDotgp}=await import('/dotgp-format.js');const {readInitialActors}=await import('/dotgp-actors.js');let sec=readDotgp(packDotgpDraft(p));return p.world.maps.map((m,i)=>readInitialActors(sec.get('ACTR'),i,sec.get('AIDX'),sec.get('IMAG').length))},project);
  assert.equal(actorReport.length,project.world.maps.length);assert.ok(actorReport.some(r=>r.actors.length>0));assert.ok(actorReport.every(r=>r.actors.length<=64));
  console.log('Initial visual actor records',actorReport.reduce((n,r)=>n+r.actors.length,0),'omitted',actorReport.reduce((n,r)=>n+r.omitted,0));
  console.log('Both-sample map encoding: '+result.count+' maps, '+result.size+' bytes');
  await page.locator('#cydExport').click();
  assert.match(await d.textContent(),/ESP32-2432S028/);
  assert.match(await d.textContent(),/RPG全編はまだ実行できません/);
  const layoutSummary=d.locator('summary').filter({hasText:'表示モードの確認（配置試験）'});if(!(await layoutSummary.evaluate(el=>el.parentElement.open)))await layoutSummary.click();
  const display=d.locator('.cyd-layout-preview');assert.equal(await display.getAttribute('data-mode'),'touch');
  await d.getByRole('combobox',{name:'表示モード',exact:true}).selectOption('full');assert.equal(await display.getAttribute('data-mode'),'full');
  await d.getByRole('combobox',{name:'表示モード',exact:true}).selectOption('touch');assert.equal(await display.getAttribute('data-mode'),'touch');
  await display.click({position:{x:45*(await display.boundingBox()).width/320,y:176*(await display.boundingBox()).height/240}});
  assert.match(await layoutSummary.evaluate(el=>el.parentElement.textContent),/座標 \d+, \d+ \/ UP/);

  const [cydAudit]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:'機器・出力検査レポートJSON',exact:true}).click()]);
  const cyd=JSON.parse(await readFile(await cydAudit.path(),'utf8'));assert.equal(cyd.runtimeReady,false);assert.equal(cyd.mapCount,report.mapCount);assert.match(cyd.sdPath,/^\/games\/[A-Za-z0-9_-]+\.dotgp$/);
  const exportButton=d.getByRole('button',{name:'実機SD検査用 dotGP をダウンロード',exact:true});
  if(cyd.canExport){const [game]=await Promise.all([page.waitForEvent('download'),exportButton.click()]);const bytes=await readFile(await game.path());assert.equal(bytes.subarray(0,4).toString(),'R3P1');assert.equal(bytes.readUInt32LE(4),bytes.length);assert.equal(game.suggestedFilename(),cyd.fileName);let n=bytes.readUInt32LE(8),layr=null;for(let i=0;i<n;i++){let o=12+16*i;if(bytes.subarray(o,o+4).toString()==='LAYR')layr=bytes.subarray(bytes.readUInt32LE(o+4),bytes.readUInt32LE(o+4)+bytes.readUInt32LE(o+8))}assert.ok(layr);assert.equal(layr.readUInt32LE(0),cyd.mapCount);assert.equal(layr.length,8+768000*cyd.mapCount);assert.ok(layr.subarray(8,307208).some(v=>v!==0));console.log('Static layers exported',cyd.mapCount,layr.length)}else{assert.ok(await exportButton.isDisabled());console.log('CYD sample export blocked by audit errors',cyd.issues.filter(i=>i.kind==='error'))}
  await d.getByRole('button',{name:'閉じる',exact:true}).click();

 }
 async function debugSmoke(){
  const saved=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('studio3-game-')).map(k=>[k,localStorage.getItem(k)]));
  await page.locator('#play').click();
  await page.locator('#debugToggle').click();
  const panel=page.locator('#debugPanel');
  assert.ok(await panel.isVisible());
  const option=await page.locator('#debugSymbol option').filter({hasText:/^flag /}).first().getAttribute('value');
  await page.locator('#debugSymbol').selectOption(option);
  await page.locator('#debugValue').fill('true');
  await page.locator('#debugApply').click();
  assert.match(await page.locator('#debugSummary').textContent(),/保存禁止/);
  assert.ok((await page.locator('#debugValues').textContent()).includes(option.replace(':',' ')+' = true'));
  assert.match(await page.locator('#debugLog').textContent(),/手動変更/);
  const vars=page.locator('#debugSymbol option').filter({hasText:/^variable /});
  assert.ok(await vars.count());
  const variable=await vars.first().getAttribute('value');
  await page.locator('#debugSymbol').selectOption(variable);
  await page.locator('#debugValue').fill('37');
  await page.locator('#debugApply').click();
  assert.ok((await page.locator('#debugValues').textContent()).includes(variable.replace(':',' ')+' = 37'));
  const [log]=await Promise.all([page.waitForEvent('download'),page.locator('#debugExport').click()]);
  assert.match(await readFile(await log.path(),'utf8'),/手動変更.*37/);
  await page.locator('#debugOverlay').check();
  await page.locator('#debugClear').click();
  assert.equal(await page.locator('#debugLog').textContent(),'');

  await page.locator('#play').click();
  assert.ok(!(await panel.isVisible()));
  await page.locator('#play').click();
  await page.locator('#debugToggle').click();
  assert.ok((await page.locator('#debugValues').textContent()).includes(option.replace(':',' ')+' = false'));
  assert.match(await page.locator('#debugSummary').textContent(),/通常試遊/);
  assert.ok((await page.locator('#debugValues').textContent()).includes(variable.replace(':',' ')+' = 0'));
  assert.equal(await page.locator('#debugOverlay').isChecked(),false);
  await page.locator('#play').click();
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('studio3-game-')).map(k=>[k,localStorage.getItem(k)])),saved);
  assert.deepEqual(errors,[]);
  console.log('Debug: watch, isolated flag edit, reset and unchanged game saves');
 }
 async function sampleStorySmoke(kind){
  const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);const project=JSON.parse(await readFile(await d.path(),'utf8'));
  const replay=await page.evaluate(async ({project,kind})=>{const {replaySampleGates}=await import('/sample-adventure.js');return replaySampleGates(project,kind)},{project,kind});
  assert.ok(replay.ending);assert.equal(replay.steps.length,kind==='time'?6:9);assert.equal(replay.party,kind==='time'?3:4);assert.ok(replay.steps.some(s=>s.battles));console.log('Sample static story gates',kind,JSON.stringify(replay));
  const campaign=await page.evaluate(async ({project,kind})=>{const {replaySampleCampaign}=await import('/sample-adventure.js');return replaySampleCampaign(project,kind)},{project,kind});
  assert.equal(campaign.steps.length,kind==='time'?6:9);assert.equal(campaign.party,kind==='time'?3:4);assert.ok(campaign.ending);assert.ok(campaign.bestiary.some(a=>a.defeated>0));assert.equal(project.rpg.sampleQuality,1);assert.ok(project.rpg.actors[0].startGear);assert.ok(project.rpg.skills.some(a=>a.kind==='revive'));console.log('Sample continuous combat campaign',kind,JSON.stringify(campaign));

 }
 async function battleSmoke(){
  await page.locator('[data-mode="database"]').click();
  await page.locator('.worktabs').getByRole('button',{name:'魔法・特技',exact:true}).click();
  await page.locator('.worklist button').filter({hasText:'毒の刃'}).click();
  assert.ok(await page.getByText('命中時の状態異常',{exact:true}).count());
  await page.locator('.worktabs').getByRole('button',{name:'敵',exact:true}).click();
  const saved=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('studio3-game-')).map(k=>[k,localStorage.getItem(k)]));
  await page.getByRole('button',{name:'▶ この敵と戦闘試遊（保存しない）',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#play')?.textContent==='編集に戻る');
  const reset=()=>page.evaluate(()=>{window.battleSmokeText=[]});
  const seen=(part)=>page.waitForFunction(p=>window.battleSmokeText.some(t=>t.includes(p)),part,{timeout:10000});
  await reset();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('z');
  await seen('魔法・特技');
  await page.keyboard.press('ArrowDown'); // 火炎
  await page.keyboard.press('ArrowDown'); // 癒しの光 (氷結はLv2)
  await reset();
  await page.keyboard.press('z');
  await seen('対象：癒しの光');
  await page.keyboard.press('x'); // cancel target, not action
  await seen('魔法・特技');
  await page.keyboard.press('z');
  await seen('対象：癒しの光');
  await reset();
  await page.keyboard.press('z');
  await seen('癒しの光');
  await page.locator('#debugToggle').click();
  await page.waitForFunction(()=>document.querySelector('#debugLog')?.textContent.includes('戦闘計算')&&document.querySelector('#debugLog')?.textContent.includes('癒しの光'));
  assert.match(await page.locator('#debugLog').textContent(),/"kind":"heal"/);
  await stopEvent();
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('studio3-game-')).map(k=>[k,localStorage.getItem(k)])),saved);
  console.log('Battle: skill editor, target selection/cancel, spell execution and save isolation passed');
 }
 async function uiSmoke(){
  await page.locator('#editorLayout').click();
  assert.equal(await page.locator('body').getAttribute('data-editor-layout'),'wide');
  await page.locator('#editorLayout').click();
  await page.locator('#editorLayout').click();
  await page.locator('[data-mode="ui"]').click();
  await page.locator('#tools select').first().selectOption('save');
  const summary=page.locator('#inspector summary').filter({hasText:'見出し付きウィンドウ'});
  if(!(await summary.evaluate(el=>el.parentElement.open)))await summary.click();
  await page.getByRole('button',{name:'この画面に配置',exact:true}).click();
  assert.ok(await page.getByText('選択 2件',{exact:true}).count());
  await page.getByRole('button',{name:'左揃え',exact:true}).click();
  await page.keyboard.press('ArrowRight');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const project=JSON.parse(await readFile(await download.path(),'utf8'));
  const nodes=project.screens.save;
  assert.equal(nodes.length,2);
  assert.equal(nodes[0].x,nodes[1].x);
  assert.equal(nodes[0].x,9);
  assert.ok(nodes[0].uiGroup&&nodes[0].uiGroup===nodes[1].uiGroup);
  await page.getByRole('button',{name:'グループ解除',exact:true}).click();
  await page.getByRole('button',{name:'全選択',exact:true}).click();
  await page.getByRole('button',{name:'グループ化',exact:true}).click();
  assert.ok(await page.getByText('選択 2件',{exact:true}).count());
  assert.deepEqual(errors,[]);
  console.log('UI: panel layout, common part insertion, alignment, keyboard nudge, export and grouping');
 }
 async function undoSmoke(){
  await page.locator('[data-mode="database"]').click();
  await page.locator('.worktabs').getByRole('button',{name:'敵',exact:true}).click();
  const name=page.locator('.workdetail label').filter({hasText:/^名前/}).locator('input').first();
  const old=await name.inputValue();
  await name.fill('Undo検査用');
  await page.locator('#globalUndo').click();
  assert.equal(await name.inputValue(),old);
  await page.locator('#globalRedo').click();
  assert.equal(await name.inputValue(),'Undo検査用');
  await page.locator('#globalUndo').click();
  assert.equal(await name.inputValue(),old);
  assert.deepEqual(errors,[]);
 }
 async function productionSmoke(){
  const dialog=page.locator('dialog[open]');
  const close=()=>dialog.getByRole('button',{name:'閉じる',exact:true}).click();
  await page.locator('[data-mode="database"]').click();
  await page.getByRole('button',{name:'敵グループ・戦闘試算',exact:true}).click();
  await dialog.getByRole('button',{name:'＋ 敵を追加',exact:true}).click();
  assert.equal(await dialog.getByRole('button',{name:'外す',exact:true}).count(),2);
  await dialog.getByRole('button',{name:'6条件で戦闘試算',exact:true}).click();
  assert.match(await dialog.textContent(),/勝利 [0-6]\/6 条件/);
  assert.match(await dialog.textContent(),/Lv3/);
  await close();
  await page.locator('[data-mode="scenario"]').click();
  await page.getByRole('button',{name:'全文検索・置換',exact:true}).click();
  await dialog.locator('label').filter({hasText:'検索文字列'}).locator('input').fill('旅');
  await dialog.getByRole('button',{name:'検索',exact:true}).click();
  assert.match(await dialog.textContent(),/[1-9][0-9]*件（項目数）/);
  await close();
  await page.getByRole('button',{name:'フラグ・変数一覧',exact:true}).click();
  assert.match(await dialog.textContent(),/読取/);
  await close();
  await page.getByRole('button',{name:'章・場面で表示',exact:true}).click();
  assert.ok(await page.locator('.story-chapter').count());
  assert.ok(await page.locator('.story-scene').count());
  await page.locator('.story-scene button').first().click();
  const [beforeTemplate]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const beforeEvent=JSON.parse(await readFile(await beforeTemplate.path(),'utf8')).rpg.eventRules;
  await page.getByRole('button',{name:'演出テンプレートを追加',exact:true}).first().click();
  await dialog.getByRole('button',{name:'末尾に追加（Undo可）',exact:true}).click();
  const [afterTemplate]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const afterEvent=JSON.parse(await readFile(await afterTemplate.path(),'utf8')).rpg.eventRules;
  assert.ok(afterEvent.some((e,i)=>JSON.stringify(e)!==JSON.stringify(beforeEvent[i])&&e.commands.at(-1).type==='wait'));
  await page.locator('#globalUndo').click();
  const [undoneTemplate]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.deepEqual(JSON.parse(await readFile(await undoneTemplate.path(),'utf8')).rpg.eventRules,beforeEvent);
  await page.getByRole('button',{name:'一覧表示へ',exact:true}).click();
  await page.getByRole('button',{name:'座標をプレビューして選択',exact:true}).click();
  const picker=dialog.locator('.map-point-picker');
  assert.ok(await picker.isVisible());
  const status=await dialog.textContent();
  await picker.press('ArrowRight');
  await picker.press('ArrowDown');
  assert.match(await dialog.textContent(),/X:\d+ Y:\d+/);
  await dialog.getByRole('button',{name:'この座標に設定（Undo可）',exact:true}).click();
  await page.locator('#globalUndo').click();
  const [undoPosition]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.deepEqual(JSON.parse(await readFile(await undoPosition.path(),'utf8')).rpg.eventRules,beforeEvent);
  await page.getByRole('button',{name:'マップで移動ルートを作成',exact:true}).first().click();
  assert.ok(await dialog.locator('.event-route-picker').isVisible());
  assert.ok(await dialog.getByRole('button',{name:'移動命令を末尾に追加（Undo可）',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'開始地点を選び直す',exact:true}).click();
  await close();
  const [routeCancel]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.deepEqual(JSON.parse(await readFile(await routeCancel.path(),'utf8')).rpg.eventRules,beforeEvent);



  await page.locator('[data-mode="map"]').click();
  await page.getByRole('button',{name:'全体表示',exact:true}).click();
  const canvas=page.locator('#mapOverview');
  await page.getByRole('button',{name:'100%に戻す',exact:true}).click();
  const width=await canvas.evaluate(e=>e.getBoundingClientRect().width);
  await page.locator('#tools').getByRole('button',{name:'＋',exact:true}).click();
  assert.ok(await canvas.evaluate(e=>e.getBoundingClientRect().width)>width*1.2);
  await page.getByRole('button',{name:'拡大・移動モード',exact:true}).click();
  assert.equal(await page.locator('#overviewScroll').getAttribute('data-zoom-mode'),'true');
  await page.getByRole('button',{name:'拡大操作を終了',exact:true}).click();
  await page.getByRole('button',{name:'100%に戻す',exact:true}).click();
  await page.getByRole('button',{name:'部分表示',exact:true}).click();
  const [originalDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const original=JSON.parse(await readFile(await originalDownload.path(),'utf8'));
  await page.locator('#dataExchange').click();
  const [download]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'全作品ZIP出力',exact:true}).click()]);
  const zip=await readFile(await download.path());
  const source=await readFile(new URL('../public/data-exchange.js',import.meta.url),'utf8');
  const {zipProject}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  assert.equal(JSON.parse(Buffer.from(zipProject(zip)).toString('utf8')).name,original.name);
  const e=original.rpg.enemies[0],patch={format:'STUDIO3-PARTIAL1',table:'enemies',rows:[{index:0,name:e.name,values:{hp:e.hp+1}}]};
  await dialog.locator('input[type=file]').setInputFiles({name:'test.partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(patch))});
  await dialog.getByRole('button',{name:'部分取り込みを適用（Undo可）',exact:true}).click();
  const [modifiedDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.equal(JSON.parse(await readFile(await modifiedDownload.path(),'utf8')).rpg.enemies[0].hp,e.hp+1);
  await page.locator('#globalUndo').click();
  const [restoredDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.equal(JSON.parse(await readFile(await restoredDownload.path(),'utf8')).rpg.enemies[0].hp,e.hp);
  // Real UI import: source file is an independent project snapshot; add one map,
  // verify all original data and collision safety, and Undo.
  if(original.name.startsWith('時の欠片')){
   const exportProject=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
   const before=await exportProject(),sourceProject=structuredClone(before);sourceProject.name='部分移植検査用';
   const old=sourceProject.world.maps[0],id='transfer-smoke-map';
   await page.locator('#dataExchange').click();
   await dialog.getByRole('button',{name:'別作品から部分移植',exact:true}).click();
   await dialog.getByLabel('移植元作品JSON',{exact:true}).setInputFiles({name:'source.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sourceProject))});
   await dialog.getByLabel('新しいマップID',{exact:true}).fill(id);
   await dialog.getByRole('button',{name:'移植内容を確認',exact:true}).click();
   await dialog.getByRole('button',{name:'移植を適用（Undo可）',exact:true}).click();
   const after=await exportProject(),added=after.world.maps.find(m=>m.id===id);
   assert.ok(added);assert.deepEqual(added.map,old.map);assert.deepEqual(added.pixelCollision||{},old.pixelCollision||{});
   assert.ok(added.portals.every(p=>p.to===id&&!p.requires));assert.equal(added.mobs.length,0);
   assert.deepEqual(after.world.maps.slice(0,-1),before.world.maps);assert.deepEqual(after.rpg.eventRules,before.rpg.eventRules);
   await page.locator('#globalUndo').click();let restored=await exportProject();assert.deepEqual(restored.world.maps,before.world.maps);assert.deepEqual(restored.rpg.assets,before.rpg.assets);
   // Conflicting asset metadata must be rejected rather than replace the target.
   let bad=structuredClone(before),asset=bad.rpg.assets.find(a=>a.dot&&!a.mapRef);assert.ok(asset);asset.name+='（別素材）';
   await page.locator('#dataExchange').click();await dialog.getByRole('button',{name:'別作品から部分移植',exact:true}).click();
   await dialog.getByLabel('移植元作品JSON',{exact:true}).setInputFiles({name:'conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
   await dialog.getByLabel('移植対象',{exact:true}).selectOption('asset');await dialog.getByLabel('元素材',{exact:true}).selectOption(asset.id);
   await dialog.getByRole('button',{name:'移植内容を確認',exact:true}).click();
   assert.match(await dialog.textContent(),/同じIDの異なる素材/);assert.equal(await dialog.getByRole('button',{name:'移植を適用（Undo可）',exact:true}).count(),0);
   await close();assert.deepEqual((await exportProject()).rpg.assets,before.rpg.assets);
   // Reordered database in independent source; actual event UI remaps only used rows.
   const sourceEvent=structuredClone(before),enemy=sourceEvent.rpg.enemies.at(-1);
   sourceEvent.rpg.enemies=[enemy,...sourceEvent.rpg.enemies.slice(0,-1)];
   sourceEvent.rpg.eventRules.push({map:sourceEvent.world.maps[0].id,x:1,y:1,text:'移植戦闘テスト',enemy:0});
   const dest=before.world.maps[0],pos=await page.evaluate(async ({p,m})=>{const {tileFootClear}=await import('/pixel-tools.js');const {projectRoutePoints}=await import('/route-navigation.js');let occupied=new Set(projectRoutePoints(p,m).map(q=>q.x+','+q.y));for(let y=1;y<19;y++)for(let x=1;x<29;x++)if(!occupied.has(x+','+y)&&tileFootClear(m,x,y))return {x,y};return null},{p:before,m:dest});assert.ok(pos);
   await page.locator('#dataExchange').click();await dialog.getByRole('button',{name:'別作品から部分移植',exact:true}).click();
   await dialog.getByLabel('移植元作品JSON',{exact:true}).setInputFiles({name:'reordered.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sourceEvent))});
   await dialog.getByLabel('移植対象',{exact:true}).selectOption('event');
   await dialog.getByLabel('元イベント',{exact:true}).selectOption(String(sourceEvent.rpg.eventRules.length-1));
   await dialog.getByLabel('イベント配置先',{exact:true}).selectOption(dest.id);
   await dialog.getByLabel('配置X',{exact:true}).fill(String(pos.x));await dialog.getByLabel('配置Y',{exact:true}).fill(String(pos.y));
   await dialog.getByRole('button',{name:'移植内容を確認',exact:true}).click();
   await dialog.getByRole('button',{name:'移植を適用（Undo可）',exact:true}).click();
   let eventAfter=await exportProject();assert.equal(eventAfter.rpg.eventRules.at(-1).enemy,before.rpg.enemies.length-1);assert.deepEqual(eventAfter.rpg.enemies,before.rpg.enemies);assert.deepEqual(eventAfter.rpg.eventRules.slice(0,-1),before.rpg.eventRules);
   await page.locator('#globalUndo').click();assert.deepEqual((await exportProject()).rpg.eventRules,before.rpg.eventRules);
   // Full ZIP round trip from this exact edited project, not just extracting project.json.
   await page.locator('#dataExchange').click();
   const [backup]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'全作品ZIP出力',exact:true}).click()]);
   await dialog.locator('input[type=file]').setInputFiles({name:'backup.zip',mimeType:'application/zip',buffer:await readFile(await backup.path())});
   await dialog.getByRole('button',{name:'ZIPから作品全体を復元（Undo可）',exact:true}).click();
   const restoredZip=await exportProject();assert.deepEqual(restoredZip.world.maps,before.world.maps);assert.deepEqual(restoredZip.rpg.eventRules,before.rpg.eventRules);assert.deepEqual(restoredZip.rpg.assets,before.rpg.assets);
   console.log('Component compatibility: real ordinal remap and complete ZIP restore passed');

   console.log('Component transfer browser: new map, unchanged original, Undo, conflict refusal');
  }

  assert.deepEqual(errors,[]);
  console.log('Production: formations, scenario search, symbols, zoom, ZIP export, partial import and Undo');
 }
 async function recoverySmoke(checkAuto=false){
  const dialog=page.locator('dialog[open]');
  await page.locator('#save').click();
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('履歴')&&document.querySelector('#status')?.textContent.includes('保存'));
  const [originalDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const original=JSON.parse(await readFile(await originalDownload.path(),'utf8'));
  const manual=await page.evaluate(async()=>{
   const {openRecovery,listRecovery}=await import('/project-recovery.js');const db=await openRecovery();
   try{return (await listRecovery(db)).find(r=>r.kind==='manual')}finally{db.close()}
  });
  assert.equal(manual.name,original.name);
  await page.locator('[data-mode="database"]').click();
  await page.locator('.worktabs').getByRole('button',{name:'敵',exact:true}).click();
  const name=page.locator('.workdetail label').filter({hasText:/^名前/}).locator('input').first();
  const old=await name.inputValue();
  await name.fill('復元検査用');
  if(checkAuto){
   await page.waitForFunction(async()=>{
    const {openRecovery,listRecovery,loadRecovery}=await import('/project-recovery.js');const db=await openRecovery();
    try{for(let row of await listRecovery(db))if(row.kind==='auto'&&JSON.parse(await loadRecovery(db,row.id)).rpg.enemies.some(e=>e.name==='復元検査用'))return true;return false}finally{db.close()}
   },null,{timeout:30000,polling:1000});
  }
  await page.locator('#recovery').click();
  const row=dialog.locator('[data-recovery-id="'+manual.id+'"]');
  await row.getByRole('button',{name:'この世代を復元',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('履歴から復元しました'));
  const [restored]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const restoredProject=JSON.parse(await readFile(await restored.path(),'utf8'));
  assert.equal(restoredProject.name,original.name);
  assert.deepEqual(restoredProject.rpg.enemies.map(e=>e.name),original.rpg.enemies.map(e=>e.name));
  await page.locator('#globalUndo').click();
  const [undone]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  assert.ok(JSON.parse(await readFile(await undone.path(),'utf8')).rpg.enemies.some(e=>e.name==='復元検査用'));
  await page.locator('#globalRedo').click();
  assert.deepEqual(errors,[]);
  console.log('Recovery: '+original.name+' manual IndexedDB snapshot, restore and Undo/Redo'+(checkAuto?' and 15-second autosave':''));
 }
 const retained=await page.evaluate(async()=>{
  const {openRecovery,listRecovery,loadRecovery,putRecovery,snapshotMetadata}=await import('/project-recovery.js');const db=await openRecovery('studio3-recovery-smoke');
  try{for(let i=0;i<6;i++){const json=JSON.stringify({i});await putRecovery(db,snapshotMetadata(json,'test','manual','test-'+i,i+1),json)}const rows=await listRecovery(db);return {ids:rows.map(r=>r.id),last:JSON.parse(await loadRecovery(db,'test-5')).i}}finally{db.close()}
 });
 assert.deepEqual(retained.ids,['test-5','test-4','test-3','test-2','test-1']);assert.equal(retained.last,5);
 await load('demo');
 await sampleStorySmoke('time');
 // Actual editor settings must flow into a new game, not just the domain module.
 await page.locator('[data-mode="database"]').click();
 const projectExport=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);return JSON.parse(await readFile(await d.path(),'utf8'))};
 const initialProject=await projectExport();
 await page.getByRole('button',{name:'初期所持金・所持品・装備',exact:true}).click();
 let initialDialog=page.locator('dialog[open]');
 await initialDialog.getByRole('spinbutton',{name:'初期所持金',exact:true}).fill('123');
 await initialDialog.getByRole('button',{name:'初期設定を適用',exact:true}).click();
 assert.equal((await projectExport()).rpg.startGold,123);
 await page.getByRole('button',{name:'冒険の目的・図鑑・HUD',exact:true}).click();
 let journalDialog=page.locator('dialog[open]');
 await journalDialog.getByLabel('冒険記録（SELECT）',{exact:true}).selectOption('on');
 await journalDialog.getByLabel('歩行HUD',{exact:true}).selectOption('on');
 await journalDialog.getByRole('button',{name:'＋ 目的を追加',exact:true}).click();
 await journalDialog.getByRole('textbox',{name:'目的の文章',exact:true}).last().fill('検査用の目的');
 await journalDialog.getByRole('textbox',{name:'完了フラグ',exact:true}).last().fill('test_journal_done');
 await journalDialog.getByRole('button',{name:'冒険設定を適用',exact:true}).click();
 let configured=await projectExport();assert.equal(configured.rpg.journalEnabled,true);assert.equal(configured.world.adventureHud,true);assert.equal(configured.rpg.objectives.at(-1).text,'検査用の目的');
 await page.locator('#play').click();
 await page.evaluate(()=>{window.battleSmokeText=[]});
 await page.keyboard.press('z');
 await page.waitForFunction(()=>window.battleSmokeText.some(t=>t.includes('123G'))&&window.battleSmokeText.some(t=>t.includes('大時計の異変を調べる')),{},{timeout:15000});
 await page.waitForTimeout(Math.min(2000,(configured.world.fadeMs||0)+200));
 await page.locator('#pad').getByRole('button',{name:'SELECT',exact:true}).click();
 await page.waitForFunction(()=>window.battleSmokeText.some(t=>t==='冒険記録'),{},{timeout:10000});
 await page.keyboard.press('z');
 await page.waitForFunction(()=>window.battleSmokeText.some(t=>t.includes('未 大時計の異変を調べる')),{},{timeout:10000});
 await page.keyboard.press('x');await page.keyboard.press('ArrowDown');await page.keyboard.press('z');
 await page.waitForFunction(()=>window.battleSmokeText.some(t=>t.includes('？？？')),{},{timeout:10000});
 await stopEvent();
 await page.locator('#globalUndo').click();await page.locator('#globalUndo').click();
 let restoredInitial=await projectExport();
 assert.equal(restoredInitial.rpg.startGold,initialProject.rpg.startGold);
 assert.deepEqual(restoredInitial.rpg.startItems,initialProject.rpg.startItems);
 assert.equal(restoredInitial.rpg.journalEnabled,initialProject.rpg.journalEnabled);
 assert.deepEqual(restoredInitial.rpg.objectives,initialProject.rpg.objectives);
 assert.equal(restoredInitial.world.adventureHud,initialProject.world.adventureHud);
 await page.locator('[data-mode="scenario"]').click();
 console.log('RPG initial settings, real HUD/journal, and project Undo passed');
 await startEvent('大時計が止まった');
 await page.waitForTimeout(1800);
 await page.keyboard.press('z');
 await page.waitForTimeout(100);
 await page.keyboard.press('z');
 await page.waitForTimeout(100);
 await stopEvent();
 console.log('Time sample: load, static audit, isolated opening test started and stopped');
 await espSmoke();
 await debugSmoke();
 await battleSmoke();
 await uiSmoke();
 await undoSmoke();
 await productionSmoke();
 await recoverySmoke(true);
 await load('heroClassic');
 await sampleStorySmoke('hero');
 await startEvent('父さんの剣');
 const expected=await page.evaluate(async()=>{
  const {installHeroOpening}=await import('/hero-opening.js');
  const {decodeDot}=await import('/sdot.js');
  const data=await installHeroOpening({assets:[]});const pix=decodeDot(data.assets[0].dot);
  return [[30,20],[100,40],[190,80]].map(([x,y])=>[x,y,...pix.slice((y*240+x)*4,(y*240+x)*4+4)]);
 });
 await page.waitForFunction(points=>{const g=document.querySelector('#c')?.getContext('2d');return !!g&&points.every(([x,y,...rgba])=>Array.from(g.getImageData(x,y,1,1).data).every((v,i)=>v===rgba[i]))},expected,{timeout:20000});
 console.log('Hero sample: generated opening image rendered on actual canvas');
 await page.keyboard.press('z');
 await page.waitForTimeout(1800);
 await stopEvent();
 console.log('Hero sample: load, static audit, isolated prologue test started and stopped');
 await espSmoke();
 await debugSmoke();
 await battleSmoke();
 await uiSmoke();
 await undoSmoke();
 await productionSmoke();
 await recoverySmoke();
}finally{await browser.close()}
