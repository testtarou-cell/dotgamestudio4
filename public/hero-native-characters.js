// Original native pixel designs, rasterized on the target grid (not resized old sprites).
// Provisional visual revision. Original face/standing assets are deliberately kept.
import {encodeDot} from './sdot.js';
const defs=[
 ['アレン','hero','382936','77442f','b97941','e2ad61','623346','a64639','dc7650','e5b66b'],
 ['リリア','mage','41334d','7e609d','b496d1','e6c7eb','523e81','8a68b6','c5a2e2','f3e1b1'],
 ['ガルド','knight','343545','6d563d','ad8752','dec28a','434b5d','798c9a','bac8cc','e8bd63'],
 ['セラ','priest','44344a','9b6a3c','d7a75e','ffe4a6','504d88','9a9fc7','e4dce7','f2c56d'],
 ['旅商人','merchant','403328','795333','b58b58','e1bd79','324d47','558774','9bb891','e3ba66'],
 ['村の少女','girl','4b2e3c','874b3a','ba7651','e5ac77','743b62','b76588','edb3bd','ffe1a0'],
 ['巡回兵','guard','343e50','66778a','a0b2bf','dce1dc','2f4869','5075a0','87b2d6','e8c473'],
 ['老職人','elder','51443d','8d8884','c5b9a8','eee3cc','5d423a','916b50','c99a71','d9c2a0'],
 ['宿屋の女将','innkeeper','473139','73483a','a4694d','dca57d','693a4d','a96063','dc9988','f2dcb1'],
 ['漁師','fisher','403639','714b3a','a37855','d5aa77','2f4c63','517f97','9ababc','e5ce93']
];
const rgb=h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),255];
function raster(w,h){
 let a=new Uint8ClampedArray(w*h*4),colors=new Map();
 const dot=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=w||y<0||y>=h)return;if(!colors.has(c))colors.set(c,rgb(c));a.set(colors.get(c),(y*w+x)*4)};
 const rect=(x,y,ww,hh,c)=>{for(let yy=y;yy<y+hh;yy++)for(let xx=x;xx<x+ww;xx++)dot(xx,yy,c)};
 const line=(x,y,X,Y,c)=>{let n=Math.max(Math.abs(X-x),Math.abs(Y-y),1);for(let i=0;i<=n;i++)dot(x+(X-x)*i/n,y+(Y-y)*i/n,c)};
 const poly=(pts,c)=>{let lo=Math.min(...pts.map(p=>p[1])),hi=Math.max(...pts.map(p=>p[1]));for(let y=lo;y<=hi;y++){let xs=[];for(let i=0;i<pts.length;i++){let [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%pts.length];if((y1<=y&&y2>y)||(y2<=y&&y1>y))xs.push(x1+(y-y1)*(x2-x1)/(y2-y1))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)rect(Math.ceil(xs[i]),y,Math.max(0,Math.floor(xs[i+1])-Math.ceil(xs[i])+1),1,c)}for(let i=0;i<pts.length;i++)line(...pts[i],...pts[(i+1)%pts.length],c)};
 const shape=(pts,c,outline)=>{poly(pts,outline);let xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;poly(pts.map(([x,y])=>[x+Math.sign(cx-x),y+Math.sign(cy-y)]),c)};
 return {a,dot,rect,line,poly,shape};
}
function pose(def,dir,step=0,battle=false){
 const [name,kind,o,hd,hm,hl,cd,cm,cl,trim]=def;
 const W=battle?32:24,H=battle?40:32,offset=battle?4:0,oy=battle?6:0,r=raster(W,H);
 const mirror=dir===1;const front=dir===0,back=dir===3,side=!front&&!back;
 const X=x=>offset+(mirror?23-x:x),Y=y=>oy+y;
 const d=(x,y,c)=>r.dot(X(x),Y(y),c),f=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)d(xx,yy,c)},l=(x,y,X1,Y1,c)=>r.line(X(x),Y(y),X(X1),Y(Y1),c),p=(points,c)=>r.poly(points.map(([x,y])=>[X(x),Y(y)]),c),s=(points,c)=>r.shape(points.map(([x,y])=>[X(x),Y(y)]),c,o);
 const skin='e8b387',sh='ae6d56',sl='ffdda8',boot='55404b',bootLight='977361',eye='302a3e';
 const robe=['mage','priest','girl','innkeeper'].includes(kind),armored=['knight','guard'].includes(kind),longHair=['mage','priest','girl'].includes(kind),cape=kind==='hero'||kind==='knight';
 // Cloak and hair silhouette behind the figure.
 if(cape)s([[6,13],[17,13],[20,24],[17,27],[10,25],[4,27]],cd);
 if(longHair)s([[6,6],[17,6],[20,17],[19,23],[14,22],[10,20],[5,23],[3,17]],hd);
 if(longHair){l(6,12,5,20,hm);l(17,10,18,19,hm);l(7,12,6,17,hl)}
 // Legs and boots. Fixed lower anchor in all 12 walk frames.
 let left=step<0?1:0,right=step>0?1:0;
 let ax=side?8:6,bx=side?12:13;if(battle){ax=5;bx=14;left=0;right=0}
 for(let [x,lift] of [[ax,left],[bx,right]]){s([[x,22],[x+4,22],[x+5,28-lift],[x+5,30-lift],[x-1,30-lift],[x-1,27-lift]],cd);f(x,24,2,3-lift,cm);f(x,28-lift,4,2,boot);f(x-1,30-lift,6,1,o);f(x,28-lift,3,1,bootLight)}
 if(robe){s([[7,18],[16,18],[18,24],[19,27],[14,28],[10,27],[5,28],[4,26]],cd);p([[8,19],[14,19],[16,25],[15,26],[8,26],[6,25]],cm);l(8,21,7,25,cl);l(16,23,17,26,trim);f(7,26,9,1,cl)}
 // Tunic, shoulder and waist, with layered fabric or metal shading.
 s(side?[[8,12],[16,12],[18,16],[16,23],[7,23],[6,16]]:[[7,12],[16,12],[19,15],[17,23],[6,23],[4,15]],cd);
 p([[8,13],[15,13],[16,15],[15,20],[8,21],[7,16]],cm);l(8,14,8,19,cl);l(9,13,14,13,cl);l(16,16,15,20,cd);
 if(!back){f(10,14,3,2,trim);f(11,15,1,3,cl);l(8,21,16,21,o);f(10,21,3,2,trim);d(11,21,sl)}
 else{l(7,14,15,14,cl);l(11,15,11,20,trim);if(cape){p([[7,15],[16,15],[18,24],[5,24]],cm);l(8,16,7,23,cl);l(15,16,16,23,cd)}}
 // Arms, hands and cuff details.
 if(side){s([[12,14],[16,14],[18,17],[17,20],[14,21],[12,18]],cm);f(13,15,2,3,cl);f(15,19,3,2,skin);d(15,19,sl)}
 else for(let [x,shift] of [[3,step],[17,-step]]){let y=15+(battle?0:shift);s([[x+1,y-1],[x+4,y-1],[x+5,y+4],[x+3,y+6],[x,y+5]],cm);f(x+1,y,2,3,cl);f(x+1,y+4,3,2,skin);d(x+1,y+4,sl)}
 if(armored){s([[3,14],[7,13],[9,15],[8,17],[3,17]],cm);s([[15,13],[19,14],[21,17],[16,17]],cm);l(4,14,7,14,cl);l(16,14,19,15,cl);f(10,16,4,3,cl);f(11,17,2,1,cm)}
 // Head, hair clusters, directional facial detail.
 s([[7,3],[15,3],[19,7],[18,11],[16,14],[8,14],[5,11],[4,7]],hd);
 p([[7,4],[15,4],[17,6],[17,10],[15,12],[7,12],[6,9],[5,7]],hm);
 l(7,5,10,4,hl);l(12,4,16,6,hl);d(6,7,hl);d(16,8,hm);
 if(front){s([[7,7],[16,7],[17,10],[15,13],[9,13],[6,10]],skin);f(7,8,2,2,sl);f(10,8,4,1,sl);f(8,9,2,2,eye);f(14,9,2,2,eye);d(8,9,sl);d(14,9,sl);f(10,12,4,1,sh);d(11,11,sl);p([[5,7],[8,5],[12,6],[10,8],[8,7],[6,10]],hd);l(8,5,11,6,hl);p([[13,6],[16,5],[18,8],[16,9]],hm)}
 if(side){s([[13,7],[18,7],[19,10],[17,12],[13,13],[11,10]],skin);f(14,8,3,1,sl);f(16,9,2,2,eye);d(19,10,skin);f(16,12,2,1,sh);p([[5,7],[9,4],[15,5],[16,7],[12,9],[12,12],[7,12]],hm);l(7,6,11,5,hl);l(8,8,12,7,hd)}
 if(back){p([[6,7],[17,6],[18,10],[15,13],[8,13],[5,10]],hm);l(7,7,9,11,hl);l(12,6,14,10,hl);l(16,8,16,12,hd)}
 // Character-specific silhouette and accessories, instead of simple recolors.
 if(kind==='hero'){p([[5,6],[7,3],[9,4],[11,1],[13,4],[17,3],[16,6],[19,7],[14,8],[11,6],[8,8]],hd);l(8,4,11,3,hl);l(13,4,16,5,hm);if(!back){l(6,13,16,13,trim);d(11,14,sl)}else l(7,18,6,24,cl)}
 if(kind==='mage'){p([[5,6],[9,2],[14,2],[18,5],[17,7],[14,5],[8,6]],hm);l(8,3,13,3,hl);f(17,6,2,3,trim);d(18,7,sl);if(!back){f(9,14,5,1,trim);f(11,16,1,5,cl)}}
 if(kind==='knight'||kind==='guard'){s([[5,5],[8,2],[15,2],[19,6],[19,8],[5,8]],cm);l(8,3,15,3,cl);f(5,7,14,1,trim);if(back)f(10,8,3,5,cd);if(kind==='knight'){f(10,1,3,2,trim);l(11,2,11,6,cl)}}
 if(kind==='priest'){p([[4,6],[7,2],[16,2],[20,7],[18,10],[16,6],[8,6],[6,10]],cl);l(8,3,16,3,trim);f(11,4,2,3,trim);d(11,5,sl);if(!back){f(10,15,4,2,trim);f(11,18,2,7,cl)}}
 if(kind==='merchant'||kind==='fisher'){s([[3,6],[6,5],[7,2],[16,2],[18,5],[21,6],[20,8],[4,8]],hd);f(7,3,9,2,hm);f(5,6,15,1,trim);if(kind==='merchant')s([[3,18],[7,18],[8,25],[3,25]],hm);else l(19,13,20,27,hl)}
 if(kind==='girl'){f(17,4,3,3,trim);d(18,5,sl);l(6,14,16,14,cl);f(8,24,8,1,trim)}
 if(kind==='elder'){if(!back){p([[7,11],[16,11],[15,15],[12,17],[9,15]],hl);l(10,13,12,15,hm)}l(3,17,3,29,hd);l(4,17,4,28,hl)}
 if(kind==='innkeeper'){f(16,2,4,4,hd);l(17,2,19,4,hl);if(!back){p([[8,17],[15,17],[16,25],[7,25]],trim);l(8,18,8,24,sl)}}
 // Additional half-tones are native pixels, placed along cloth folds and hair.
 const blend=(a,b,t)=>rgb(a).slice(0,3).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');
 d(9,19,blend(cd,cm,.45));d(10,19,blend(cm,cl,.48));d(12,20,blend(cd,cm,.65));d(8,6,blend(hm,hl,.48));d(9,6,blend(hd,hm,.45));
 if(battle){ // Native battle pose with a weapon placed beside the body, oriented toward the enemy on the left.
   if(kind==='hero'||kind==='knight'){r.line(3,30,14,13,o);r.line(4,29,15,12,'d6dbe2');r.line(5,28,15,12,'f9efc6');r.line(2,27,8,31,trim);r.rect(5,29,3,3,hd);if(kind==='knight'){r.shape([[22,20],[29,18],[31,22],[29,29],[25,33],[21,28]],cm,o);r.line(25,20,25,30,trim);r.line(22,24,29,24,cl)}}
   else {r.line(5,9,5,34,o);r.line(6,10,6,34,hl);r.shape([[6,3],[10,7],[6,12],[2,7]],kind==='mage'?'9bd9ee':'f3d685',o);r.dot(5,6,'ffffff');r.line(4,13,8,13,trim)}
 }
 return r.a;
}
export function nativeCharacterAssets(){
 return defs.flatMap((def,i)=>{let isHero=i<4,index=isHero?i:i-4,base=(isHero?'hero-actor':'hero-npc')+index,w=72,h=128,rgba=new Uint8ClampedArray(w*h*4);for(let dir=0;dir<4;dir++)for(let j=0;j<3;j++){let a=pose(def,dir,j-1);for(let y=0;y<32;y++){let src=y*24*4,dst=((dir*32+y)*w+j*24)*4;rgba.set(a.subarray(src,src+24*4),dst)}}let walk={id:base+'-native2',name:def[0]+'・新規ドット歩行',category:'歩行',cols:3,rows:4,directionRows:[0,1,2,3],dot:encodeDot(w,h,rgba),displayWidth:24,displayHeight:32,sourceFrame:{width:24,height:32},artOrigin:'native-pixel-v2',replaces:base};
 return isHero?[walk,{id:'hero-fight'+index+'-native2',name:def[0]+'・専用戦闘ポーズ',category:'味方戦闘',cols:1,rows:1,dot:encodeDot(32,40,pose(def,1,0,true)),sourceFrame:{width:32,height:40},artOrigin:'native-pixel-v2'}]:[walk]})
}
export function installNativeCharacters(data,{force=false}={}){
 const assets=nativeCharacterAssets();for(let a of assets)if(!data.assets.some(v=>v.id===a.id))data.assets.push(a);
 const map=new Map(assets.filter(a=>a.replaces).map(a=>[a.replaces,a.id]));
 const remap=a=>{if(map.has(a.asset))a.asset=map.get(a.asset)};
 for(let a of data.actors||[]){let old=a.asset;remap(a);let m=/^hero-actor([0-3])(?:-native2)?$/.exec(old||'');if(m&&(!a.battleAsset||force))a.battleAsset='hero-fight'+m[1]+'-native2';}
 for(let m of data.maps||[])for(let a of m.mobs||[])remap(a);
 for(let e of data.eventRules||[])remap(e);
 for(let e of data.events||[])remap(e);
 return data;
}
