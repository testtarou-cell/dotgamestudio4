import {dotCanvas,encodeDot} from "./sdot.js";
import {setBlockedPixel} from "./pixel-tools.js";

const W = 30, H = 20, T = 16;
const palette = {
  grass: ["#233c36", "#304b39", "#395641", "#557449"],
  water: ["#142443", "#203a63", "#286482", "#70aab2"],
  path: ["#725943", "#9a7951", "#b09467", "#c4a16a"]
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
  ["bells","岸辺の桔梗",28,22,[[9,9,0,0],[6,12,1,1],[20,6,1,0],[24,6,0,0],[24,10,1,0],[10,14,0,1]]],
  ["pampas","月光のススキ",27,28,[[16,3,1,0],[19,5,0,1],[14,13,0,0],[23,12,1,0],[15,16,1,1],[23,17,0,0]]],
  ["ledge","花の咲く護岸の段差",42,24,[[14,5,0,1],[20,4,1,1],[13,7,0,0],[20,12,1,0],[16,15,0,1]]],
  ["lotus","水面の睡蓮",24,13,[[19,2,1,1],[18,7,0,0],[19,13,1,0],[19,16,0,1]]]

];
const propId=(name,mirror,shade)=>`ferry-${name}-${mirror}${shade}`;
const landingLayout=[
  [8,8,"ferry-cottage",[3,31,55,18]],
  [14,8,"ferry-dock"],[16,8,"ferry-boat"],
  [12,8,"ferry-cargo",[7,12,20,9]],[22,5,"ferry-shrine",[5,19,37,26]],
  [15,11,"ferry-bridge-west"],[18,11,"ferry-bridge-east"],
  [10,10,"ferry-worn-stones"],[23,7,"ferry-worn-stones"],
  [11,8,"ferry-dock-barrels",[2,4,14,10]],[24,5,"ferry-lamp"],
  [13,8,"ferry-lamp"],[13,11,"ferry-lamp"],[21,11,"ferry-lamp"],[23,6,"ferry-lamp"],[8,12,"ferry-lamp"],
  ...vegetation.flatMap(([name,,w,h,points])=>points.map(([x,y,mirror,shade])=>{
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

function groundColor(x,y) {
  const n=hash(x,y), cellX=x>>4, cellY=y>>4;
  const kind=cell(cellX,cellY);
  const meadow=Math.sin(x*0.063+y*0.027)+Math.sin(y*0.11-x*0.019);
  let color=palette.grass[meadow<-.9?0:meadow>.85?2:1];
  const blade=hash(x>>1,y>>1)%59;
  if(blade<3&&((x+y)&1)===0)color=palette.grass[3];

  const low=Math.max(0,Math.min(H-2,Math.floor((y-8)/T)));
  const t=Math.max(0,Math.min(1,(y-8)/T-low));
  const center=(riverCenter[low]*(1-t)+riverCenter[low+1]*t+.5)*T;
  const u=x-center+40+Math.sin(y/9)*2;
  if(u>=0&&u<80){
    const distance=Math.min(u,79-u);
    const shore=3+Math.floor(Math.sin(y*.23)+Math.sin(y*.71));
    if(distance<shore){
      const seam=(y+(u<40?0:5))%13;
      return distance<1?"#758875":seam<2?"#303d46":seam<6?"#627063":"#485459";
    }
    const swell=Math.sin(y*.23+u*.053)+Math.sin(y*.47-u*.088);
    color=palette.water[distance<9?2:swell>.35?1:0];
    const stripe=Math.floor(y/2);
    const wave=hash(x>>2,stripe)%21;
    const reflection=16+4*Math.sin(y*.106)+3*Math.cos(y*.037);
    const moon=Math.abs(u-40+5*Math.sin(y*.084));
    if(moon<reflection&&wave<6&&((stripe*7)%11)<6)
      return moon<7&&wave<3?"#b2c8c2":moon<12?"#759398":"#426d84";
    if((y%7===0||y%13===0)&&wave<5)return palette.water[wave<2?3:2];
    return color;
  }

  if(kind!=="woods"&&kind!=="bridge"){
    const distance=pathDistance(x,y);
    if(distance<=(10+n%4)**2){
      const grains=hash(x>>1,y)%27;
      const curve=Math.sin(x*.12+y*.09)+Math.sin(y*.21-x*.042);
      color=grains<2?"#675743":grains>23?"#a2916e":palette.path[curve>.7?2:1];
    } else if(distance<225&&n%13<4)color="#62634b";
  }
  return kind==="woods"||pathDistance(x,y)<225?color:null;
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

const bridgeParts=[
  ["west",0,48,15],["east",48,64,18],
];
function bridgeAssets(art) {
  return bridgeParts.flatMap(([name,left,w])=>[["ferry-bridge-",0,48],["ferry-front-",21,27]]
    .map(([prefix,top,h])=>canvasAsset(prefix+name,top?"石橋の前景":"石橋の床と橋脚",w,h,ctx=>{
      ctx.drawImage(art,left,top,w,h,0,0,w,h);
    },{category:"配置物",indexed:true})));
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

function mapPaint(ctx,forest) {
  const p=painter(ctx);
  for(let y=0;y<H*T;y++)for(let x=0;x<W*T;x++){
    const color=groundColor(x,y);
    if(color)p(x,y,1,1,color);
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let kind=cell(x,y), X=x*T,Y=y*T,n=hash(x,y);
    if(kind==="woods"&&x%2===0&&y%2===0) {
      const size=30+n%9;
      ctx.drawImage(forest,X-4+n%5,Y-8,size,size);
    }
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

const grounds=[
  {role:"ground",id:"sl-turf",name:"草地・共通部品"},
  {role:"ground",id:"sl-waterway",name:"川・道・岸の接続"},
  {role:"object",id:"sl-buildings",name:"小屋・社・橋"},
  {role:"object",id:"sl-furnishings",name:"桟橋・荷場・灯り"},
  {role:"object",id:"sl-riverside",name:"木・草花・岩"},
];
function turfAsset(id,w,h,variant){
  return canvasAsset(id,`草地・${["草原","木陰","若草"][variant]}`,w,h,ctx=>{
    const p=painter(ctx);
    p(0,0,w,h,["#344b39","#2b4137","#3b553c"][variant]);
    for(let y=1;y<h;y+=2)for(let x=0;x<w;x+=2){
      const value=hash(x+variant*5,y)%23;
      if(value<4)p(x,y,value===0?2:1,1,value<2?"#465f41":"#2b4335");
    }
  },{category:"地形",indexed:true});
}
function groundPieces(forest){
  const source=document.createElement("canvas");
  source.width=W*T;source.height=H*T;
  const ctx=source.getContext("2d",{willReadFrequently:true});
  ctx.imageSmoothingEnabled=false;
  mapPaint(ctx,forest);
  const assets=new Map(),stamps=[];
  for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){
    const w=Math.min(4,W-x)*T,h=Math.min(4,H-y)*T,anchor=y+h/T-1;
    const variant=hash(x,y)%3;
    const turf=`ferry-turf-${w}-${variant}`;
    if(!assets.has(turf))assets.set(turf,turfAsset(turf,w,h,variant));
    stamps.push({x,y:anchor,layer:"ground",subLayer:"sl-turf",asset:turf});
    const pixels=ctx.getImageData(x*T,y*T,w,h);
    if(!pixels.data.some((value,i)=>i%4===3&&value))continue;
    const kind=`ferry-join-${x}-${y}`;
    assets.set(kind,canvasAsset(kind,`川・道・岸 ${x+1}・${y+1}`,w,h,chunk=>
      chunk.putImageData(pixels,0,0),{category:"地形"}));
    stamps.push({x,y:anchor,layer:"ground",subLayer:"sl-waterway",asset:kind});
  }
  return {assets:[...assets.values()],stamps};
}

function sceneLayer(id){
  if(/ferry-(?:cottage|shrine|bridge-)/.test(id))return "sl-buildings";
  if(/ferry-(?:dock|boat|cargo|lamp|worn-stones)/.test(id))return "sl-furnishings";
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
  const [cover, shadow, pilgrim, keeper, cottage, pilotFace, keeperFace, landing, shrine, stoneBridge, forest, guide, nagiFace, spiritFace, dawn] = await Promise.all([
    generatedAsset("ferry-cover","月灯りの渡し守・表紙","./sample-ferryman.webp",240,160,"一枚絵"),
    generatedAsset("ferry-shadow","水鏡の影","./sample-ferryman-river-spirit.png",64,64,"敵",true),
    generatedAsset("ferry-pilot","ツキ・歩行","./sample-ferryman-walk.png",96,128,"歩行",true),
    generatedAsset("ferry-keeper","舟守・歩行","./sample-ferryman-keeper.png",96,128,"歩行",true),
    generatedAsset("ferry-cottage","舟守の小屋","./sample-ferryman-cottage.png",62,50,"配置物",true),
    generatedAsset("ferry-pilot-face","ツキ・顔","./sample-ferryman-pilot-face.png",40,40,"顔",true),
    generatedAsset("ferry-keeper-face","舟守・顔","./sample-ferryman-keeper-face.png",40,40,"顔",true),
    loadImage("./sample-ferryman-landing.png"),
    generatedAsset("ferry-shrine","月の社","./sample-ferryman-shrine.png",48,48,"配置物",true),
    loadImage("./sample-ferryman-stonebridge.png"),
    loadImage("./sample-ferryman-grove.png"),
    generatedAsset("ferry-guide","水先案内のナギ","./sample-ferryman-nagi.png",16,24,"人物",true),
    generatedAsset("ferry-nagi-face","ナギ・顔","./sample-ferryman-nagi-face.png",40,40,"顔",true),
    generatedAsset("ferry-spirit-face","水鏡の影・顔","./sample-ferryman-spirit-face.png",40,40,"顔",true),
    generatedAsset("ferry-dawn-art","後日談・朝の渡し場","./sample-ferryman-dawn.webp",256,192,"一枚絵")
  ]);
  const ground=groundPieces(forest);
  const spirit=clearFigure(shadow.id,shadow.name,shadow);
  const assets=[
    cover, spirit, spiritBattleArt(spirit), pilotFace, keeperFace, clearFigure(guide.id,guide.name,guide), nagiFace, spiritFace, dawn,
    ...ground.assets,
    cottage, shrine,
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
    canvasAsset("ferry-dock-barrels","荷場の樽",16,16,ctx=>{
      const p=painter(ctx);
      for(const [x,y] of [[2,5],[8,3]]){
        p(x,y+2,7,8,"#3d3232");p(x+1,y+2,5,6,"#a06f4a");
        p(x+1,y,5,3,"#ba8c55");p(x+2,y+1,3,1,"#594430");
        p(x,y+5,7,1,"#5b6570");p(x+1,y+8,5,1,"#5b6570");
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
  const tiles=Array.from({length:W*H},(_,i)=>{
    const x=i%W,y=i/W|0,k=cell(x,y);
    return k==="woods"||k==="water"?2:1;
  });
  const map={w:W,h:H,tiles};
  const pixelCollision=stampCollision(map,assets);
  const event=(x,y,speaker,text,more={})=>({map:"main",x,y,speaker,text,enemy:-1,...more});
  project.name="月灯りの渡し守";
  project.map=map;
  project.events=[];
  project.world={...project.world,
    maps:[{id:"main",name:"月影の渡し場",chapter:1,map,pixelCollision,stampSubLayers:grounds,spriteWidth:20,spriteHeight:28,background:"",foreground:"",battle:"ferry-arena",portals:[],mobs:[],stamps:[...ground.stamps,...landingLayout.map(([x,y,asset])=>({x,y,layer:"object",subLayer:sceneLayer(asset),asset})),...bridgeParts.map(([name,,,x])=>({x,y:11,layer:"front",asset:"ferry-front-"+name}))]}],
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
      event(11,9,"舟守",`船が戻らなくなったのは、
橋の灯りが消えた晩からだ。
まず川岸の石灯籠を頼む。
そこに月の火を残してある。`,{asset:"ferry-keeper",solid:true,speakerActor:1,faceIndex:0,flag:"ferry_departed",rewardItem:0,rewardCount:1}),
      event(8,14,"水先案内のナギ",`川音を聞いてみて。
橋の下だけ、音がしないの。
石灯籠の火をかざすと、
川が隠した姿が見えるよ。`,{asset:"ferry-guide",solid:true,portrait:"ferry-nagi-face"}),
      event(13,9,"古い道標","東へ行けば月の社。 西の小屋は舟守の家。",{dialogMode:"text"}),
      event(13,11,"石灯籠",`石の奥に青い火がともる。
橋の向こうから声がした。
『その灯りを持って来い』`,{requires:"ferry_departed",flag:"ferry_signal",dialogMode:"text"}),
      event(22,9,"水鏡の影","……帰る岸など、もうない。",{enemy:0,flag:"ferry_shadow",requires:"ferry_signal",asset:"ferry-shadow",portrait:"ferry-spirit-face",solid:true,displayWidth:32,displayHeight:48}),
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
      event(25,9,"対岸の札","段差の先に月の社。 灯を供えて渡し舟を迎えよ。",{dialogMode:"text"}),
      event(23,6,"月の社",`月の火が社に戻った。
橋の下に波の音が帰ってくる。
舟の鈴が一度鳴った。
今夜も、帰る岸がある。`,{requires:"ferry_bridge_scene",flag:"ferry_dawn",effect:"ending",dialogMode:"text"})
    ]};
  return project;
}
