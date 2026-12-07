// Original ferry district. Each stamp is one reusable tile or prop.
const W=30,H=20,T=16;
const banks=[19,19,18,18,18,18,17,17,17,18,18,19,19,20,20,20,19,19,18,18];
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
const key=(x,y)=>y*W+x;
const frontDoor=[9,8];
const house=(x,y)=>x>=4&&x<=11&&y>=3&&y<=8;
const lane=new Set();
for(let x=3;x<=25;x++)lane.add(key(x,10));
for(let y=8;y<=10;y++)lane.add(key(9,y));
for(let y=6;y<=11;y++)lane.add(key(23,y));
for(let y=10;y<=15;y++)lane.add(key(8,y));
for(const [x,y] of [[7,14],[7,15],[13,11],[24,9],[25,9],[24,10],[24,11]])lane.add(key(x,y));
const water=(x,y)=>Math.abs(x-banks[Math.max(0,Math.min(H-1,y))])<=2;
const bridge=(x,y)=>x>=15&&x<=21&&y>=9&&y<=10;
const seed=(x,y)=>(Math.imul(x+21,1597)^Math.imul(y+31,2837))>>>0;
const woods=(x,y)=>x<2||x>=28||y<2||y>=18;

export function ferrymanTown(makeAsset,paint,atlas){
  const assets=new Map(),stamps=[],tiles=Array(W*H).fill(1);
  const layers=[
    {role:"ground",id:"sl-paving",name:"草地・街路・川"},
    {role:"ground",id:"sl-rooms",name:"小屋の床・敷物"},
    {role:"object",id:"sl-buildings",name:"屋根・壁・柱・扉"},
    {role:"object",id:"sl-furnishings",name:"家具・荷場・灯り"},
    {role:"object",id:"sl-riverside",name:"木・草花・岩"},
  ];
  function stamp(id,name,x,y,layer,subLayer,painter,solid=false){
    if(!assets.has(id))assets.set(id,makeAsset(id,name,T,T,ctx=>painter(paint(ctx),ctx),{category:layer==="ground"?"地形":"建物",indexed:true}));
    stamps.push({x,y,asset:id,layer,subLayer});
    if(solid)tiles[key(x,y)]=2;
  }
  const mat=(x,y)=>x>=5&&x<=6&&y>=4&&y<=6;
  // Four opaque 64x64 materials, sampled on the same 16px world grid.
  const material=(ctx,col,row,u,v)=>ctx.drawImage(atlas,col*64+u*16,row*64+v*16,16,16,0,0,16,16);
  function paving(ctx,mask,u,v){
    const connected=dirs.filter((_,i)=>mask&(1<<i));
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const dx=x-7.5,dy=y-7.5;
      let distance=Math.hypot(dx,dy);
      for(const [vx,vy] of connected){
        if(dx*vx+dy*vy>0)distance=Math.min(distance,Math.abs(dx*vy-dy*vx));
      }
      const edge=(x===0||x===15||y===0||y===15)?0:seed(x+u*16,y+v*16)%3-1;
      if(distance>5.4+edge)continue;
      ctx.drawImage(atlas,64+u*16+x,v*16+y,1,1,x,y,1,1);
      if(distance>4.4+edge){
        ctx.fillStyle="rgba(54,55,38,.42)";ctx.fillRect(x,y,1,1);
      }
    }
  }
  // Reuse the same curved shoreline in each orientation.
  const corners=[[0,0],[15,0],[15,15],[0,15]];
  function river(p,ctx,mask,diagonals,u,v){
    material(ctx,0,1,u,v);
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      let distance=Math.min(mask&1?y:16,mask&2?15-x:16,mask&4?15-y:16,mask&8?x:16);
      for(const [i,[cx,cy]] of corners.entries()){
        const a=Math.abs(x-cx),b=Math.abs(y-cy);
        if(a>=5||b>=5)continue;
        const edges=(1<<i)|(1<<((i+3)%4));
        if((mask&edges)===edges&&a<4&&b<4)distance=4-Math.hypot(4-a,4-b);
        if(!(mask&edges)&&(diagonals&(1<<i)))distance=Math.min(distance,Math.hypot(a,b)+1);
      }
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
  function wall(p,ctx,kind){
    if(kind==="side"||kind==="screen"){
      ctx.save();ctx.translate(16,0);ctx.rotate(Math.PI/2);
      material(ctx,1,1,2,0);
      ctx.restore();
      p(0,0,16,16,kind==="side"?"rgba(31,33,41,.55)":"rgba(113,79,44,.22)");
      p(0,0,2,16,"#3a302c");p(2,0,1,16,"#9a7657");
      p(13,0,1,16,"#927455");p(14,0,2,16,"#392c2e");
      if(kind==="screen"){p(5,2,6,12,"rgba(205,165,100,.23)");p(7,2,1,12,"#533827");}
      return;
    }
    material(ctx,1,0,1,2);
    p(0,0,16,16,"rgba(112,95,71,.27)");
    p(0,0,16,2,"#48302b");p(0,2,16,1,"#ad7a52");p(0,3,16,1,"#78523b");
    p(0,14,16,2,"#4b3735");p(0,13,16,1,"#937250");
    if(kind==="post"){p(5,0,6,16,"#62402f");p(6,1,1,14,"#b28c67");p(9,2,1,12,"#382625");}
  }
  function roof(p,kind){
    p(0,0,16,16,"#3e4361");
    for(let y=0;y<16;y+=4)for(let x=0;x<16;x+=4){
      p(x,y,3,3,(x+y)%3?"#646988":"#727693");p(x,y+3,4,1,"#292d48");
    }
    if(kind==="edge"){p(0,0,16,2,"#b08b57");p(0,2,16,2,"#563d36");}
    if(kind==="eave"){p(0,12,16,4,"#583d37");p(0,12,16,1,"#a77954");}
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x%4,v=y%4,variant=u+"-"+v;
    if(water(x,y)&&!bridge(x,y)){
      const mask=dirs.reduce((bits,[dx,dy],i)=>bits|(!water(x+dx,y+dy)?1<<i:0),0);
      const diagonals=dirs.reduce((bits,[dx,dy],i)=>{
        const [ax,ay]=dirs[(i+3)%4];
        return bits|(!water(x+dx+ax,y+dy+ay)?1<<i:0);
      },0);
      stamp("town-water-"+mask+"-"+diagonals+"-"+variant,"川・岸の接続",x,y,"ground","sl-paving",
        (p,ctx)=>river(p,ctx,mask,diagonals,u,v),true);
    }else if(house(x,y)){
      const rug=mat(x,y);
      stamp("town-floor-"+Number(rug)+"-"+variant,rug?"作業場の織物":"板張り床",x,y,"ground","sl-rooms",
        (p,ctx)=>floor(p,ctx,rug,u,v));
    }else{
      stamp("town-grass-"+variant,"渡し場の草地",x,y,"ground","sl-paving",(_,ctx)=>material(ctx,0,0,u,v),woods(x,y));
      if(lane.has(key(x,y))&&!bridge(x,y)){
        const mask=dirs.reduce((bits,[dx,dy],i)=>bits|((lane.has(key(x+dx,y+dy))||bridge(x+dx,y+dy))?1<<i:0),0);
        stamp("town-road-"+mask+"-"+variant,"石畳・接続 "+mask,x,y,"ground","sl-rooms",(_,ctx)=>paving(ctx,mask,u,v));
      }
    }
    if(!house(x,y))continue;
    const door=x===frontDoor[0]&&y===frontDoor[1];
    if(door){
      stamp("town-threshold","戸口の敷居",x,y,"object","sl-buildings",p=>{
        p(0,0,2,16,"#583b32");p(14,0,2,16,"#583b32");
        p(2,12,12,2,"#bd935d");p(2,14,12,2,"#704c3a");
      });
    }else if(y===3||y===8||x===4||x===11||x===7&&y<=5){
      const kind=x===7?"screen":x===4||x===11?"side":x===5||x===10?"post":"panel";
      stamp("town-wall-"+kind,"小屋の壁・"+kind,x,y,"object","sl-buildings",(p,ctx)=>wall(p,ctx,kind),true);
    }
  }
  for(const origin of [[25,11],[3,15]])for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    const [x,y]=[origin[0]+i,origin[1]+j];
    if(j<2){
      const kind=j===0?"edge":"eave";
      stamp("town-roof-"+kind,"板屋根・"+kind,x,y,"object","sl-buildings",p=>roof(p,kind),true);
    }else{
      const kind=i===1?"door":"panel";
      stamp("town-shop-"+kind,"店の正面・"+kind,x,y,"object","sl-buildings",(p,ctx)=>{
        wall(p,ctx,"panel");
        if(kind==="door"){
          p(4,2,8,13,"#443330");p(5,3,6,11,"#b27a48");p(9,8,2,2,"#edd09b");
        }else{p(4,4,8,7,"#432b2c");p(5,5,6,5,"#e3a85f");p(7,5,1,5,"#714433");}
      },true);
    }
  }
  return {assets:[...assets.values()],stamps,tiles,layers};
}
