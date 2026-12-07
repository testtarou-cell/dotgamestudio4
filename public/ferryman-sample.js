import {encodeDot} from "./sdot.js";

const W = 30, H = 20, T = 16;
const palette = {
  grass: ["#203a39", "#244540", "#28514a", "#35584a"],
  water: ["#17324b", "#193c55", "#20506a", "#3b7583"],
  path: ["#6b6753", "#7b765c", "#84765b", "#a58b61"]
};

const hash = (x, y) => ((Math.imul(x + 13, 8053) ^ Math.imul(y + 25, 14221)) >>> 0);
const river = (x, y) => x >= 16 + Math.floor((y - 10) / 4) && x <= 19 + Math.floor((y - 10) / 4);
const bridge = (x, y) => x >= 14 && x <= 22 && y >= 9 && y <= 10;
const road = (x, y) => y >= 9 && y <= 10 || x === 11 && y >= 10 && y <= 14 || x === 23 && y >= 5 && y <= 10;
const woods = (x,y) => x < 3 || x > 26 || y < 3 || y > 16;
const cell = (x,y) => bridge(x,y) ? "bridge" : river(x,y) ? "water" : woods(x,y) ? "woods" : road(x,y) ? "path" : "grass";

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

function shrine(p,x,y) {
  const ink="#253746";
  p(x,y+26,31,5,"#1c363d");
  p(x+2,y+25,27,3,"#51818b");p(x+4,y+23,23,3,"#71959a");
  p(x+5,y+13,21,10,ink);p(x+6,y+13,2,10,"#96a7a0");p(x+23,y+13,2,10,"#617f83");
  p(x+9,y+14,13,8,"#314457");
  p(x+14,y+14,3,7,"#8a64b2");p(x+15,y+15,1,4,"#e5c1fb");
  for(let row=0;row<11;row++){
    let left=11-row,right=19+row;
    if(row>8){left=1;right=30;}
    p(x+left,y+row,right-left,1,row%4===0?"#a7ad99":row%2?"#485f66":"#667c7e");
  }
  p(x+1,y+11,29,2,ink);p(x+2,y+11,27,1,"#b3b79d");
  p(x+4,y+10,5,1,"#789761");p(x+20,y+9,6,1,"#9ea779");
  p(x+3,y+18,1,4,"#ce9a66");p(x+2,y+16,3,3,"#ffca73");
  p(x+27,y+18,1,4,"#ce9a66");p(x+26,y+16,3,3,"#ffca73");
}

function groundColor(x,y) {
  const n=hash(x,y), cellX=x>>4, cellY=y>>4;
  const kind=cell(cellX,cellY);
  const meadow=Math.sin(x*0.063+y*0.027)+Math.sin(y*0.11-x*0.019);
  let color=palette.grass[meadow<-.9?0:meadow>.85?2:1];
  if(n%59<3)color=palette.grass[3];

  if(kind==="bridge"){
    const joint=(x+(y>>3)*7)&15, stripe=y%16;
    if(stripe===0||stripe===8||joint===0)return "#4b4a4b";
    if(joint===1||stripe===1)return "#a8a092";
    return n%29===0?"#65816a":"#827e74";
  }

  if(kind==="water"){
    const u=x-((16+Math.floor((cellY-10)/4))*T);
    const distance=Math.min(u,63-u);
    const shore=2+((y>>1)%7<3?2:0);
    if(distance<shore)return distance<shore-1?"#526254":"#6d8070";
    color=palette.water[distance<9?2:distance<14?1:0];
    const wave=(x+((y>>3)*19))%41;
    if((y%9===0||y%9===1)&&wave<14)color=palette.water[wave<5?3:2];
    return n%229===0?"#9abfa1":color;
  }

  if(kind==="path"){
    const vertical=cellY<9||cellY>10;
    const fromEdge=vertical?Math.min(x&15,15-(x&15)):Math.min(y-9*T,11*T-1-y);
    const edge=1+((vertical?y:x)>>2)%4;
    if(fromEdge>edge){
      const pebble=(x+4*(y/5|0))%11;
      color=palette.path[1];
      if(n%25<4||pebble===1&&y%5===0)color=palette.path[n%2?0:2];
    }else if(fromEdge===edge&&n%3===0)color="#59664e";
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

function paintLanding(p){
  for(let i=0;i<7;i++){
    const x=151+hash(i,11)%19,y=141+hash(i,31)%6;
    p(x,y,5,2,"#686354");p(x,y,4,1,"#a29573");
  }
  crate(p,131,132,8);crate(p,137,135,7);crate(p,201,134,9);
  for(const [x,y] of [[197,138],[211,130],[223,125]]){
    p(x,y+1,7,2,"#312f31");p(x+1,y,5,2,"#937c56");p(x+3,y+1,2,1,"#554a3d");
  }
  p(201,123,15,2,"#534536");p(202,124,1,10,"#3c3534");
  p(214,124,1,10,"#3c3534");p(202,122,12,1,"#a07d54");
  for(let i=0;i<5;i++){
    const x=242+(hash(i,4)%20),y=134+i*2;
    p(x,y,3+(i%3)*3,1,"#4b777b");
  }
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
    if(kind==="woods")tree(p,X,Y,n&1);
    if(kind==="grass"&&n%3===0)grass(p,X+(n>>5)%5,Y+(((n>>10)%7)+5),n);
    if(kind==="grass"&&river(x+1,y)&&n%3!==0)bankStone(p,X+7,Y+8);
    if(kind==="grass"&&river(x-1,y)&&n%3!==0)bankStone(p,X,Y+3);
    if(kind==="grass"&&n%5===0){
      p(X+8,Y+7,1,5,"#6d9160");p(X+7,Y+6,3,2,["#d693a9","#a9c781","#e6be7d"][n%3]);
      p(X+11,Y+12,3,1,"#60a07c");p(X+2,Y+4,2,1,"#649271");
    }
    if(kind==="water"&&n%5===0){p(X+2,Y+8,9,1,"#56919a");p(X+6,Y+9,4,1,"#39778c");}
  }
  p(8*T+3,8*T+7,61,5,"#193437");
  // The grass is broken up with hand-placed copses and shoreline details.
  for(const [x,y,tone] of [[6,7,1],[7,7,0],[7,12,1],[8,13,0],[12,13,1],
    [14,6,0],[14,12,0],[24,7,1],[25,11,1],[24,12,0],[21,13,1],[23,14,0]]){
    tree(p,x*T,y*T,tone);
  }
  for(let x=14*T;x<23*T;x+=16){
    p(x,9*T-2,8,3,"#a7a398");p(x+1,9*T-3,6,2,"#c3b99f");
    p(x,11*T-2,8,3,"#66696c");p(x,11*T-3,8,1,"#a8a091");
  }
  paintLanding(p);
  for(let i=0;i<20;i++){
    const x=hash(i,5)%199+133,y=hash(7,i)%85+50;
    if(cell(x>>4,y>>4)==="grass")p(x,y,1,1,i%4===0?"#ffdf95":"#a4bc7b");
  }
  for (const [x,y] of [[14,8],[21,11],[23,6],[11,12]]) {
    const X=x*T+8,Y=y*T+8;
    p(X-4,Y+4,9,2,"#234143");p(X-1,Y-3,2,9,"#8a6653");
    p(X-4,Y-7,8,5,"#826c48");p(X-2,Y-6,4,3,"#f5c66c");
    p(X-1,Y-6,2,1,"#fff0ad");
  }
  shrine(p, 23*T-8, 4*T+2);
  bakeNightLight(ctx);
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
  const [cover, shadow, pilgrim, keeper, cottage, pilotFace, keeperFace, landing] = await Promise.all([
    generatedAsset("ferry-cover","月灯りの渡し守・表紙","./sample-ferryman.webp",240,160,"一枚絵"),
    generatedAsset("ferry-shadow","水鏡の影","./sample-ferryman-shadow.webp",48,48,"敵"),
    generatedAsset("ferry-pilot","ツキ・歩行","./sample-ferryman-walk.png",96,128,"歩行",true),
    generatedAsset("ferry-keeper","舟守・歩行","./sample-ferryman-keeper.png",96,128,"歩行",true),
    generatedAsset("ferry-cottage","舟守の小屋","./sample-ferryman-cottage.png",62,50,"配置物",true),
    generatedAsset("ferry-pilot-face","ツキ・顔","./sample-ferryman-pilot-face.png",40,40,"顔",true),
    generatedAsset("ferry-keeper-face","舟守・顔","./sample-ferryman-keeper-face.png",40,40,"顔",true),
    generatedAsset("ferry-landing","桟橋と渡し舟","./sample-ferryman-landing.png",64,40,"配置物",true)
  ]);
  const assets=[
    cover, shadow, pilotFace, keeperFace,
    canvasAsset("ferry-field","渡し場・夜",W*T,H*T,mapPaint),
    cottage, landing,
    {...pilgrim,cols:4,rows:4},
    {...keeper,cols:4,rows:4},
  ];
  const tiles=Array.from({length:W*H},(_,i)=>{
    const x=i%W,y=i/W|0,k=cell(x,y);
    return k==="woods"||k==="water"||x>=8&&x<=11&&y>=6&&y<=8?2:1;
  });
  for(const [x,y] of [[6,7],[7,7],[7,12],[8,13],[12,13],[14,6],[14,12],[24,7],[25,11],[24,12],[21,13],[23,14]])tiles[y*W+x]=2;
  const map={w:W,h:H,tiles};
  const event=(x,y,speaker,text,more={})=>({map:"main",x,y,speaker,text,enemy:-1,...more});
  project.name="月灯りの渡し守";
  project.map=map;
  project.events=[];
  project.world={...project.world,
    maps:[{id:"main",name:"月影の渡し場",chapter:1,map,background:"ferry-field",foreground:"",battle:"ferry-cover",portals:[],mobs:[],stamps:[{x:8,y:8,layer:"object",asset:"ferry-cottage"},
      {x:14,y:8,layer:"object",asset:"ferry-landing"}]}],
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
