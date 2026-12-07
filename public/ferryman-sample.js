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
  p(x-3,y+25,46,7,"#152d34");
  p(x,y+9,39,18,"#49504c");p(x+2,y+11,35,14,"#786950");
  for(let i=0;i<12;i++)p(x+(i%3),y+i,39-2*(i%3),1,
    ["#3b3e4b","#66595b","#855f60","#b2766b"][i%4]);
  p(x-2,y+11,43,2,"#302c37");
  p(x+17,y+16,8,12,"#323d41");p(x+18,y+17,5,9,"#4b4444");
  for (let dx of [5,29]){
    p(x+dx,y+16,5,6,"#4b3e42");p(x+dx+1,y+17,3,4,"#ffd788");
    p(x+dx+2,y+17,1,4,"#876351");p(x+dx+1,y+19,3,1,"#876351");
  }
  p(x+17,y+28,8,2,"#ae9169");
}

function mapPaint(ctx) {
  const p=painter(ctx);
  for(let y=0;y<H*T;y++)for(let x=0;x<W*T;x++){
    const kind=cell(x>>4,y>>4), n=hash(x,y);
    const patch=hash(x>>3,y>>3)%7;
    let color=palette.grass[patch<2?0:patch<5?1:2];
    if(n%137<5)color=palette.grass[3];
    if(kind==="path"){
      color=palette.path[1];
      if(n%25<4)color=palette.path[n%2?0:2];
      if(y%16===0||y%16===15)color=palette.path[0];
    }
    if(kind==="water"){
      const u=x-((16+Math.floor(((y>>4)-10)/4))*T);
      const edge=u<4||u>=60;
      color=edge?"#416067":palette.water[u<11||u>53?1:0];
      const wave=(x+((y>>3)*19))%41;
      if((y%9===0||y%9===1)&&wave<14)color=palette.water[wave<5?3:2];
      if(n%229===0)color="#9abfa1";
    }
    if(kind==="bridge"){
      const joint=(x+(y>>3)*7)&15, stripe=y%16;
      color=(stripe===0||stripe===8||joint===0)?"#4b4a4b":joint===1||stripe===1?"#a8a092":"#827e74";
      if(n%29===0)color="#65816a";
    }
    p(x,y,1,1,color);
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let kind=cell(x,y), X=x*T,Y=y*T,n=hash(x,y);
    if(kind==="woods")tree(p,X,Y,n&1);
    if(kind==="grass"&&n%5===0){
      p(X+8,Y+7,1,5,"#6d9160");p(X+7,Y+6,3,2,["#d693a9","#a9c781","#e6be7d"][n%3]);
      p(X+11,Y+12,3,1,"#60a07c");p(X+2,Y+4,2,1,"#649271");
    }
    if(kind==="water"&&n%5===0){p(X+2,Y+8,9,1,"#56919a");p(X+6,Y+9,4,1,"#39778c");}
  }
  hut(p, 9*T, 6*T);
  // The grass is broken up with hand-placed copses and shoreline details.
  for(const [x,y,tone] of [[6,7,1],[7,7,0],[7,12,1],[8,13,0],[12,13,1],
    [14,6,0],[14,12,0],[24,7,1],[25,11,1],[24,12,0],[21,13,1],[23,14,0]]){
    tree(p,x*T,y*T,tone);
  }
  for(let x=14*T;x<23*T;x+=16){
    p(x,9*T-2,8,3,"#a7a398");p(x+1,9*T-3,6,2,"#c3b99f");
    p(x,11*T-2,8,3,"#66696c");p(x,11*T-3,8,1,"#a8a091");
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
  const x=23*T+1,y=5*T+4;
  p(x-9,y+5,35,9,"#344b55");p(x-4,y+1,26,9,"#4c6871");
  p(x,y-2,18,9,"#688892");p(x+7,y-7,4,8,"#9cc2b9");p(x+8,y-8,2,6,"#f4e1a2");
}

function sprites(paint,tone,hood) {
  return (ctx) => {
    const p=painter(ctx);
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      const x=col*24,y=row*32,step=[0,1,0,-1][col];
      p(x+5,y+28,14,3,"#18313b");
      p(x+8,y+21,3,8+step,"#2a3545");p(x+13,y+21,3,8-step,"#253143");
      p(x+6,y+13,12,11,hood);p(x+8,y+14,7,9,tone);
      p(x+10,y+18,4,2,"#ddae63");
      p(x+7,y+5,10,9,hood);p(x+8,y+4,8,3,tone);
      if(row!==3){p(x+9,y+9,6,5,"#e9b997");p(x+(row===1?9:13),y+10,1,1,"#322d45");}
      p(x+17,y+20+step,4,5,"#a77648");p(x+18,y+21+step,2,3,"#ffe596");
    }
    if(paint)paint(p);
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
    canvasAsset("ferry-pilot","ツキ・歩行",96,128,sprites(null,"#ad6b52","#765067"),{cols:4,rows:4,category:"歩行"}),
    canvasAsset("ferry-keeper","舟守・歩行",96,128,sprites(null,"#507b73","#3f6269"),{cols:4,rows:4,category:"歩行"}),
  ];
  const tiles=Array.from({length:W*H},(_,i)=>{
    const x=i%W,y=i/W|0,k=cell(x,y);
    return k==="woods"||k==="water"||x>=9&&x<=11&&y>=6&&y<=7?2:1;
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
