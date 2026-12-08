import {ferrymanTown} from "./ferryman-town.js";
import {dotCanvas,encodeDot} from "./sdot.js";
import {setBlockedPixel} from "./pixel-tools.js";

const W = 30, H = 20, T = 16;
function indexedSprite(width,height,rgba) {
  const palette=new Uint8Array(512), pixels=new Uint8Array(width*height);
  const colors=new Map();
  for(let i=0;i<pixels.length;i++){
    const j=i*4;
    if(!rgba[j+3])continue;
    if(rgba[j+3]!==255)return encodeDot(width,height,rgba);
    const rgb=(rgba[j]>>3)<<11 | (rgba[j+1]>>2)<<5 | rgba[j+2]>>3;
    let index=colors.get(rgb);
    if(index===undefined){
      if(colors.size===255)return encodeDot(width,height,rgba);
      index=colors.size+1;
      colors.set(rgb,index);
      palette[index*2]=rgb&255;
      palette[index*2+1]=rgb>>8;
    }
    pixels[i]=index;
  }
  const b64=bytes=>btoa(String.fromCharCode(...bytes));
  return {format:"SDOT1",width,height,encoding:"indexed8",palette:b64(palette),pixels:b64(pixels),transparent:0};
}

function canvasAsset(id, name, width, height, paint, options={}) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext("2d", {willReadFrequently:true});
  ctx.imageSmoothingEnabled = false;
  paint(ctx);
  const {indexed=false,...settings}=options;
  const rgba=ctx.getImageData(0,0,width,height).data;
  return {id,name,category:"一枚絵",rows:1,cols:1,...settings,
    dot:indexed ? indexedSprite(width,height,rgba) : encodeDot(width,height,rgba)};
}

function painter(ctx) {
  return (x,y,w,h,color) => {ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
}

// Stamps are authored independently from the collision and terrain layers.
// [asset, name, width, height, placements]. Each placement is [x, y, mirror, shaded].
const vegetation=[
  ["grove","夜の木立",48,46,[
    [3,6,0,1],[5,6,1,0],[12,4,0,0],[24,4,1,1],[26,8,0,0],
    [2,11,1,1],[2,16,0,1],[9,17,1,0],[12,15,0,0],[23,17,1,0],[27,19,0,1],
  ]],
  ["cherry","夜桜",44,42,[[11,6,0,0],[5,13,1,1]]],
  ["rocks","苔むした護岸",32,27,[
    [17,4,0,1],[21,5,1,0],[14,7,0,0],[20,8,1,1],
    [15,12,1,0],[21,13,0,0],[17,16,0,1],[22,17,1,1],
  ]],
  ["reeds","水辺のススキと花",28,24,[
    [16,5,1,0],[20,7,0,1],[13,12,0,0],[22,11,1,0],[16,14,0,1],
    [23,15,1,0],[17,17,0,0],[7,16,1,1],
  ]],
  ["bells","岸辺の桔梗",28,22,[[9,9,0,0],[6,12,1,1],[20,6,1,0],[24,6,0,0],[24,10,1,0],[10,14,0,1]]],
  ["pampas","月光のススキ",27,28,[[16,3,1,0],[19,5,0,1],[14,13,0,0],[23,12,1,0],[15,16,1,1],[23,17,0,0]]],
  ["ledge","花の咲く護岸の段差",42,24,[[14,5,0,1],[20,4,1,1],[13,7,0,0],[20,12,1,0],[16,15,0,1]]],
  ["lotus","水面の睡蓮",24,13,[[19,2,1,1],[18,7,0,0],[19,13,1,0],[19,16,0,1]]]

];
const propId=(name,mirror,shade)=>`ferry-${name}-${mirror}${shade}`;
const landingLayout=[
  [6,3,"ferry-window"],[9,3,"ferry-window"],[26,12,"ferry-window"],
  [27,13,"ferry-barrel",[2,3,12,13]],[25,13,"ferry-linen-shelf",[0,0,16,16]],
  [5,4,"ferry-bed-head",[0,0,16,16]],[5,5,"ferry-bed-foot",[0,0,16,16]],
  [9,5,"ferry-writing-desk",[6,5,20,11]],
  [5,7,"ferry-cabinet-left",[0,0,16,16]],[6,7,"ferry-cabinet-right",[0,0,16,16]],
  [6,4,"ferry-linen-shelf",[0,0,16,16]],[10,7,"ferry-cushion"],[3,11,"ferry-market-awning",[7,20,33,12]],
  [14,8,"ferry-dock"],[16,8,"ferry-boat"],
  [12,8,"ferry-cargo",[7,12,20,9]],[22,5,"ferry-shrine",[5,19,37,26]],
  [15,11,"ferry-bridge-west"],[18,11,"ferry-bridge-east"],
  [10,10,"ferry-worn-stones"],[23,7,"ferry-worn-stones"],
  [11,8,"ferry-barrel",[2,3,12,13]],[12,9,"ferry-barrel",[2,3,12,13]],[24,5,"ferry-lamp"],
  [13,8,"ferry-lamp"],[13,11,"ferry-lamp"],[21,11,"ferry-lamp"],[23,6,"ferry-lamp"],[8,12,"ferry-lamp"],
  ...vegetation.flatMap(([name,,w,h,points])=>points.filter(([x,y])=>x<3||x>11||y<2||y>9).map(([x,y,mirror,shade])=>{
    const footprint=name==="grove"?[w/2-6,h-8,12,8]:
      name==="cherry"?[w/2-5,h-7,10,7]:
      name==="rocks"?[w/2-7,h-10,14,10]:null;
    return [x,y,propId(name,mirror,shade),footprint];
  })),
];

function stampCollision(map,assets){
  const result={map,pixelCollision:{}};
  for(const [x,y,id,footprint] of landingLayout){
    if(!footprint)continue;
    const art=assets.find(asset=>asset.id===id).dot;
    const [left,top,w,h]=footprint;
    const groundY=(y+1)*T-art.height;
    for(let dy=top;dy<top+h;dy++)for(let dx=left;dx<left+w;dx++)
      setBlockedPixel(result,x*T+dx,groundY+dy,true);
  }
  return result.pixelCollision;
}

// Keep the sprite palette at native resolution. Opaque color clusters survive the LCD downsample.
function clearFigure(id,name,asset,cols=1,rows=1){
  return canvasAsset(id,name,asset.dot.width,asset.dot.height,ctx=>{
    ctx.drawImage(dotCanvas(asset.dot),0,0);
    const frame=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
    const rgba=frame.data;
    for(let i=0;i<rgba.length;i+=4){
      if(rgba[i+3]<128){rgba[i+3]=0;continue;}
      const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
      const luma=(r*2+g*3+b)/6;
      const color=luma<51?0.86:luma>130?1.12:1.06;
      rgba[i]=Math.round((luma+(r-luma)*1.27)*color);
      rgba[i+1]=Math.round((luma+(g-luma)*1.27)*color);
      rgba[i+2]=Math.round((luma+(b-luma)*1.27)*color);
      rgba[i+3]=255;
    }
    ctx.putImageData(frame,0,0);
  },{category:cols>1?"歩行":asset.category,cols,rows,indexed:true});
}

function spiritBattleArt(spirit){
  const source=dotCanvas(spirit.dot),size=64;
  return canvasAsset("ferry-spirit-battle","水鏡の影・戦闘",size*3,size,ctx=>{
    for(let frame=0;frame<3;frame++){
      ctx.save();ctx.beginPath();ctx.rect(frame*size,0,size,size);ctx.clip();
      const rise=frame===1?-2:frame===2?1:0;
      for(let y=0;y<size;y++){
        const ripple=Math.round(Math.sin(y/8+frame*2)*(y>13?2:1));
        ctx.drawImage(source,0,y,size,1,frame*size+ripple,y+rise,size,1);
      }
      // Keep the central mask still while the water around it bends.
      ctx.drawImage(source,21,6,22,19,frame*size+21,6+rise,22,19);
      ctx.restore();
    }
  },{category:"敵",cols:3,indexed:true});
}

function crate(p,x,y,size){
  p(x+1,y+size-1,size,3,"#162c36");
  p(x,y,size,size,"#483b36");p(x+1,y+1,size-2,size-2,"#876444");
  p(x+1,y+1,size-2,1,"#bb9056");p(x+2,y+size-3,size-4,1,"#5e4637");
  for(let i=2;i<size-2;i+=3)p(x+i,y+2,1,size-4,"#6d513c");
  p(x+1,y+3,size-2,1,"#a77a49");
}

const bridgeParts=[
  ["west",0,48,15],["east",48,64,18],
];
function bridgeAssets(art) {
  return bridgeParts.flatMap(([name,left,w])=>[["ferry-bridge-",0,48],["ferry-front-",21,27]]
    .map(([prefix,top,h])=>canvasAsset(prefix+name,top?"石橋の前景":"石橋の床と橋脚",w,h,ctx=>{
      ctx.drawImage(art,left,top,w,h,0,0,w,h);
    },{category:"配置物",indexed:true})));
}

async function vegetationAssets(){
  return (await Promise.all(vegetation.map(async ([id,name,w,h,points])=>{
    const image=await loadImage(`./sample-ferryman-${id}.png`);
    const variants=new Map(points.map(([, ,mirror,shade])=>[propId(id,mirror,shade),[mirror,shade]]));
    return [...variants].map(([key,[mirror,shade]])=>canvasAsset(key,
      name+(mirror?"・左右反転":"")+(shade?"・日陰":""),w,h,ctx=>{
        if(mirror){ctx.translate(w,0);ctx.scale(-1,1);}
        ctx.drawImage(image,0,0);
        if(shade){
          ctx.globalCompositeOperation="source-atop";
          ctx.fillStyle="rgba(17,35,57,.22)";
          ctx.fillRect(0,0,w,h);
        }
      },{category:"配置物",indexed:true}));
  }))).flat();
}

function sceneLayer(id){
  if(/ferry-(?:cottage|shrine|bridge-)/.test(id))return "sl-buildings";
  if(/ferry-(?:dock|boat|cargo|lamp|worn-stones|window|writing-desk|bed-head|bed-foot|market-awning|cabinet|linen-shelf|cushion|barrel)/.test(id))return "sl-furnishings";
  return "sl-riverside";
}

async function loadImage(file) {
  const img=new Image();
  img.src=new URL(file,import.meta.url);
  await img.decode();
  return img;
}

async function generatedAsset(id,name,file,w,h,category,indexed=false) {
  const img=await loadImage(file);
  return canvasAsset(id,name,w,h,ctx=>ctx.drawImage(img,0,0,w,h),{category,indexed});
}

export async function ferrymanSample(project) {
  const [cover, shadow, pilgrim, keeper, windowArt, desk, bedHead, bedFoot, awning, pilotFace, keeperFace, landing, shrine, stoneBridge, guide, nagiFace, spiritFace, guardian, guardianFace, dawn, terrain, architecture, cabinetLeft, cabinetRight, linen, barrel, cushion] = await Promise.all([
    generatedAsset("ferry-cover","月灯りの渡し守・表紙","./sample-ferryman.webp",240,160,"一枚絵"),
    generatedAsset("ferry-shadow","水鏡の影","./sample-ferryman-river-spirit.png",64,64,"敵",true),
    generatedAsset("ferry-pilot","ツキ・歩行","./sample-ferryman-pilot-walk-v3.png",96,128,"歩行",true),
    generatedAsset("ferry-keeper","舟守・歩行","./sample-ferryman-keeper-walk-v2.png",96,128,"歩行",true),
    generatedAsset("ferry-window","灯る障子","./sample-ferryman-window.png",16,16,"家具",true),
    generatedAsset("ferry-writing-desk","舟守の文机","./sample-ferryman-writing-desk-grid.png",32,16,"家具",true),
    generatedAsset("ferry-bed-head","藍染めの寝台・枕元","./sample-ferryman-bed-head.png",16,16,"家具",true),
    generatedAsset("ferry-bed-foot","藍染めの寝台・足元","./sample-ferryman-bed-foot.png",16,16,"家具",true),
    generatedAsset("ferry-market-awning","藍染めの市の屋台","./sample-ferryman-market-awning-grid.png",48,32,"家具",true),
    generatedAsset("ferry-pilot-face","ツキ・顔","./sample-ferryman-pilot-face-v2.png",40,40,"顔",true),
    generatedAsset("ferry-keeper-face","舟守・顔","./sample-ferryman-keeper-face-v2.png",40,40,"顔",true),
    loadImage("./sample-ferryman-landing.png"),
    generatedAsset("ferry-shrine","月の社","./sample-ferryman-shrine.png",48,48,"配置物",true),
    loadImage("./sample-ferryman-stonebridge.png"),
    generatedAsset("ferry-guide","水先案内のナギ","./sample-ferryman-nagi-v2.png",24,32,"人物",true),
    generatedAsset("ferry-nagi-face","ナギ・顔","./sample-ferryman-nagi-face-v2.png",40,40,"顔",true),
    generatedAsset("ferry-spirit-face","水鏡の影・顔","./sample-ferryman-spirit-face.png",40,40,"顔",true),
    generatedAsset("ferry-guardian","川守の大サンショウウオ","./sample-ferryman-guardian.png",44,52,"人物",true),
    generatedAsset("ferry-guardian-face","川守・顔","./sample-ferryman-guardian-face.png",40,40,"顔",true),
    generatedAsset("ferry-dawn-art","後日談・朝の渡し場","./sample-ferryman-dawn.webp",256,192,"一枚絵"),
    loadImage("./sample-ferryman-terrain-atlas.png"),
    loadImage("./sample-ferryman-architecture-atlas.png"),
    ...[
      ["cabinet-left","桐の戸棚・左"],["cabinet-right","桐の戸棚・右"],
      ["linen-shelf","布棚"],["barrel","鉄輪の杉樽"],["cushion","織り座布団"]
    ].map(([id,name])=>generatedAsset("ferry-"+id,name,"./sample-ferryman-"+id+".png",16,16,"家具",true))
  ]);
  const town=ferrymanTown(canvasAsset,painter,terrain,architecture);
  const spirit=clearFigure(shadow.id,shadow.name,shadow);
  const assets=[
    cover, spirit, spiritBattleArt(spirit), pilotFace, keeperFace, clearFigure(guide.id,guide.name,guide), nagiFace, spiritFace, guardian, guardianFace, dawn,
    ...town.assets,
    windowArt, desk, bedHead, bedFoot, awning, shrine, cabinetLeft, cabinetRight, linen, barrel, cushion,
    ...[[0,"dock","桟橋"],[32,"boat","渡し舟"]].map(([left,id,name])=>
      canvasAsset("ferry-"+id,name,32,40,ctx=>ctx.drawImage(landing,left,0,32,40,0,0,32,40),
        {category:"配置物",indexed:true})),
    ...bridgeAssets(stoneBridge),
    ...await vegetationAssets(),
    canvasAsset("ferry-worn-stones","踏み石",32,16,ctx=>{
      const p=painter(ctx);
      for(const [x,y,w] of [[1,7,8],[12,9,7],[22,5,8]]){
        p(x+1,y+4,w,2,"#393d3c");p(x,y+1,w,4,"#727669");
        p(x+2,y,w-3,2,"#a4a08a");
        p(x+3,y+2,2,1,"#b8af96");
      }
    },{category:"配置物",indexed:true}),
    canvasAsset("ferry-lamp","道しるべの灯",16,16,ctx=>{
      const p=painter(ctx);
      p(3,14,9,2,"#234143");p(7,7,2,8,"#8a6653");
      p(4,4,8,6,"#826c48");p(5,5,5,4,"#f5c66c");
      p(6,5,2,2,"#fff0ad");p(4,3,8,1,"#635c4b");
    },{category:"配置物",indexed:true}),
    canvasAsset("ferry-cargo","舟守の荷箱と作業台",28,22,ctx=>{
      const p=painter(ctx);
      crate(p,8,12,9);crate(p,18,14,7);
      p(8,4,16,2,"#534536");p(9,6,2,9,"#3c3534");
      p(22,6,2,8,"#3c3534");p(8,3,16,1,"#a07d54");
      p(12,1,6,2,"#d4aa6a");
    },{category:"配置物",indexed:true}),
    clearFigure(pilgrim.id,pilgrim.name,pilgrim,4,4),
    clearFigure(keeper.id,keeper.name,keeper,4,4),
    canvasAsset("ferry-arena","水鏡の決闘",240,160,ctx=>{
      ctx.drawImage(dotCanvas(cover.dot),0,0);
      ctx.fillStyle="rgba(8,17,32,.57)";
      ctx.fillRect(0,0,240,160);
      const light=ctx.createRadialGradient(161,65,6,161,65,68);
      light.addColorStop(0,"rgba(59,100,122,.68)");
      light.addColorStop(1,"rgba(16,33,62,0)");
      ctx.fillStyle=light;
      ctx.fillRect(0,0,240,160);
    }),
  ];
  const map={w:W,h:H,tiles:town.tiles};
  const pixelCollision=stampCollision(map,assets);
  const event=(x,y,speaker,text,more={})=>({map:"main",x,y,speaker,text,enemy:-1,...more});
  project.name="月灯りの渡し守";
  project.map=map;
  project.events=[];
  project.world={...project.world,
    maps:[{id:"main",name:"月影の渡し場",chapter:1,map,pixelCollision,stampSubLayers:town.layers,spriteWidth:24,spriteHeight:32,background:"",foreground:"",battle:"ferry-arena",portals:[],mobs:[],stamps:[...town.stamps,...landingLayout.map(([x,y,asset])=>({x,y,layer:"object",subLayer:sceneLayer(asset),asset})),...bridgeParts.map(([name,,,x])=>({x,y:11,layer:"front",asset:"ferry-front-"+name}))]}],
    title:"ferry-cover", ending:"ferry-dawn-art", battle:"ferry-arena",
    dialogueLines:2,
    titleSubtitle:"夜の川を渡る、小さな物語",
    endingCredits:[
      "翌朝、舟はまだ薄い霧のなかを戻った。",
      "ナギは、岸の灯を一つずつ消して回った。",
      "最後に残した灯の下で、舟守は笑った。",
      "月灯りの渡し守",
      "登場人物　ツキ・ナギ・舟守",
      "物語・マップ・素材　Studio 4 見本作品",
      "遊んでくれて、ありがとうございました。"
    ],
    start:{x:11,y:10}, showGrid:false,showCollision:false,showMarkers:true,
    facingInteraction:true,fadeMs:150,combatAnimMs:200,uiSkin:"royal"};
  project.rpg={...project.rpg,assets,
    actors:[{name:"ツキ",hp:32,mp:8,atk:12,def:4,asset:"ferry-pilot",portrait:"ferry-pilot-face"},
      {name:"舟守",hp:25,mp:0,atk:7,def:3,asset:"ferry-keeper",portrait:"ferry-keeper-face"}],
    enemies:[{name:"水鏡の影",hp:27,atk:7,def:2,xp:6,gold:4,pattern:["attack","strong","attack"],asset:"ferry-spirit-battle"}],
    skills:[{name:"月の火",kind:"damage",element:"none",mp:3,power:12,level:1}],
    items:[{name:"月露のしずく",heal:18,price:0}],
    formations:[],quests:[],jobs:[],startPartyCount:1,standardMenu:true,
    eventRules:[
      event(9,6,"舟守",`船が戻らなくなったのは、
橋の灯りが消えた晩からだ。
まず川岸の石灯籠を頼む。
そこに月の火を残してある。`,{asset:"ferry-keeper",solid:true,speakerActor:1,faceIndex:0,flag:"ferry_departed",rewardItem:0,rewardCount:1}),
      event(8,14,"水先案内のナギ",`川音を聞いてみて。
橋の下だけ、音がしないの。
石灯籠の火をかざすと、
川が隠した姿が見えるよ。`,{asset:"ferry-guide",solid:true,portrait:"ferry-nagi-face"}),
      event(6,5,"舟守の帳面","舟が帰るまでは、岸の灯を一つも消すな。墨のかすれた覚え書きがある。",{dialogMode:"text"}),
      event(13,9,"古い道標","東へ行けば月の社。 西の小屋は舟守の家。",{dialogMode:"text"}),
      event(13,11,"石灯籠",`石の奥に青い火がともる。
橋の向こうから声がした。
『その灯りを持って来い』`,{requires:"ferry_departed",flag:"ferry_signal",dialogMode:"text"}),
      event(22,9,"水鏡の影","……帰る岸など、もうない。",{enemy:0,flag:"ferry_shadow",requires:"ferry_signal",asset:"ferry-shadow",portrait:"ferry-spirit-face",solid:true,displayWidth:44,displayHeight:54}),
      event(24,11,"水面の声","……見送ることを怖れていた。灯りを、社へ。",{requires:"ferry_shadow",dialogMode:"text"}),
      event(7,13,"古い供え石","すり減った文字が読める。『舟が帰るまで、火を絶やすな』",{dialogMode:"text"}),
      event(23,10,"ナギの声","見て。社の灯が川に映ってる。もう帰る道は消えないよ。",{
        trigger:"touch",requires:"ferry_shadow",flag:"ferry_bridge_scene",portrait:"ferry-nagi-face",
        commandMode:"sequence",commands:[
          {type:"camera",x:23,y:5,ms:500},
          {type:"dialogue",speaker:"ナギの声",portrait:"ferry-nagi-face",text:"見て。社の灯が川に映ってる。もう帰る道は消えないよ。"},
          {type:"cameraReset",ms:500}
        ]
      }),
      event(26,7,"川守","昔は川が増水するたび、舟を背に乗せて岸へ運んだ。今夜はおまえの灯が頼りだ。",{asset:"ferry-guardian",portrait:"ferry-guardian-face",solid:true,displayWidth:44,displayHeight:52}),
      event(26,14,"川向こうの工房","棚に古い舟の図面がある。舟底の丸みは、流れをやり過ごすための工夫らしい。",{dialogMode:"text",flag:"ferry_workshop_seen"}),
      event(25,9,"対岸の札","段差の先に月の社。 灯を供えて渡し舟を迎えよ。",{dialogMode:"text"}),
      event(23,6,"月の社",`月の火が社に戻った。
橋の下に波の音が帰ってくる。
舟の鈴が一度鳴った。
今夜も、帰る岸がある。`,{requires:"ferry_bridge_scene",flag:"ferry_dawn",effect:"ending",dialogMode:"text"})
    ]};
  return project;
}
