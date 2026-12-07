// Reusable pixel sprites and tile textures extracted from the original Hero artwork.
// Crop coordinates are in the 240x160 artwork preview coordinate system.
const terrain=[
 [[47,123],[58,100],[8,5],[173,128]], [[36,131],[100,87],[7,37],[181,92]],
 [[38,139],[162,130],[11,16],[23,95]], [[34,136],[88,116],[4,24],[196,130]],
 [[25,132],[123,85],[14,47],[96,115]], [[186,116],[197,97],[32,48],[36,113]],
 [[42,144],[84,97],[28,36],[185,128]], [[36,140],[131,108],[15,33],[213,117]],
 [[24,136],[96,110],[13,19],[203,100]], [[114,115],[93,118],[8,16],[93,118]],
 [[96,119],[123,115],[6,15],[123,115]], [[93,116],[105,117],[10,15],[105,117]]
];
// Individual cutouts. Polygon masks remove the surrounding landscape.
const shapes=[
 ['inn',0, [12,1,63,78], [[0,24],[23,0],[40,1],[63,27],[63,68],[54,78],[7,78],[7,55],[0,49]]],
 ['house',0,[174,36,51,50],[[0,21],[20,0],[37,4],[51,23],[51,46],[43,50],[5,50],[5,26]]],
 ['shop',0,[0,67,51,52],[[0,15],[17,0],[43,0],[51,16],[47,50],[0,52]]],
 ['tree',1,[0,0,45,76],[[0,0],[45,0],[42,18],[30,34],[27,50],[35,70],[28,76],[6,75],[12,48],[4,30],[0,20]]],
 ['pine',4,[0,31,37,66],[[17,0],[24,9],[22,12],[33,26],[29,28],[37,45],[31,47],[36,57],[23,64],[9,66],[0,56],[6,46],[0,44],[9,29],[3,27],[12,12]]],
 ['rock',2,[0,0,42,42],[[0,0],[34,0],[42,17],[37,35],[25,42],[0,39]]],
 ['crystal',2,[126,8,43,50],[[0,10],[12,0],[24,5],[43,0],[41,24],[35,39],[19,50],[8,40]]],
 ['ruin',3,[20,15,53,58],[[2,18],[10,3],[32,0],[47,8],[53,24],[53,58],[39,58],[39,30],[31,20],[20,20],[13,30],[13,58],[0,58]]],
 ['tower',4,[105,7,35,62],[[0,6],[7,0],[12,5],[23,5],[27,0],[35,5],[35,61],[0,62]]],
 ['fountain',7,[91,91,96,32],[[0,19],[12,5],[42,0],[71,2],[96,17],[89,29],[15,32]]],
 ['bed',9,[154,6,26,35],[[2,0],[24,0],[26,30],[21,35],[3,35],[0,30]]],
 ['table',10,[77,72,42,39],[[7,0],[35,0],[42,10],[42,27],[31,39],[8,39],[0,29],[0,11]]],
 ['shelf',10,[185,77,46,30],[[0,0],[46,0],[46,30],[0,30]]],
 ['altar',7,[0,65,37,51],[[0,0],[37,0],[37,51],[0,51]]],
 ['throne',11,[106,7,34,49],[[4,9],[11,0],[24,0],[30,9],[34,44],[27,49],[6,49],[0,44]]],
 ['crate',9,[1,2,17,21],[[0,0],[17,0],[17,21],[0,21]]],
 ['castle-tower',8,[184,8,35,64],[[3,20],[14,0],[23,0],[34,23],[35,64],[0,64]]],
 ['desert-tower',3,[184,5,37,60],[[1,2],[36,0],[37,60],[0,60]]],
 ['sky-tower',7,[0,0,35,65],[[0,0],[35,0],[35,65],[0,65]]],
 ['sea-tower',5,[17,8,25,44],[[0,9],[12,0],[25,9],[25,44],[0,44]]],
 ['fire-rock',6,[8,5,47,62],[[0,17],[12,0],[31,3],[47,23],[40,48],[23,62],[0,52]]],
 ['sky-crystal',7,[204,75,30,34],[[0,6],[29,0],[30,19],[19,34],[0,25]]],
 ['forest-crystal',1,[204,108,26,40],[[0,13],[7,0],[16,6],[22,0],[26,31],[18,40],[0,33]]],
 ['snow-rock',4,[173,87,53,41],[[0,24],[12,7],[32,0],[53,11],[53,40],[0,41]]],
 ['desert-rock',3,[0,73,38,45],[[0,4],[19,0],[38,15],[32,40],[12,45],[0,32]]]
];
const labels={inn:'宿屋',house:'民家',shop:'露店',tree:'樹木',pine:'雪の針葉樹',rock:'岩壁',crystal:'水晶',ruin:'古代遺跡',tower:'石塔',fountain:'石造広場',bed:'ベッド',table:'食卓',shelf:'家具棚',altar:'祭壇',throne:'玉座',crate:'木箱','castle-tower':'魔王城の塔','desert-tower':'砂漠の塔','sky-tower':'天空の柱','sea-tower':'海辺の塔','fire-rock':'火山の岩','sky-crystal':'天空の水晶','forest-crystal':'森の水晶','snow-rock':'雪の岩','desert-rock':'砂岩'};
const names=['村','森','洞窟','砂漠','雪原','海辺','火山','天空','魔王城','宿屋','民家','玉座'];
function inside(x,y,p){if(!p)return true;let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let [a,c]=p[i],[d,e]=p[j];if((c>y)!==(e>y)&&x<(d-a)*(y-c)/(e-c)+a)b=!b}return b}
function crop(source,box,mask,tw,th){let [x,y,w,h]=box,d=source.dot,raw=atob(d.pixels),palette=d.palette,indices=new Uint8Array(tw*th),opaque=new Uint8Array(tw*th),counts=new Uint32Array(256);for(let j=0;j<th;j++)for(let i=0;i<tw;i++){let u=(i+.5)*w/tw,v=(j+.5)*h/th,n=j*tw+i,px=Math.max(0,Math.min(d.width-1,Math.floor((x+u)*2))),py=Math.max(0,Math.min(d.height-1,Math.floor((y+v)*2)));let idx=raw.charCodeAt(py*d.width+px);indices[n]=idx;if(inside(u,v,mask)){opaque[n]=1;counts[idx]++}}let transparent=-1;if(mask){transparent=counts.indexOf(0);if(transparent<0){transparent=counts.indexOf(Math.min(...counts));let p=atob(palette),rgb=i=>{let n=p.charCodeAt(i*2)|p.charCodeAt(i*2+1)<<8;return [n>>11,(n>>5)&63,n&31]},a=rgb(transparent),best=Infinity,near=0;for(let i=0;i<256;i++)if(i!==transparent){let b=rgb(i),dist=a.reduce((s,v,j)=>s+(v-b[j])**2,0);if(dist<best){best=dist;near=i}}for(let i=0;i<indices.length;i++)if(opaque[i]&&indices[i]===transparent)indices[i]=near}for(let i=0;i<indices.length;i++)if(!opaque[i])indices[i]=transparent}
let binary='';for(let i=0;i<indices.length;i+=8192)binary+=String.fromCharCode(...indices.subarray(i,i+8192));return {format:'SDOT1',width:tw,height:th,encoding:'indexed8',palette,pixels:btoa(binary),transparent}}
export function addHeroArt(assets,maps){let src=Array.from({length:12},(_,i)=>assets.find(a=>a.id==='hero-map'+i));if(src.some(a=>!a||a.dot?.encoding!=='indexed8'))return;
let add=(id,name,category,dot)=>assets.push({id,name,category,cols:1,rows:1,dot});for(let [key,i,box,poly] of shapes){let [x,y,w,h]=box;let scale=Math.min(2,112/Math.max(w,h));add('hero-prop-'+key,labels[key],'マップオブジェクト',crop(src[i],box,poly,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))))}
for(let [i,m] of maps.entries()){let tiles=[];for(let t=0;t<4;t++){let [x,y]=terrain[i][t],ids=[];for(let v=0;v<3;v++){let id='hero-tile-'+i+'-'+t+'-'+v;add(id,names[i]+'・'+['地面','道・床','障害物','水・溶岩'][t]+' '+(v+1),'地形タイル',crop(src[i],[Math.min(232,x+v*2),Math.min(152,y+v%2*2),8,8],null,16,16));ids.push(id)}tiles.push(ids)}m.tileImages=tiles;for(let o of m.mapObjects||[]){let key=o.kind;if(key==='tower')key=({3:'desert-tower',5:'sea-tower',7:'sky-tower',8:'castle-tower'})[i]||key;if(key==='rock')key=({3:'desert-rock',4:'snow-rock',6:'fire-rock'})[i]||key;if(key==='crystal')key=({1:'forest-crystal',7:'sky-crystal'})[i]||key;o.asset='hero-prop-'+key}}
}
