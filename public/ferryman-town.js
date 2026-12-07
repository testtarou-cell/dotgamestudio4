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
const water=(x,y)=>y>=0&&y<H&&Math.abs(x-banks[y])<=2;
const bridge=(x,y)=>x>=15&&x<=21&&y>=9&&y<=10;
const seed=(x,y)=>(Math.imul(x+21,1597)^Math.imul(y+31,2837))>>>0;
const woods=(x,y)=>x<2||x>=28||y<2||y>=18;

export function ferrymanTown(makeAsset,paint){
  const assets=new Map(),stamps=[],tiles=Array(W*H).fill(1);
  const layers=[
    {role:"ground",id:"sl-paving",name:"草地・街路・川"},
    {role:"ground",id:"sl-rooms",name:"小屋の床・敷物"},
    {role:"object",id:"sl-buildings",name:"屋根・壁・柱・扉"},
    {role:"object",id:"sl-furnishings",name:"家具・荷場・灯り"},
    {role:"object",id:"sl-riverside",name:"木・草花・岩"},
  ];
  function stamp(id,name,x,y,layer,subLayer,painter,solid=false){
    if(!assets.has(id))assets.set(id,makeAsset(id,name,T,T,ctx=>painter(paint(ctx)),{category:layer==="ground"?"地形":"建物",indexed:true}));
    stamps.push({x,y,asset:id,layer,subLayer});
    if(solid)tiles[key(x,y)]=2;
  }
  const mat=(x,y)=>x>=5&&x<=6&&y>=4&&y<=6;
  function grass(p,variant){
    p(0,0,16,16,["#3d593e","#435d42","#374e3c"][variant]);
    for(let j=0;j<19;j++){
      const x=seed(j,variant)%15,y=seed(variant,j)%15;
      p(x,y,2,1,j%3?"#4c6946":"#2d4938");
      if(j%4===0)p(x,y+1,1,1,"#556b46");
    }
  }
  function stone(p,x,y,w,h,n){
    p(x,y,w,h,"#474e50");
    p(x+1,y+1,w-2,h-2,n%2?"#81877a":"#95998a");
    p(x+1,y+1,w-3,1,"#b2ae92");
  }
  function paving(p,mask){
    const on=(x,y)=>(x>=4&&x<12&&y>=4&&y<12)||(mask&1&&x>=4&&x<12&&y<8)||
      (mask&2&&y>=4&&y<12&&x>=8)||(mask&4&&x>=4&&x<12&&y>=8)||(mask&8&&y>=4&&y<12&&x<8);
    for(let y=0;y<16;y+=4)for(let x=0;x<16;x+=4)
      if(on(x+2,y+2)){
        p(x,y,4,4,"#6c715f");
        stone(p,x+(y%8?0:1),y,4-(y%8?0:1),3+(x+y)%2,seed(x,y));
      }
  }
  function river(p,mask,variant){
    p(0,0,16,16,["#1b3658","#1d4064","#224869"][variant]);
    for(let j=1;j<16;j+=3){
      const x=seed(j,variant)%10;
      p(x,j,3+(j%4),1,j%2?"#4e839d":"#376782");
    }
    if(mask&1)p(0,0,16,2,"#607173");
    if(mask&2)p(14,0,2,16,"#607173");
    if(mask&4)p(0,14,16,2,"#607173");
    if(mask&8)p(0,0,2,16,"#607173");
  }
  function floor(p,rug){
    p(0,0,16,16,rug?"#5a3b55":"#96704d");
    for(let y=0;y<16;y+=4){
      p(0,y,16,1,rug?"#734f65":"#5f493a");
      p(0,y+1,16,1,rug?"#a16678":"#bb905d");
      p(y%8?5:11,y+1,1,3,rug?"#ad807d":"#6f523d");
    }
  }
  function wall(p,kind){
    if(kind==="side"||kind==="screen"){
      p(0,0,16,16,kind==="side"?"#424858":"#856757");
      for(let x=1;x<16;x+=4)p(x,0,1,16,kind==="side"?"#707677":"#ae8c62");
      p(0,0,16,2,"#b0a082");p(0,14,16,2,"#352d37");
      return;
    }
    p(0,0,16,16,"#60564f");
    for(let y=2;y<14;y+=4)for(let x=0;x<16;x+=4)
      p(x,y,3,3,(x+y)%3?"#929085":"#78746d");
    p(0,0,16,3,"#4c3634");p(0,3,16,1,"#a37e5f");
    p(0,14,16,2,"#4b3735");
    if(kind==="post"){p(6,0,5,16,"#664335");p(6,1,1,14,"#b28c67");}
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
    const n=seed(x,y)%3;
    stamp("town-grass-"+n,"草地",x,y,"ground","sl-paving",p=>grass(p,n),woods(x,y));
    if(water(x,y)&&!bridge(x,y)){
      const mask=dirs.reduce((bits,[dx,dy],i)=>bits|(!water(x+dx,y+dy)?1<<i:0),0);
      const id="town-water-"+mask+"-"+n;
      stamps.pop();
      stamp(id,"川・岸の接続",x,y,"ground","sl-paving",p=>river(p,mask,n),true);
    }else if(lane.has(key(x,y))&&!house(x,y)&&!bridge(x,y)){
      const mask=dirs.reduce((bits,[dx,dy],i)=>bits|((lane.has(key(x+dx,y+dy))||bridge(x+dx,y+dy))?1<<i:0),0);
      stamp("town-road-"+mask,"石畳・接続 "+mask,x,y,"ground","sl-rooms",p=>paving(p,mask));
    }
    if(!house(x,y))continue;
    const rug=mat(x,y);
    stamp("town-floor-"+Number(rug),rug?"作業場の織物":"板張り床",x,y,"ground","sl-rooms",p=>floor(p,rug));
    const door=x===frontDoor[0]&&y===frontDoor[1];
    if(door){
      stamp("town-threshold","戸口の敷居",x,y,"object","sl-buildings",p=>{
        p(0,0,2,16,"#583b32");p(14,0,2,16,"#583b32");
        p(2,12,12,2,"#bd935d");p(2,14,12,2,"#704c3a");
      });
    }else if(y===3||y===8||x===4||x===11||x===7&&y<=5){
      const kind=x===7?"screen":x===4||x===11?"side":x===5||x===10?"post":"panel";
      stamp("town-wall-"+kind,"小屋の壁・"+kind,x,y,"object","sl-buildings",p=>wall(p,kind),true);
    }
  }
  for(const origin of [[25,11],[3,15]])for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    const [x,y]=[origin[0]+i,origin[1]+j];
    if(j<2){
      const kind=j===0?"edge":"eave";
      stamp("town-roof-"+kind,"板屋根・"+kind,x,y,"object","sl-buildings",p=>roof(p,kind),true);
    }else{
      const kind=i===1?"door":"panel";
      stamp("town-shop-"+kind,"店の正面・"+kind,x,y,"object","sl-buildings",p=>{
        wall(p,"panel");
        if(kind==="door"){
          p(4,2,8,13,"#443330");p(5,3,6,11,"#b27a48");p(9,8,2,2,"#edd09b");
        }else{p(4,4,8,7,"#432b2c");p(5,5,6,5,"#e3a85f");p(7,5,1,5,"#714433");}
      },true);
    }
  }
  return {assets:[...assets.values()],stamps,tiles,layers};
}
