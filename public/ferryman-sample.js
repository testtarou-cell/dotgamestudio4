import {encodeDot} from "./sdot.js";

const W = 30, H = 20, T = 16;
const palette = {
  grass: ["#203a39", "#244540", "#28514a", "#35584a"],
  water: ["#17324b", "#193c55", "#20506a", "#3b7583"],
  path: ["#6b6753", "#7b765c", "#84765b", "#a58b61"]
};

const hash = (x, y) => ((Math.imul(x + 13, 8053) ^ Math.imul(y + 25, 14221)) >>> 0);
// The whole map is authored at 30 by 20 cells. Ground and props share tile anchors.
const riverCenter = [20,20,19,19,18,18,17,17,17,18,18,19,19,20,21,21,20,19,18,18];
const river = (x,y) => Math.abs(x-riverCenter[y])<=2;
const bridge = (x,y) => x>=15&&x<=21&&y>=9&&y<=10;
const woods = (x,y) => x<2||x>27||y<2||y>17||
  (y<=6&&x<5+y%3)||(y>=14&&x<4+(y-14))||
  (y<=4&&x>=24)||(y>=14&&x>=24+(17-y)%3);
const routes = [
  [[3,15],[6,14],[8,12],[10,10],[15,10]],
  [[10,10],[10,9],[13,9],[15,10]],
  [[21,10],[23,9],[24,8],[23,6]],
  [[23,9],[25,11],[26,14]],
];
const pathDistance=(x,y)=>{
  let distance=Infinity;
  for(const route of routes)for(let i=1;i<route.length;i++){
    const [ax,ay]=route[i-1].map(n=>n*T+8),[bx,by]=route[i].map(n=>n*T+8);
    const dx=bx-ax,dy=by-ay;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
    distance=Math.min(distance,(x-ax-t*dx)**2+(y-ay-t*dy)**2);
  }
  return distance;
};
const cell = (x,y) => bridge(x,y) ? "bridge" : river(x,y) ? "water" : woods(x,y) ? "woods" : "grass";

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

function tree(p,x,y,tone) {
  p(x+1,y+13,15,4,"#152e30");
  p(x+7,y+9,4,8,"#695441");p(x+8,y+11,1,6,"#ae8052");
  const foliage = tone ? ["#163a40","#26534d","#3a6b56","#66936c"] : ["#122e38","#1f4550","#2a5f61","#4a8880"];
  for(let j=0;j<11;j++){
    const inset = j<5 ? 5-Math.floor(j/2) : j>8 ? 2 : 0;
    p(x+inset,y+j,16-inset*2,1,foliage[j<2?2:j<6?1:0]);
  }
  p(x+4,y+4,6,2,foliage[2]);p(x+6,y+3,4,1,foliage[3]);
  p(x+3,y+8,4,1,foliage[2]);p(x+11,y+6,3,1,foliage[2]);
}

// Stamps are authored independently from the collision and terrain layers.
// [asset, name, width, height, placements]. Each placement is [x, y, mirror, shaded].
const vegetation=[
  ["grove","夜の木立",48,46,[
    [3,6,0,1],[5,6,1,0],[12,4,0,0],[24,4,1,1],[26,8,0,0],
    [2,11,1,1],[5,17,0,1],[9,17,1,0],[12,15,0,0],[24,16,1,0],[26,15,0,1],
  ]],
  ["cherry","夜桜",44,42,[[11,6,0,0],[5,13,1,1]]],
  ["rocks","苔むした護岸",32,27,[
    [17,4,0,1],[21,5,1,0],[14,7,0,0],[20,8,1,1],
    [15,12,1,0],[22,13,0,0],[17,16,0,1],[22,17,1,1],
  ]],
  ["reeds","水辺のススキと花",28,24,[
    [16,5,1,0],[20,7,0,1],[13,12,0,0],[22,11,1,0],[16,14,0,1],
    [23,15,1,0],[17,17,0,0],[7,16,1,1],
  ]],
];
const propId=(name,mirror,shade)=>`ferry-${name}-${mirror}${shade}`;
const landingLayout=[
  [8,8,"ferry-cottage"],
  [14,8,"ferry-dock"],[16,8,"ferry-boat"],
  [12,8,"ferry-cargo"],[22,5,"ferry-shrine"],
  [15,10,"ferry-bridge"],[18,10,"ferry-bridge"],[21,10,"ferry-bridge-end"],
  [13,8,"ferry-lamp"],[21,11,"ferry-lamp"],[23,6,"ferry-lamp"],[8,12,"ferry-lamp"],
  ...vegetation.flatMap(([name,,,,points])=>points.map(([x,y,mirror,shade])=>[x,y,propId(name,mirror,shade)])),
];

function groundColor(x,y) {
  const n=hash(x,y), cellX=x>>4, cellY=y>>4;
  const kind=cell(cellX,cellY);
  const meadow=Math.sin(x*0.063+y*0.027)+Math.sin(y*0.11-x*0.019);
  let color=palette.grass[meadow<-.9?0:meadow>.85?2:1];
  if(n%59<3)color=palette.grass[3];

  const low=Math.max(0,Math.min(H-2,Math.floor((y-8)/T)));
  const t=Math.max(0,Math.min(1,(y-8)/T-low));
  const center=(riverCenter[low]*(1-t)+riverCenter[low+1]*t+.5)*T;
  const u=x-center+40+Math.sin(y/9)*2;
  if(u>=0&&u<80){
    const distance=Math.min(u,79-u);
    const shore=2+((y>>1)%7<3?2:0);
    if(distance<shore)return distance<shore-1?"#526254":"#6d8070";
    color=palette.water[distance<9?2:distance<14?1:0];
    const wave=(x+((y>>3)*19))%41;
    if((y%9===0||y%9===1)&&wave<14)color=palette.water[wave<5?3:2];
    return n%229===0?"#9abfa1":color;
  }

  if(kind!=="woods"&&kind!=="bridge"){
    const distance=pathDistance(x,y);
    if(distance<=(12+n%4)**2)color=palette.path[n%17<3?0:n%13<3?2:1];
  }
  return color;
}

function grass(p,x,y,seed) {
  const stem=seed&1?"#56856a":"#436f5c", tip=seed&1?"#89a578":"#6f986c";
  p(x+2,y+4,8,2,"#1b3938");
  p(x+1,y+1,1,3,stem);p(x+4,y,1,5,stem);p(x+8,y+1,1,3,stem);
  p(x+2,y+3,2,1,stem);p(x+6,y+3,2,1,stem);
  p(x+1,y+1,1,1,tip);p(x+4,y,1,1,tip);p(x+8,y+1,1,1,tip);
}

function bankStone(p,x,y) {
  p(x,y+4,10,2,"#233d45");
  p(x+1,y+2,8,3,"#506463");p(x+2,y+1,6,2,"#8c9481");
  p(x+3,y+1,3,1,"#bac0a5");p(x+2,y+4,3,1,"#6f896b");
}

function crate(p,x,y,size){
  p(x+1,y+size-1,size,3,"#162c36");
  p(x,y,size,size,"#483b36");p(x+1,y+1,size-2,size-2,"#876444");
  p(x+1,y+1,size-2,1,"#bb9056");p(x+2,y+size-3,size-4,1,"#5e4637");
  for(let i=2;i<size-2;i+=3)p(x+i,y+2,1,size-4,"#6d513c");
  p(x+1,y+3,size-2,1,"#a77a49");
}

function bridgeAsset(id,width){
  return canvasAsset(id,"石橋",width,32,ctx=>{
    const p=painter(ctx);
    p(0,0,width,32,"#48474c");
    for(let y=2;y<30;y+=7)for(let x=-(y%2)*5;x<width;x+=10){
      p(x,y,9,6,["#77776c","#938978","#827e75"][hash(x,y)%3]);
      p(x,y,8,1,"#afa491");
    }
    for(const y of [0]){
      p(0,y,width,5,"#626761");
      for(let x=0;x<width;x+=8)p(x,y,7,2,"#b4a893");
    }
  },{category:"配置物",indexed:true});
}

function bakeNightLight(ctx){
  const image=ctx.getImageData(0,0,W*T,H*T);
  const pixels=image.data;
  const lamps=[
    {x:158,y:140,rx:44,ry:30,gain:1.0},
    {x:239,y:139,rx:29,ry:22,gain:.66},
    {x:339,y:181,rx:23,ry:18,gain:.68},
    {x:369,y:104,rx:32,ry:24,gain:.72},
  ];
  for(let y=0;y<H*T;y++)for(let x=0;x<W*T;x++){
    let warm=0;
    for(const lamp of lamps){
      const dx=(x-lamp.x)/lamp.rx,dy=(y-lamp.y)/lamp.ry;
      const weight=Math.max(0,1-dx*dx-dy*dy);
      warm+=weight*weight*lamp.gain;
    }
    const k=(y*W*T+x)*4;
    const shadow=woods(x>>4,y>>4)?.76:.90;
    pixels[k]=Math.round(pixels[k]*shadow+63*warm);
    pixels[k+1]=Math.round(pixels[k+1]*shadow+38*warm);
    pixels[k+2]=Math.round(pixels[k+2]*(shadow+.10)+10*warm);
  }
  ctx.putImageData(image,0,0);
}

function mapPaint(ctx) {
  const p=painter(ctx);
  for(let y=0;y<H*T;y++)for(let x=0;x<W*T;x++)p(x,y,1,1,groundColor(x,y));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let kind=cell(x,y), X=x*T,Y=y*T,n=hash(x,y);
    if(kind==="woods"&&n%7!==0)tree(p,X+(n%5)-2,Y+(n%3)-1,n&1);
    if(kind==="grass"&&pathDistance(X+8,Y+8)>324&&n%3===0)grass(p,X+(n>>5)%5,Y+(((n>>10)%7)+5),n);
    if(kind==="grass"&&river(x+1,y)&&n%3!==0)bankStone(p,X+7,Y+8);
    if(kind==="grass"&&river(x-1,y)&&n%3!==0)bankStone(p,X,Y+3);
    if(kind==="grass"&&pathDistance(X+8,Y+8)>324&&n%5===0){
      p(X+8,Y+7,1,5,"#6d9160");p(X+7,Y+6,3,2,["#d693a9","#a9c781","#e6be7d"][n%3]);
      p(X+11,Y+12,3,1,"#60a07c");p(X+2,Y+4,2,1,"#649271");
    }
    if(kind==="water"&&n%5===0){p(X+2,Y+8,9,1,"#56919a");p(X+6,Y+9,4,1,"#39778c");}
  }
  for(let i=0;i<20;i++){
    const x=hash(i,5)%199+133,y=hash(7,i)%85+50;
    if(cell(x>>4,y>>4)==="grass")p(x,y,1,1,i%4===0?"#ffdf95":"#a4bc7b");
  }
  bakeNightLight(ctx);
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

function groundPieces(){
  const source=document.createElement("canvas");
  source.width=W*T;source.height=H*T;
  mapPaint(source.getContext("2d",{willReadFrequently:true}));
  const pieces=[];
  const size=4;
  for(let y=0;y<H;y+=size)for(let x=0;x<W;x+=size){
    const w=Math.min(size,W-x),h=Math.min(size,H-y);
    const id=`ferry-ground-${x}-${y}`;
    const asset=canvasAsset(id,`地形 ${x+1}・${y+1}`,w*T,h*T,ctx=>
      ctx.drawImage(source,x*T,y*T,w*T,h*T,0,0,w*T,h*T),{category:"地形"});
    pieces.push({asset,stamp:{x,y:y+h-1,layer:"ground",asset:id}});
  }
  return pieces;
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
  const [cover, shadow, pilgrim, keeper, cottage, pilotFace, keeperFace, landing, shrine] = await Promise.all([
    generatedAsset("ferry-cover","月灯りの渡し守・表紙","./sample-ferryman.webp",240,160,"一枚絵"),
    generatedAsset("ferry-shadow","水鏡の影","./sample-ferryman-shadow.webp",48,48,"敵"),
    generatedAsset("ferry-pilot","ツキ・歩行","./sample-ferryman-walk.png",96,128,"歩行",true),
    generatedAsset("ferry-keeper","舟守・歩行","./sample-ferryman-keeper.png",96,128,"歩行",true),
    generatedAsset("ferry-cottage","舟守の小屋","./sample-ferryman-cottage.png",62,50,"配置物",true),
    generatedAsset("ferry-pilot-face","ツキ・顔","./sample-ferryman-pilot-face.png",40,40,"顔",true),
    generatedAsset("ferry-keeper-face","舟守・顔","./sample-ferryman-keeper-face.png",40,40,"顔",true),
    loadImage("./sample-ferryman-landing.png"),
    generatedAsset("ferry-shrine","月の社","./sample-ferryman-shrine.png",48,48,"配置物",true)
  ]);
  const ground=groundPieces();
  const assets=[
    cover, shadow, pilotFace, keeperFace,
    ...ground.map(piece=>piece.asset),
    cottage, shrine,
    ...[[0,"dock","桟橋"],[32,"boat","渡し舟"]].map(([left,id,name])=>
      canvasAsset("ferry-"+id,name,32,40,ctx=>ctx.drawImage(landing,left,0,32,40,0,0,32,40),
        {category:"配置物",indexed:true})),
    bridgeAsset("ferry-bridge",48),bridgeAsset("ferry-bridge-end",16),
    ...[48,16].map(w=>canvasAsset("ferry-rail-"+w,"石橋の手前の欄干",w,5,ctx=>{
      const p=painter(ctx);
      p(0,1,w,4,"#5b5c61");
      for(let x=0;x<w;x+=8){
        p(x,0,7,2,"#b2a894");
        p(x,3,1,2,"#3f4448");
      }
    },{category:"配置物",indexed:true})),
    ...await vegetationAssets(),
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
    {...pilgrim,cols:4,rows:4},
    {...keeper,cols:4,rows:4},
  ];
  const tiles=Array.from({length:W*H},(_,i)=>{
    const x=i%W,y=i/W|0,k=cell(x,y);
    return k==="woods"||k==="water"||x>=8&&x<=11&&y>=6&&y<=8?2:1;
  });
  for(const [name,,,,points] of vegetation)if(name!=="reeds")
    for(const [x,y] of points)tiles[y*W+x+1]=2;
  for (const [x,y] of [[12,8],[22,4],[23,4],[24,4],[22,5],[23,5],[24,5]])
    tiles[y*W+x]=2;
  const map={w:W,h:H,tiles};
  const event=(x,y,speaker,text,more={})=>({map:"main",x,y,speaker,text,enemy:-1,...more});
  project.name="月灯りの渡し守";
  project.map=map;
  project.events=[];
  project.world={...project.world,
    maps:[{id:"main",name:"月影の渡し場",chapter:1,map,spriteWidth:16,spriteHeight:24,background:"",foreground:"",battle:"ferry-cover",portals:[],mobs:[],stamps:[...ground.map(piece=>piece.stamp),...landingLayout.map(([x,y,asset])=>({x,y,layer:"object",asset})),...[[15,48],[18,48],[21,16]].map(([x,w])=>({x,y:10,layer:"front",asset:"ferry-rail-"+w}))]}],
    title:"ferry-cover", ending:"ferry-cover", battle:"ferry-cover",
    start:{x:11,y:10}, showGrid:false,showCollision:false,showMarkers:true,
    facingInteraction:true,fadeMs:150,combatAnimMs:200,uiSkin:"royal"};
  project.rpg={...project.rpg,assets,
    actors:[{name:"ツキ",hp:32,mp:8,atk:12,def:4,asset:"ferry-pilot",portrait:"ferry-pilot-face"},
      {name:"舟守",hp:25,mp:0,atk:7,def:3,asset:"ferry-keeper",portrait:"ferry-keeper-face"}],
    enemies:[{name:"水鏡の影",hp:27,atk:7,def:2,xp:6,gold:4,asset:"ferry-shadow"}],
    items:[{name:"月露のしずく",heal:18,price:0}],
    formations:[],quests:[],jobs:[],startPartyCount:1,standardMenu:true,
    eventRules:[
      event(11,9,"舟守","灯りが消えた。東の社へ。\n橋の影を払っておくれ。",{asset:"ferry-keeper",speakerActor:1,faceIndex:0,flag:"ferry_departed",rewardItem:0,rewardCount:1}),
      event(15,11,"石灯籠","この灯りは、\n帰る岸を示すためにある。",{dialogMode:"text"}),
      event(22,9,"水鏡の影","……帰る岸など、もうない。", {enemy:0,flag:"ferry_shadow",requires:"ferry_departed",asset:"ferry-shadow"}),
      event(23,6,"月の社","社に火が戻った。\n川向こうで、舟の鈴が鳴る。",{requires:"ferry_shadow",flag:"ferry_dawn",effect:"ending",dialogMode:"text"})
    ]};
  return project;
}
