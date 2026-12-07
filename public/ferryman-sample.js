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

function canvasAsset(id, name, width, height, paint, options={}) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext("2d", {willReadFrequently:true});
  ctx.imageSmoothingEnabled = false;
  paint(ctx);
  return {id,name,category:"一枚絵",rows:1,cols:1,...options,
    dot:encodeDot(width,height,ctx.getImageData(0,0,width,height).data)};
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

function hut(p,x,y) {
  // 48×46 pixels, three tiles wide. The steps meet the walkable road.
  const ink="#192637", dark="#303541", shadow="#473c44";
  p(x+1,y+37,46,7,"#173137");
  p(x+5,y+24,38,16,ink);
  p(x+7,y+24,34,15,"#86664c");
  for(let i=0;i<4;i++)p(x+7,y+25+i*4,34,1,"#534c43");
  for(const dx of [7,38]){p(x+dx,y+23,3,16,"#423846");p(x+dx,y+25,1,13,"#ba8c55");}
  for(let row=0;row<21;row++){
    const inset=Math.max(0,12-Math.floor(row*0.70));
    const yy=y+2+row, ww=48-2*inset;
    p(x+inset,yy,ww,1,ink);
    if(ww<3)continue;
    p(x+inset+1,yy,ww-2,1,row%4===0?"#98706d":row%4===3?"#463a51":"#625067");
    for(let ridge=inset+4+(row>>2)%2;ridge<48-inset-2;ridge+=6)
      p(x+ridge,yy,1,1,row%4===1?"#876477":"#514560");
    if(row<17)p(x+inset+2,yy,1,1,"#b38d81");
  }
  p(x+18,y+1,12,2,"#ce9d80");p(x+14,y+3,20,2,"#886879");
  p(x+1,y+23,46,3,dark);p(x+2,y+24,44,1,"#bf8c70");
  p(x+18,y+27,12,13,shadow);
  p(x+20,y+28,8,12,"#1f2936");
  p(x+21,y+29,5,10,"#514350");p(x+24,y+34,1,2,"#edbe7a");
  for (const dx of [10,32]){
    p(x+dx,y+28,6,7,ink);p(x+dx+1,y+29,4,5,"#e7a85f");
    p(x+dx+1,y+29,2,3,"#ffe2a0");p(x+dx+3,y+29,1,5,"#895e52");
    p(x+dx+1,y+31,4,1,"#a16c50");
  }
  p(x+17,y+40,14,2,"#a58a73");p(x+15,y+42,18,2,"#707879");
  p(x+34,y+37,6,4,"#654d4a");p(x+35,y+37,4,1,"#c5946d");
  p(x+13,y+23,3,6,"#ac7754");p(x+12,y+27,5,5,"#7e5d49");
  p(x+13,y+28,3,3,"#ffce78");p(x+14,y+29,1,1,"#fff1af");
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
  hut(p, 9*T, 6*T-1);
  // The grass is broken up with hand-placed copses and shoreline details.
  for(const [x,y,tone] of [[6,7,1],[7,7,0],[7,12,1],[8,13,0],[12,13,1],
    [14,6,0],[14,12,0],[24,7,1],[25,11,1],[24,12,0],[21,13,1],[23,14,0]]){
    tree(p,x*T,y*T,tone);
  }
  for(let x=14*T;x<23*T;x+=16){
    p(x,9*T-2,8,3,"#a7a398");p(x+1,9*T-3,6,2,"#c3b99f");
    p(x,11*T-2,8,3,"#66696c");p(x,11*T-3,8,1,"#a8a091");
  }
  const pierX=15*T-3,pierY=7*T+10;
  p(pierX,pierY+5,29,4,"#20333f");p(pierX,pierY,27,6,"#947958");
  for(let i=2;i<26;i+=4)p(pierX+i,pierY,1,5,"#5d5145");
  for(let i of [1,20]){
    p(pierX+i,pierY-2,3,8,"#705949");p(pierX+i,pierY-2,3,2,"#d7a774");
  }
  const boatX=16*T-9,boatY=7*T+5;
  p(boatX+3,boatY+9,31,4,"#16353f");p(boatX,boatY+6,37,3,"#4e3f42");
  p(boatX+3,boatY+4,30,4,"#9d7654");p(boatX+7,boatY+5,22,2,"#544948");
  p(boatX+9,boatY+1,20,3,"#456e72");p(boatX+11,boatY-1,16,2,"#709a96");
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
}

// Four directions, four walk poses, at the engine's native 24×32 pixels.
function sprites(role) {
  const keeper=role==="keeper";
  return (ctx) => {
    const p=painter(ctx);
    for(let dir=0;dir<4;dir++)for(let frame=0;frame<4;frame++){
      const x=frame*24,y=dir*32,step=[0,2,0,-2][frame];
      const put=(dx,dy,w,h,c)=>p(x+dx,y+dy,w,h,c);
      const ink="#20223a", light=keeper?"#9fc5a0":"#d69161";
      const cloth=keeper?"#4d867b":"#92526b", shade=keeper?"#315461":"#563c60";
      const skin=keeper?"#e3b48d":"#f4c3a0";
      const profile=dir===1||dir===2, back=dir===3;
      const face=dir===1?8:dir===2?12:10;
      put(5,28,14,3,"#173237");put(7,29,10,2,"#112b33");
      put(8,23,4,5+step,ink);put(13,23,4,5-step,ink);
      put(8,26+step,4,2,"#977459");put(13,26-step,4,2,"#77584a");
      put(6,14,13,11,ink);put(5,16,14,7,ink);put(7,23,11,3,ink);
      put(7,15,11,9,cloth);put(6,17,4,5,cloth);put(16,17,2,6,shade);
      put(9,16,5,6,light);put(8,22,8,2,shade);
      if(back){put(9,16,7,6,ink);put(10,17,5,4,"#a97951");put(12,17,1,4,"#e3b377");}
      else {put(8,20,9,2,"#54404a");put(12,20,2,2,"#eaba73");}
      put(7,5,11,10,ink);put(8,4,9,2,ink);put(8,6,9,8,cloth);
      put(9,5,7,2,light);put(16,7,1,4,shade);
      if(!back){
        put(face-1,9,profile?5:6,5,skin);
        put(face+(dir===2?2:0),10,1,1,ink);
        if(!profile)put(face+3,10,1,1,ink);
        put(face,13,4,1,keeper?"#d1cbc0":"#bd7c73");
      }
      if(keeper){
        // A broad reed hat and folded green coat identify the ferryman.
        put(6,5,14,2,"#5e5447");put(4,7,17,2,ink);
        put(5,6,15,2,"#a49063");put(8,5,9,1,"#e0b982");
        put(7,13,4,2,"#d1cbc0");put(17,18,2,9,"#9a7854");
      } else {
        // A scarf, side satchel and lit lantern identify the player.
        put(8,14,8,2,"#cf775a");put(6,15,3,3,"#ab5962");
        const lx=dir===1?3:18, ly=19+step;
        put(lx,ly-1,3,1,"#d3a166");put(lx-1,ly,5,5,"#594350");
        put(lx,ly+1,3,3,"#f7b85b");put(lx+1,ly+1,1,2,"#fff0a1");
      }
    }
  };
}

async function generatedAsset(id,name,file,w,h,category) {
  const img=new Image();
  img.src=new URL(file,import.meta.url);
  await img.decode();
  return canvasAsset(id,name,w,h,ctx=>ctx.drawImage(img,0,0,w,h),{category});
}

export async function ferrymanSample(project) {
  const [cover, shadow] = await Promise.all([
    generatedAsset("ferry-cover","月灯りの渡し守・表紙","./sample-ferryman.webp",240,160,"一枚絵"),
    generatedAsset("ferry-shadow","水鏡の影","./sample-ferryman-shadow.webp",48,48,"敵")
  ]);
  const assets=[
    cover, shadow,
    canvasAsset("ferry-field","渡し場・夜",W*T,H*T,mapPaint),
    canvasAsset("ferry-pilot","ツキ・歩行",96,128,sprites("pilgrim"),{cols:4,rows:4,category:"歩行"}),
    canvasAsset("ferry-keeper","舟守・歩行",96,128,sprites("keeper"),{cols:4,rows:4,category:"歩行"}),
  ];
  const tiles=Array.from({length:W*H},(_,i)=>{
    const x=i%W,y=i/W|0,k=cell(x,y);
    return k==="woods"||k==="water"||x>=9&&x<=11&&y>=6&&y<=8?2:1;
  });
  for(const [x,y] of [[6,7],[7,7],[7,12],[8,13],[12,13],[14,6],[14,12],[24,7],[25,11],[24,12],[21,13],[23,14]])tiles[y*W+x]=2;
  const map={w:W,h:H,tiles};
  const event=(x,y,speaker,text,more={})=>({map:"main",x,y,speaker,text,enemy:-1,...more});
  project.name="月灯りの渡し守";
  project.map=map;
  project.events=[];
  project.world={...project.world,
    maps:[{id:"main",name:"月影の渡し場",chapter:1,map,background:"ferry-field",foreground:"",battle:"ferry-cover",portals:[],mobs:[]}],
    title:"ferry-cover", ending:"ferry-cover", battle:"ferry-cover",
    start:{x:11,y:10}, showGrid:false,showCollision:false,showMarkers:true,
    facingInteraction:true,fadeMs:150,combatAnimMs:200,uiSkin:"royal"};
  project.rpg={...project.rpg,assets,
    actors:[{name:"ツキ",hp:32,mp:8,atk:12,def:4,asset:"ferry-pilot"}],
    enemies:[{name:"水鏡の影",hp:27,atk:7,def:2,xp:6,gold:4,asset:"ferry-shadow"}],
    items:[{name:"月露のしずく",heal:18,price:0}],
    formations:[],quests:[],jobs:[],startPartyCount:1,standardMenu:true,
    eventRules:[
      event(11,9,"舟守","灯りが消えた。東の社へ。\n橋の影を払っておくれ。",{asset:"ferry-keeper",flag:"ferry_departed",rewardItem:0,rewardCount:1}),
      event(15,11,"石灯籠","この灯りは、\n帰る岸を示すためにある。",{dialogMode:"text"}),
      event(22,9,"水鏡の影","……帰る岸など、もうない。", {enemy:0,flag:"ferry_shadow",requires:"ferry_departed",asset:"ferry-shadow"}),
      event(23,6,"月の社","社に火が戻った。\n川向こうで、舟の鈴が鳴る。",{requires:"ferry_shadow",flag:"ferry_dawn",effect:"ending",dialogMode:"text"})
    ]};
  return project;
}
