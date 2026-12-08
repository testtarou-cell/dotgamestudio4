import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const {chromium}=await import(process.env.STUDIO4_PLAYWRIGHT || "playwright");
const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
const hook=(await readFile(new URL("./campaign-probe.js",import.meta.url),"utf8"))+"\nwindow.__ferryDialogue=()=>({dialog,dialogRest,portrait});";
const root="http://127.0.0.1:8765/";
const browser=await chromium.launch({headless:true,executablePath:process.env.STUDIO4_BROWSER});
try {
 const page=await browser.newPage({viewport:{width:1330,height:850}});
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 page.on("dialog",d=>d.accept());
 await page.route(root,r=>r.fulfill({contentType:"text/html;charset=utf-8",body:html.replace("</script></html>",hook+"\n</script></html>")}));
 await page.goto(root,{waitUntil:"networkidle"});
 await page.locator("#ferryman").click();
 await page.waitForFunction(()=>/短編見本/.test(document.querySelector("#status").textContent));
 assert.match(await page.locator("#status").textContent(),/読み込みました/);
 await page.locator("#cydExport").click();
 const dialog=page.locator("dialog[open]");
 await dialog.locator('input[type="text"]').fill("ferryman");
 const downloadEvent=page.waitForEvent("download");
 await dialog.getByRole("button",{name:"実機SD検査用 dotGP をダウンロード"}).click();
 const download=await downloadEvent;
 assert.equal(download.suggestedFilename(),"ferryman.dotgp");
 const bytes=await readFile(await download.path());
 assert.equal(bytes.subarray(0,4).toString(),"R3P1");
 assert.ok(bytes.includes(Buffer.from("LAYR"))&&bytes.includes(Buffer.from("ACTR")));
 if(process.env.STUDIO4_SCREENSHOTS) await download.saveAs(process.env.STUDIO4_SCREENSHOTS+"/ferryman.dotgp");
 console.log("Ferryman dotGP:",bytes.length,"bytes");
 await page.keyboard.press("Escape");

 const read=()=>page.evaluate(()=>window.__campaignProbe());
 const press=async key=>{
  await page.keyboard.press(key);
  await page.waitForFunction(()=>!window.__campaignProbe().busy);
 };
 const shot=async name=>{
  if(process.env.STUDIO4_SCREENSHOTS)await page.locator("#c").screenshot({path:process.env.STUDIO4_SCREENSHOTS+"/"+name+".png"});
 };
 await page.locator("#play").click();
 assert.equal((await read()).phase,"title");
 await shot("studio4-ferryman-title");
 await press("z");
 await shot("studio4-ferryman-field");
 const goals=["ferry_departed","ferry_signal","ferry_shadow","ferry_bridge_scene","ferry_workshop_seen","ferry_dawn"];
 let battle=false, dialogue=false, saved=false, camera=false;
 for(let i=0;i<120;i++){
  const state=await read();
  if(state.phase==="ending")break;
  if(state.phase==="sequence"&&state.waiting==="camera"){
   camera=true;
   await page.waitForFunction(()=>window.__campaignProbe().waiting!=="camera");
   continue;
  }
  if(state.phase==="dialog"||state.phase==="scene"||state.phase==="sequence"){
   if(!dialogue){
    await shot("studio4-ferryman-dialogue");
    const first=await page.evaluate(()=>window.__ferryDialogue());
    assert.equal(first.dialog.split("\n").length,2);
    assert.ok(first.dialogRest&&first.portrait);
    await press("z");
    const second=await page.evaluate(()=>window.__ferryDialogue());
    assert.ok(second.dialog.startsWith("まず"));
    assert.equal(second.dialog.split("\n").length,2);
    await shot("studio4-ferryman-dialogue-page2");
    dialogue=true;
   }
   await press("z");continue;
  }
  if(state.phase==="battle"){
   if(!battle){
    await shot("studio4-ferryman-battle");
    const readEnemy=()=>page.locator("#c").evaluate(canvas=>
      [...canvas.getContext("2d").getImageData(137,42,48,48).data].join(","));
    const still=await readEnemy();
    await page.waitForFunction(first=>[...document.querySelector("#c").getContext("2d")
      .getImageData(137,42,48,48).data].join(",")!==first,still,{timeout:2500});
    battle=true;
   }
   const key=await page.evaluate(()=>window.__campaignBattleKey());
   assert.ok(key);await press(key);continue;
  }
  assert.equal(state.phase,"walk",JSON.stringify(state));
  if(state.flags.ferry_departed&&!saved){
   const before=await page.evaluate(()=>window.__campaignProgress());
   await press("Enter");
   const select=async (kind,action)=>{
    const menu=await page.evaluate(()=>window.__campaignMenu());
    const at=menu[kind].indexOf(action);
    assert.ok(at>=0);
    for(let j=0;j<(at-menu[kind+"Index"]+menu[kind].length)%menu[kind].length;j++)await press("ArrowDown");
    await press("z");
   };
   await select("menu","save");
   await page.locator("#play").click();await page.locator("#play").click();
   await select("title","load");
   assert.deepEqual(await page.evaluate(()=>window.__campaignProgress()),before);
   saved=true;continue;
  }
  const target=goals.find(goal=>!state.flags[goal]);
  assert.ok(target,JSON.stringify(state));
  const path=await page.evaluate(flag=>window.__campaignPlan(flag),target);
  assert.ok(path.length,JSON.stringify(state));
  for(const key of path.slice(0,6)){
   await press(key);
   if((await read()).phase!=="walk")break;
  }
 }
 const end=await read();
 assert.equal(end.phase,"ending",JSON.stringify(end));
 assert.ok(goals.every(goal=>end.flags[goal]));
 assert.ok(battle&&dialogue&&saved&&camera);
 assert.deepEqual(errors,[]);
 const firstRoll=await page.locator("#c").screenshot();
 await page.waitForTimeout(1500);
 const nextRoll=await page.locator("#c").screenshot();
 assert.ok(!firstRoll.equals(nextRoll),"Ending credits must move");
 await shot("studio4-ferryman-ending");
 console.log("Ferryman: actual title, walking, dialogue, save/resume, battle and ending passed");
}finally{await browser.close();}
