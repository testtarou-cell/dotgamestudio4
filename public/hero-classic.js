// Native-resolution indexed RGB565 assets. No photographs or perspective crops.
const themes=['village','forest','cave','desert','snow','sea','fire','sky','castle','inn','home','throne','world'];
const labels=['リーフ村','精霊の森','水晶の洞窟','砂漠の神殿','雪原の砦','海辺の王国','炎の山','天空の聖堂','魔王城','宿屋','民家','玉座の間','世界地図'];
const colors=[
 ['426f3b','59894a','76a957','9bbd68','826749','ac9068','cbb58b','e0cba1','254b37','315c3a','477941','6b9d50','17466b','237ba5','56b6cf','a1dedc'],
 ['264d36','386b40','528a43','7caa55','5c4d38','89704b','b49b6c','d6b981','17352b','244c34','37643a','5b864a','154b64','277b85','62b7b0','b5e0c7'],
 ['383b50','4a5066','656e85','8994a7','444357','67657b','9993a6','b9b0c0','242536','393c54','565976','828ba0','192e58','235b9d','409ed2','9ae5ef'],
 ['a1844c','bb9a5b','d5b878','f0d79e','90703d','b69150','d9b97a','f1dba2','695138','8c7147','a9905b','c7ac74','255975','348fa0','6cc5c5','c3e4ce'],
 ['789ba9','a8c8d2','d1e4e4','f2f8eb','698596','9bb5c0','c3d4d9','e6ece9','405d70','698a9c','9bb7c5','dce8ea','21496e','387eac','82c0dc','d5eef3'],
 ['4b7943','6b9a50','92b66a','b3cd82','897253','bca079','d9c39b','f1dcb1','315137','416c45','629053','a1b86b','174a75','247cae','4cb8d7','abe7e3'],
 ['47373a','62473e','845b49','ab795c','68473c','94644c','b78360','d8a579','302a31','494047','665052','8c6761','85342c','bd452b','f07a32','ffc76b'],
 ['809eaf','a2bcc3','bfd4d3','e0e7da','7d8a9b','b3b5b5','d9d5c7','f6ebd1','586a87','7589a0','a2b1bb','d4e0df','365483','698eb9','a2cce2','e7f3ee'],
 ['343449','49485d','666578','8a8796','484254','777080','a49aa7','c4b9c0','222337','37364b','53526c','76758e','392651','623e83','a15db7','dc98d2'],
 ['65472f','8b623f','b48252','d8ab73','64452f','93683f','bf905b','e3bc83','362c2d','5c4234','866342','b58a57','28506e','397a93','6ab1be','b9dedb'],
 ['684b35','916a47','b68a59','d6b282','634733','9e7750','c69b6c','e9c99a','3c302d','614834','8b6847','b28b5b','28506e','397a93','6ab1be','b9dedb'],
 ['55586e','71788a','9ea5ac','d2d5ce','6e3946','9e4655','c76a69','e6ab83','353345','555367','7f7f93','b8b8bf','28506e','397a93','6ab1be','b9dedb'],
 ['427241','639449','84b25d','b3cb78','85744d','a8925e','ccb880','e3d39b','46566a','657786','9aa5aa','d6dbd2','194c80','267db0','53afd0','a3dedb']
];
function bytes(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
function palette(cs){let a=new Uint8Array(512);cs.forEach((v,i)=>{let c=parseInt(v,16),r=c>>16&255,g=c>>8&255,b=c&255,n=(r>>3)<<11|(g>>2)<<5|b>>3;a[i*2]=n&255;a[i*2+1]=n>>8});return bytes(a)}
function image(id,name,cat,w,h,cs,pix,transparent=-1){return {id,name,category:cat,cols:1,rows:1,dot:{format:'SDOT1',width:w,height:h,encoding:'indexed8',palette:palette(cs),pixels:bytes(pix),transparent}}}
function hash(x,y,s){let n=Math.imul(x+31,73856093)^Math.imul(y+17,19349663)^Math.imul(s+11,83492791);n=Math.imul(n^(n>>>13),1274126177);return(n^(n>>>16))>>>0}
function raster(w,h){let p=new Uint8Array(w*h);return {p,f(x,y,w0,h0,c){for(let j=Math.max(0,y);j<Math.min(h,y+h0);j++)for(let i=Math.max(0,x);i<Math.min(w,x+w0);i++)p[j*w+i]=c}}}
function tile(i,t,v){let a=raster(16,16),f=a.f,seed=i*19+v,wood=i===9||i===10,grass=[0,1,5,12].includes(i);f(0,0,16,16,t*4+1);
 if(t===0){for(let y=0;y<16;y++)for(let x=0;x<16;x++){let r=hash(x,y,seed)%100;if(r<15)f(x,y,1,1,0);else if(r<34)f(x,y,1,1,2)}for(let j=0;j<5;j++){let r=hash(j,v,i),x=r%13,y=(r>>>8)%12;f(x,y+2,3,1,0);f(x+1,y,1,3,2);f(x+2,y+1,1,1,3)}if(grass&&v===2){f(4,5,1,3,0);f(3,4,3,2,3);f(4,4,1,1,15)}}
 if(t===1){if(wood){for(let y=0;y<16;y+=4){f(0,y,16,1,7);f(0,y+3,16,1,4);let x=(y*3+v*5)%16;f(x,y+1,1,2,4);for(let j=0;j<3;j++)f(hash(j,y,seed)%12,y+2,3,1,6)}}else if([0,3,7,8,11].includes(i)){for(let y=0;y<16;y+=4){let off=y%8?4:0;for(let x=-off;x<16;x+=8){f(x,y,8,4,5+(hash(x,y,seed)%2));f(x,y,7,1,7);f(x+7,y,1,4,4);f(x,y+3,8,1,4)}}}else{for(let j=0;j<23;j++){let r=hash(j,seed,3),x=r%15,y=(r>>>8)%15;f(x,y,1+(r%2),1,4+(r%4))}}}
 if(t===2){if(grass){f(0,0,16,16,8);for(let y=-2;y<16;y+=5)for(let x=-3;x<16;x+=6){f(x+1,y+1,5,5,9);f(x+2,y,4,3,10);f(x+3,y,2,1,11)}}else{for(let y=0;y<16;y+=8){for(let x=-(y%16?4:0);x<16;x+=8){f(x,y,8,8,9);f(x,y,7,1,11);f(x,y+1,1,6,10);f(x+7,y,1,8,8);f(x,y+7,8,1,8);f(x+2,y+3,4,1,10)}}}}
 if(t===3){f(0,0,16,16,13);for(let j=0;j<5;j++){let r=hash(j,v,seed),x=r%12,y=(r>>>8)%15;f(x,y,4,1,14);f(x+1,y+1,2,1,15);f((x+6)%13,(y+5)%16,3,1,12)}}
 return image('classic-tile-'+i+'-'+t+'-'+v,labels[i]+'・'+['地面','道・床','壁・森','水・溶岩'][t]+' '+(v+1),'地形タイル',16,16,colors[i],a.p)}
export function classicTileId(m,x,y,t){let ids=m.tileImages?.[t];if(!ids?.length)return '';return ids[hash(x,y,0)%ids.length]}
export function paintClassicEdges(ctx,m,x,y,X,Y,t){if(!m.classicArt)return;let i=themes.indexOf(m.tileTheme);if(i<0)i=0;let c=colors[i],at=(a,b)=>a>=0&&a<30&&b>=0&&b<20?m.map.tiles[b*30+a]:t;const f=(col,x,y,w,h)=>{ctx.fillStyle='#'+c[col];ctx.fillRect(X+x,Y+y,w,h)};if(t===3){if(at(x,y-1)!==3){f(5,0,0,16,2);f(15,0,2,16,1)}if(at(x,y+1)!==3){f(5,0,14,16,2);f(15,0,13,16,1)}if(at(x-1,y)!==3){f(5,0,0,2,16);f(15,2,0,1,16)}if(at(x+1,y)!==3){f(5,14,0,2,16);f(15,13,0,1,16)}}else if(t===1&&![9,10,11].includes(i)){if(at(x,y-1)===0){f(2,0,0,16,1);for(let k=0;k<16;k+=4)f(2,k,1,2,1)}if(at(x,y+1)===0){f(2,0,15,16,1);for(let k=2;k<16;k+=4)f(2,k,14,2,1)}if(at(x-1,y)===0)f(2,0,0,1,16);if(at(x+1,y)===0)f(2,15,0,1,16)}}
function battle(i){let a=raster(240,160),f=a.f,cs=colors[i],outdoor=[0,1,3,4,5,6,7,12].includes(i);f(0,0,240,160,1);for(let y=0;y<65;y++)f(0,y,240,1,y<18?8:y<42?9:10);for(let x=0;x<240;x++){let h=18+Math.floor(10*Math.sin(x/21)+7*Math.sin(x/8));f(x,61-h,1,h+7,8);f(x,64-h,1,h+8,9)}if(outdoor){for(let x=0;x<240;x+=14){let h=18+hash(x,i,4)%28;f(x,55-h,4,h+15,4);for(let y=0;y<3;y++){let z=55-h+y*7;f(x-7+y,z,17-y*2,12,8);f(x-5+y,z,12-y*2,9,10);f(x-3+y,z,7-y,3,11)}}}else{for(let x=0;x<240;x+=40){f(x,8,10,60,8);f(x+2,8,6,58,11);f(x+1,12,2,50,10)}}f(0,70,240,90,5);for(let y=72;y<160;y++)for(let x=0;x<240;x++){let r=hash(x,y,i)%100;if(r<10)f(x,y,1,1,4);else if(r<24)f(x,y,1,1,6)}for(let x=0;x<240;x+=12){f(x,68,8,2,2);f(x+2,67,3,1,3)}return image('classic-battle-'+i,labels[i]+'・戦闘背景','一枚絵',240,160,cs,a.p)}
export const classicThemes=themes.map((id,i)=>[id,labels[i]]);
export function applyClassicTheme(data,m,i){
 if(!Number.isInteger(i)||!themes[i])throw Error('地形テーマが不正です');
 const add=a=>{if(!data.assets.some(v=>v.id===a.id))data.assets.push(a);return a.id};
 m.classicArt=true;m.tileTheme=themes[i];m.tileImages=Array.from({length:4},(_,t)=>Array.from({length:3},(_,v)=>add(tile(i,t,v))));
 m.battle=add(battle(i));return m
}
export function makeClassic(data){
 data.assets=data.assets.filter(a=>!a.id.startsWith('hero-tile-'));
 // A world map is optional; normal chapter order still works via the original gates.
 let tiles=Array(600).fill(3),put=(x,y,v)=>{if(x>=0&&x<30&&y>=0&&y<20)tiles[y*30+x]=v};
 for(let y=1;y<19;y++)for(let x=1;x<29;x++){let z=((x-14.5)/14)**2+((y-9.5)/9)**2;if(z<.96)put(x,y,0)}
 for(let y=3;y<=16;y++)for(let x=5;x<=24;x++){if(tiles[y*30+x]!==3&&hash(x,y,9)%13<3)put(x,y,2)}
 let spots=[[5,12],[9,9],[13,5],[19,4],[24,7],[24,12],[19,15],[13,15],[8,15]];
 const world={id:'world',name:'世界地図',map:{w:30,h:20,tiles},tileTheme:'world',background:'',foreground:'',portals:[],mobs:[],stamps:[],mapObjects:[],spriteWidth:12,spriteHeight:19,subtitle:'七つの聖印を巡る旅'};
 for(let [i,[x,y]] of spots.entries()){let m=data.maps[i];for(let xx=Math.min(15,x);xx<=Math.max(15,x);xx++)put(xx,y,1);for(let yy=Math.min(10,y);yy<=Math.max(10,y);yy++)put(15,yy,1);put(x,y,1);world.portals.push({x,y,to:m.id,tx:14,ty:18,requires:i?'seal'+(i-1):''});m.map.tiles[18*30+14]=1;m.map.tiles[19*30+14]=1;m.portals.push({x:14,y:19,to:'world',tx:x,ty:y+1});put(x,y+1,1)}
 data.maps.push(world);
 for(let [i,m] of data.maps.entries()){applyClassicTheme(data,m,i);for(let o of m.mapObjects||[]){if(o.w===1&&o.h===1&&o.kind==='tree'){o.kind='rock';o.asset='hero-prop-rock'}}}
 // Show the main story with face portraits; major seal events can use large standing art.
 for(let [i,e] of data.eventRules.entries()){if(i<9){e.dialogMode=i===7||i===8?'large':'normal';if(i>=1&&i<=7)e.seal=i;}}
 data.classicMode=true;return data
}
