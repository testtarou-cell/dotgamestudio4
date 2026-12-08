// Original ferry district. Each stamp is one reusable tile or prop.
const W=30,H=20,T=16;
const banks=[19,19,18,18,18,18,17,17,17,18,18,19,19,20,20,20,19,19,18,18];
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
const key=(x,y)=>y*W+x;
const inMap=(x,y)=>x>=0&&x<W&&y>=0&&y<H;
// Plans use . for boards, m for a mat, spaces for outdoor cells, and roomParts for structure.
const roomPlans=[
  {x:4,y:3,rows:[
    "L==+===R",
    "[mm|...]",
    "[mm!...]",
    "[mm....]",
    "[......]",
    "l____d_r",
  ]},
  {x:24,y:12,rows:[
    "L===R",
    "[...]",
    "amm.]",
    "l__.]",
    "  [.]",
    "  l_r",
  ]},
];
const roomParts={
  L:"back-west","=":"panel","+":"column",R:"back-east",
  "[":"west","]":"east","|":"screen","!":"screen-foot",
  l:"front-west","_":"front",d:"sill",a:"side-sill",r:"front-east",
};
const lane=new Set();
for(let x=3;x<=25;x++)lane.add(key(x,10));
for(let y=8;y<=10;y++)lane.add(key(9,y));
for(let y=6;y<=11;y++)lane.add(key(23,y));
for(let y=10;y<=15;y++)lane.add(key(8,y));
for(const [x,y] of [[7,14],[7,15],[13,11],[24,9],[25,9],[24,10],[24,11],[23,12],[23,13],[23,14]])lane.add(key(x,y));
const plaza=(x,y)=>y===9&&x>=9&&x<=11||y===10&&x>=8&&x<=12;
const paved=(x,y)=>inMap(x,y)&&(lane.has(key(x,y))||plaza(x,y)||bridge(x,y));
const water=(x,y)=>Math.abs(x-banks[Math.max(0,Math.min(H-1,y))])<=2;
const bridge=(x,y)=>x>=15&&x<=21&&y>=9&&y<=10;
const seed=(x,y)=>(Math.imul(x+21,1597)^Math.imul(y+31,2837))>>>0;
// Lay out the forest masses before placing individual foreground trees.
const woods=(x,y)=>x<2||x>=28||y<2||y>=18||
  x<=3&&y>=2&&y<=5||x>=25&&y<=2||x>=10&&x<=13&&y>=17;
const corners=[[0,0],[15,0],[15,15],[0,15]];

function neighbours(x,y,outside){
  let sides=0,diagonals=0;
  for(const [i,[dx,dy]] of dirs.entries()){
    const [ax,ay]=dirs[(i+3)%4];
    if(outside(x+dx,y+dy))sides|=1<<i;
    if(outside(x+dx+ax,y+dy+ay))diagonals|=1<<i;
  }
  return [sides,diagonals];
}

// Each 8x8 quadrant uses two edge neighbours and their shared diagonal.
function edgeDistance(x,y,sides,diagonals){
  const corner=y<8?(x<8?0:1):(x<8?3:2);
  const [cx,cy]=corners[corner];
  const a=Math.abs(x-cx),b=Math.abs(y-cy);
  const horizontal=sides&(y<8?1:4);
  const vertical=sides&(x<8?8:2);
  if(horizontal&&vertical)return a<6&&b<6?6-Math.hypot(6-a,6-b):Math.min(a,b);
  if(horizontal)return b;
  if(vertical)return a;
  return diagonals&(1<<corner)?Math.hypot(a,b)+1:16;
}

export function ferrymanTown(makeAsset,paint,atlas,architecture){
  const assets=new Map(),stamps=[],tiles=Array(W*H).fill(1);
  const layers=[
    {role:"ground",id:"sl-paving",name:"草地・街路・川"},
    {role:"ground",id:"sl-paths",name:"石畳・小広場"},
    {role:"ground",id:"sl-rooms",name:"小屋の床・敷物"},
    {role:"object",id:"sl-forest",name:"森の輪郭・樹冠"},
    {role:"object",id:"sl-buildings",name:"屋根・壁・柱・扉"},
    {role:"object",id:"sl-furnishings",name:"家具・荷場・灯り"},
    {role:"object",id:"sl-riverside",name:"木・草花・岩"},
  ];
  function stamp(id,name,x,y,layer,subLayer,painter,solid=false){
    if(!assets.has(id))assets.set(id,makeAsset(id,name,T,T,ctx=>painter(paint(ctx),ctx),{category:layer==="ground"?"地形":"建物",indexed:true}));
    stamps.push({x,y,asset:id,layer,subLayer});
    if(solid)tiles[key(x,y)]=2;
  }
  const roomCells=new Map();
  for(const {x,y,rows} of roomPlans)for(const [dy,row] of rows.entries())
    for(const [dx,part] of [...row].entries())if(part!==" ")roomCells.set(key(x+dx,y+dy),part);
  // Four opaque 64x64 materials, sampled on the same 16px world grid.
  const material=(ctx,col,row,u,v)=>ctx.drawImage(atlas,col*64+u*16,row*64+v*16,16,16,0,0,16,16);
  function paving(ctx,mask,u,v,wide){
    const connected=dirs.filter((_,i)=>mask&(1<<i));
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const dx=x-7.5,dy=y-7.5;
      let distance=Math.hypot(dx,dy);
      for(const [vx,vy] of connected){
        if(dx*vx+dy*vy>0)distance=Math.min(distance,Math.abs(dx*vy-dy*vx));
      }
      const edge=(x===0||x===15||y===0||y===15)?0:seed(x+u*16,y+v*16)%3-1;
      const radius=wide?Math.min(8.2,6.4+Math.min(x,y,15-x,15-y)):6.4;
      if(distance>radius+edge)continue;
      ctx.drawImage(atlas,64+u*16+x,v*16+y,1,1,x,y,1,1);
      if(distance>radius-1+edge){
        ctx.fillStyle="rgba(54,55,38,.42)";ctx.fillRect(x,y,1,1);
      }
    }
  }
  function river(p,ctx,mask,diagonals,u,v){
    material(ctx,0,1,u,v);
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const distance=edgeDistance(x,y,mask,diagonals);
      if(distance>=5)continue;
      const noise=seed(x+u*16,y+v*16)%3;
      if(distance<1+(noise===2?1:0)){
        ctx.drawImage(atlas,u*16+x,v*16+y,1,1,x,y,1,1);
      }else if(distance<2+noise){
        const shade=seed(x>>1,y>>1)%4;
        p(x,y,1,1,["#485554","#61716b","#7c8470","#4e605e"][shade]);
      }else if(distance<4+noise){
        p(x,y,1,1,noise===1?"#39637a":"#304d61");
      }
    }
  }
  function forest(p,mask,diagonals,u,v){
    const foliage=["#172a29","#20372f","#2c4938","#3d5a43","#52694c"];
    const crowns=[];
    // A 64px repeat makes adjoining tiles share the same crowns.
    for(let j=v*2-1;j<=v*2+2;j++)for(let i=u*2-1;i<=u*2+2;i++){
      const noise=seed((i+8)%8,(j+8)%8);
      crowns.push([i*8+(noise%7)-3,j*8+((noise>>>5)%7)-3,4.7+(noise%6)*.62,(noise>>>4)%2]);
    }
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const clearance=edgeDistance(x,y,mask,diagonals);
      if(clearance<2+(seed(x,y)%3)*0.55)continue;
      const wx=u*16+x,wy=v*16+y;
      let depth=0;
      for(const [cx,cy,radius,light] of crowns){
        const dx=wx-cx,dy=wy-cy;
        if(Math.hypot(dx,dy*1.16)>=radius)continue;
        const glint=Math.hypot(dx+1.4,(dy+1.7)*1.35);
        const tone=glint<radius*.43?3+light:glint<radius*.78?2:1;
        depth=Math.max(depth,tone);
      }
      p(x,y,1,1,foliage[Math.max(0,depth-(seed(wx,wy)%5===0?1:0))]);
    }
  }
  function floor(p,ctx,rug,u,v){
    material(ctx,1,1,u,v);
    if(!rug)return;
    p(0,0,16,16,"#753e59");
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const diamond=Math.abs(x%8-3)+Math.abs(y%8-3);
      if(diamond===3||diamond===4)p(x,y,1,1,diamond===3?"#a56369":"#55324c");
      if(diamond===0)p(x,y,1,1,"#d29a6e");
    }
  }
  const masonry=(ctx,col,row,u=0,v=0)=>ctx.drawImage(architecture,col*32+u*16,row*32+v*16,16,16,0,0,16,16);
  function beam(p,x,y,w,h){
    p(x,y,w,h,"#392623");p(x,y,w,1,"#d09962");
    p(x,y+1,w,1,"#976443");p(x,y+h-1,w,1,"#291f23");
  }
  function post(p,x,y,h){
    p(x,y,4,h,"#3b2525");p(x+1,y,1,h,"#b48355");p(x+2,y,1,h,"#815539");
    p(x,y+h-3,4,3,"#584649");p(x+1,y+h-3,2,1,"#a09383");
  }
  function wall(p,ctx,kind,band){
    if(kind==="side-sill"){
      post(p,0,0,5);post(p,0,11,5);p(0,5,3,6,"#ad7f57");
      return;
    }
    if(kind==="west"||kind==="east"){
      masonry(ctx,0,1,Number(kind==="east"),band);
      p(0,0,16,16,"rgba(24,22,26,.32)");
      const inner=kind==="east"?0:12;
      const outer=kind==="east"?12:0;
      p(inner,0,4,16,"#452e2c");p(inner+2,0,1,16,"#a47350");
      p(outer,0,4,16,"#524345");p(outer+1,0,1,16,"#80766a");
      return;
    }
    if(kind==="front"||kind==="sill"||kind==="front-west"||kind==="front-east"){
      if(kind==="sill"){
        beam(p,0,11,16,4);p(3,9,10,2,"#9d7550");
      }else{
        p(0,8,16,4,"#69493e");p(0,8,16,1,"#a98164");
        beam(p,0,11,16,5);
        if(kind==="front-west")post(p,1,4,12);
        if(kind==="front-east")post(p,11,4,12);
      }
      return;
    }
    if(kind==="screen"||kind==="screen-foot"){
      masonry(ctx,0,1,1,band);
      for(const x of [3,9]){p(x,2,4,10,"#b0946c");p(x+1,3,2,8,"#c6aa7c");}
      p(0,0,2,16,"#4a2c24");p(14,0,2,16,"#4a2c24");
      if(kind==="screen-foot"){beam(p,0,11,16,5);post(p,1,8,8);post(p,11,8,8);}
      return;
    }
    masonry(ctx,1,1,band,0);
    const renderPanel=kind!=="back-west"&&kind!=="back-east";
    if(renderPanel){
      ctx.save();ctx.beginPath();ctx.rect(0,4,16,8);ctx.clip();
      masonry(ctx,1,0,band,0);ctx.restore();
      p(0,4,16,1,"#ac9477");
    }
    beam(p,0,0,16,4);beam(p,0,11,16,3);
    if(kind==="back-west"||kind==="column")post(p,0,2,14);
    if(kind==="back-east")post(p,12,2,14);
  }
  function roof(p,ctx,part,side,band){
    masonry(ctx,0,0,band,Number(part==="eave"));
    if(part==="ridge"){
      // The far slope is visually shorter and darker. The ridge catches light.
      p(0,0,16,5,"rgba(13,18,32,.52)");
      p(0,5,16,3,"#354562");p(0,5,16,1,"#a2adb4");p(0,7,16,1,"#141f34");
    }
    if(part==="eave"){
      p(0,11,16,1,"#78899d");p(0,12,16,1,"#222d40");
      for(let x=1;x<16;x+=4)p(x,11,2,1,"#b6b5ae");
      beam(p,0,13,16,3);
    }
    if(side!=="span"){
      const edge=side==="left"?0:13;
      p(edge,0,3,16,"#2b2c40");p(edge+1,0,1,16,"#8a8290");
      if(part==="ridge"){p(edge,0,3,2,"#b18b65");}
    }
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x%4,v=y%4,variant=u+"-"+v;
    const part=roomCells.get(key(x,y));
    if(water(x,y)&&!bridge(x,y)){
      const [mask,diagonals]=neighbours(x,y,(a,b)=>!water(a,b));
      stamp("town-water-"+mask+"-"+diagonals+"-"+variant,"川・岸の接続",x,y,"ground","sl-paving",
        (p,ctx)=>river(p,ctx,mask,diagonals,u,v),true);
    }else if(part){
      const rug=part==="m";
      stamp("town-floor-"+Number(rug)+"-"+variant,rug?"作業場の織物":"板張り床",x,y,"ground","sl-rooms",
        (p,ctx)=>floor(p,ctx,rug,u,v));
    }else{
      stamp("town-grass-"+variant,"渡し場の草地",x,y,"ground","sl-paving",(_,ctx)=>material(ctx,0,0,u,v),woods(x,y));
      if(woods(x,y)){
        const [mask,diagonals]=neighbours(x,y,(a,b)=>!woods(a,b)||water(a,b));
        stamp("town-wood-"+mask+"-"+diagonals+"-"+variant,"森・樹冠の接続",x,y,"object","sl-forest",
          p=>forest(p,mask,diagonals,u,v));
      }
      if(paved(x,y)&&!bridge(x,y)){
        const [mask]=neighbours(x,y,(a,b)=>paved(a,b)||roomCells.get(key(a,b))==="side-sill"||roomCells.get(key(a,b))==="sill");
        const wide=plaza(x,y);
        stamp("town-road-"+mask+"-"+variant+"-"+Number(wide),"石畳・接続 "+mask,x,y,"ground","sl-paths",
          (_,ctx)=>paving(ctx,mask,u,v,wide));
      }
    }
    const kind=roomParts[part];
    if(kind){
      const band=(x+y)%2;
      stamp("town-wall-"+kind+"-"+band,"室内の共通部品・"+kind,x,y,"object","sl-buildings",
        (p,ctx)=>wall(p,ctx,kind,band),kind!=="sill"&&kind!=="side-sill");
    }
  }
  for(const [left,top] of [[3,15]])for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const x=left+i,y=top+j;
    const side=i===0?"left":i===3?"right":"span";
    if(j<2){
      const part=j===0?"ridge":"eave",band=i%2;
      stamp("town-roof-"+part+"-"+side+"-"+band,"瓦屋根・"+part+"・"+side,x,y,"object","sl-buildings",
        (p,ctx)=>roof(p,ctx,part,side,band),true);
    }else{
      const facade=i===1?"door":i===2?"window":side;
      stamp("town-shop-"+facade,"工房の正面・"+facade,x,y,"object","sl-buildings",(p,ctx)=>{
        wall(p,ctx,side==="left"?"back-west":side==="right"?"back-east":"panel",i%2);
        if(facade==="door"){
          p(2,2,12,14,"#352527");p(4,3,8,12,"#925b3d");
          p(5,3,1,11,"#cc9254");p(8,5,1,9,"#5d3a2a");
          p(10,9,1,1,"#f0c681");p(3,15,10,1,"#a28b73");
        }else if(facade==="window"){
          p(2,3,12,9,"#4a3127");p(4,4,8,6,"#d99856");
          p(5,5,6,4,"#efc780");p(7,4,1,6,"#855433");
        }
      },true);
    }
  }
  return {assets:[...assets.values()],stamps,tiles,layers};
}
