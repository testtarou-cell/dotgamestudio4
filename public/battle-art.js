// Original procedural pixel backgrounds, drawn at the native 240x160 resolution.
// Interim art, not AI-generated illustration. No labels, actors or UI baked into the image.
export const battleThemes=[['village','村・石畳'],['forest','精霊の森'],['cave','水晶の洞窟'],['desert','砂漠の遺跡'],['snow','雪原'],['sea','海辺'],['fire','火山'],['sky','天空の聖堂'],['castle','魔王城'],['throne','玉座の間']];
const W=240,H=160;
const palettes={
 village:['#486778','#a6c6bd','#314d45','#6e9154','#c0aa86','#786953','#eee0ad'],
 forest:['#153d45','#547f63','#153b39','#528348','#8e9061','#4d5940','#e2d794'],
 cave:['#1a1c3b','#3d5479','#222740','#4d6989','#52627c','#29364c','#8fe9fa'],
 desert:['#b57b57','#f6d9a0','#7c624f','#c39b69','#d6b482','#9c7951','#ffe4aa'],
 snow:['#516d91','#c8e5e9','#3e6078','#90b3c4','#c5d9df','#7c9cba','#efffff'],
 sea:['#315a81','#b9dfec','#29577d','#539fb0','#c9b991','#938c73','#f6efc7'],
 fire:['#351f36','#b95e44','#3b303c','#855044','#87564a','#482f38','#ffbd63'],
 sky:['#467da9','#bfe4f4','#668ca4','#a6c8d5','#b0bfce','#768baf','#fff1cf'],
 castle:['#211c36','#554476','#26283e','#615a7c','#61516e','#353146','#d7a7e6'],
 throne:['#23283d','#6a7088','#343b50','#85828a','#8a7a70','#4f4552','#f5d398']
};
const rgb=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const mix=(a,b,t)=>a.map((v,i)=>Math.max(0,Math.min(255,Math.round(v+(b[i]-v)*t))));
const shade=(a,v)=>a.map(n=>Math.max(0,Math.min(255,n+v)));
function rng(seed){return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}}
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
// 256-color RGB565 palette, selected from the actual native-color histogram.
// Deterministic nearest-color remapping. Keeps opaque 240x160 storage at 38,912 bytes before base64.
export function compactBattleDot(rgba){if(rgba.length!==W*H*4)throw Error('240×160pxの画像が必要です');let hist=new Map(),values=new Uint16Array(W*H);for(let i=0;i<values.length;i++){let j=i*4,c=(rgba[j]>>3)<<11|(rgba[j+1]>>2)<<5|rgba[j+2]>>3;values[i]=c;hist.set(c,(hist.get(c)||0)+1)}let colors=[...hist.keys()].sort((a,b)=>hist.get(b)-hist.get(a)||a-b).slice(0,256),lookup=new Map(colors.map((c,i)=>[c,i])),pal=new Uint8Array(512),idx=new Uint8Array(W*H),rgb=c=>[(c>>11)*2,(c>>5)&63,(c&31)*2],parts=colors.map(rgb);for(let [i,c] of colors.entries()){pal[i*2]=c&255;pal[i*2+1]=c>>8}for(let c of hist.keys()){if(lookup.has(c))continue;let [r,g,b]=rgb(c),best=0,dist=Infinity;for(let [i,p] of parts.entries()){let v=(r-p[0])**2+1.35*(g-p[1])**2+(b-p[2])**2;if(v<dist){dist=v;best=i}}lookup.set(c,best)}for(let i=0;i<values.length;i++)idx[i]=lookup.get(values[i]);return {format:'SDOT1',width:W,height:H,encoding:'indexed8',palette:b64(pal),pixels:b64(idx),transparent:-1}}
export function makeBattleScene(theme='forest'){
 if(!palettes[theme])throw Error('不明な戦闘背景テーマ');
 let [sky,light,far,near,ground,dark,accent]=palettes[theme].map(rgb),R=rng(0x13371+ battleThemes.findIndex(a=>a[0]===theme)*793),out=new Uint8ClampedArray(W*H*4);
 const px=(x,y,c)=>{x=Math.floor(x);y=Math.floor(y);if(x<0||x>=W||y<0||y>=H)return;out.set([c[0],c[1],c[2],255],(y*W+x)*4)};
 const rect=(x,y,w,h,c)=>{for(let yy=Math.max(0,Math.floor(y));yy<Math.min(H,Math.ceil(y+h));yy++)for(let xx=Math.max(0,Math.floor(x));xx<Math.min(W,Math.ceil(x+w));xx++)px(xx,yy,c)};
 const ellipse=(x,y,rx,ry,c)=>{for(let yy=Math.max(0,Math.floor(y-ry));yy<=Math.min(H-1,y+ry);yy++)for(let xx=Math.max(0,Math.floor(x-rx));xx<=Math.min(W-1,x+rx);xx++)if(((xx-x)/rx)**2+((yy-y)/ry)**2<=1)px(xx,yy,c)};
 const poly=(pts,c)=>{let min=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1])))),max=Math.min(H-1,Math.ceil(Math.max(...pts.map(p=>p[1]))));for(let y=min;y<=max;y++){let xs=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)rect(Math.ceil(xs[i]),y,Math.max(0,Math.floor(xs[i+1])-Math.ceil(xs[i])+1),1,c)}};
 const line=(x,y,X,Y,c)=>{let n=Math.max(Math.abs(X-x),Math.abs(Y-y),1);for(let i=0;i<=n;i++)px(Math.round(x+(X-x)*i/n),Math.round(y+(Y-y)*i/n),c)};
 const mountain=(x,y,w,h,c,snow=false)=>{poly([[x-w/2,y],[x-w*.28,y-h*.56],[x,y-h],[x+w*.17,y-h*.63],[x+w/2,y]],c);poly([[x,y-h],[x+w*.17,y-h*.63],[x+w/2,y],[x+w*.06,y-h*.32]],shade(c,-22));if(snow)poly([[x-w*.22,y-h*.59],[x,y-h],[x+w*.15,y-h*.65],[x+w*.03,y-h*.72],[x-w*.04,y-h*.61],[x-w*.1,y-h*.7]],light)};
 const tree=(x,y,h,w,c)=>{let trunk=mix(dark,far,.4);poly([[x-3,y],[x-2,y-h*.68],[x+2,y-h*.7],[x+5,y]],trunk);line(x+1,y-2,x,y-h*.6,shade(trunk,22));for(let k=0;k<16;k++){let yy=y-h*.45-R()*h*.56,xx=x+(R()-.5)*w*.85,rx=5+R()*w*.3,ry=4+R()*h*.13;ellipse(xx,yy,rx,ry,shade(c,-20+R()*38));ellipse(xx-2,yy-2,rx*.65,ry*.45,shade(c,12+R()*28))}};
 const crystal=(x,y,h,w)=>{poly([[x-w,y],[x-w*.65,y-h*.67],[x,y-h],[x+w*.65,y-h*.7],[x+w,y]],shade(near,-15));poly([[x-w,y],[x-w*.65,y-h*.67],[x,y-h],[x,y]],accent);poly([[x,y-h],[x+w*.65,y-h*.7],[x+w,y],[x,y]],mix(accent,far,.48));line(x,y-h+2,x,y-3,shade(accent,35))};
 const column=(x,y,w,h,c)=>{rect(x-2,y-h,w+4,h,c);rect(x,y-h,w-2,h,shade(c,14));rect(x+w-4,y-h,4,h,shade(c,-25));for(let a=y-h+8;a<y;a+=11)line(x,a,x+w-2,a,shade(c,-18));rect(x-4,y-5,w+8,5,shade(c,12));rect(x-4,y-h,w+8,5,shade(c,25))};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let t=Math.min(1,y/80),c=y<76?mix(sky,light,t*.86):mix(ground,dark,(y-76)/84*.24);px(x,y,shade(c,(R()-.5)*(y<76?7:17)))}
 if(['forest','village','snow','sea','desert','fire','sky'].includes(theme)){for(let i=0;i<10;i++)mountain(i*32-15,77,60+R()*26,27+R()*37,mix(far,light,.38+R()*.17),theme==='snow'||theme==='sky');}
 if(theme==='forest'||theme==='village'||theme==='snow'){for(let i=0;i<20;i++)tree(i*13-5,78+R()*8,32+R()*26,22,far);for(let i=0;i<11;i++){let x=i<5?i*11-9:190+(i-5)*11;tree(x,89+R()*7,53+R()*33,29,near)}if(theme==='village'){for(let x of [22,182]){rect(x,42,34,36,shade(ground,-12));poly([[x-4,43],[x+17,25],[x+38,43]],rgb('#9c473c'));rect(x+13,60,9,18,dark);rect(x+4,49,7,8,accent)}}}
 if(theme==='cave'){poly([[0,0],[240,0],[240,47],[213,30],[190,43],[155,24],[128,36],[91,20],[55,41],[29,27],[0,52]],far);for(let i=0;i<20;i++){let x=i*13,y=9+R()*19;poly([[x-7,y],[x+9,y],[x+2,y+19+R()*19]],shade(near,-10+R()*17))}for(let i=0;i<11;i++){let x=i<5?i*11:190+(i-5)*10;crystal(x,77+R()*15,18+R()*33,4+R()*7)}}
 if(theme==='desert'){for(let x of [17,42,187,215])column(x,82,13,45+R()*26,near);poly([[73,76],[103,34],[137,34],[166,76]],mix(near,far,.4));poly([[105,76],[111,48],[129,48],[135,76]],dark)}
 if(theme==='sea'){for(let y=48;y<78;y++)rect(0,y,W,1,mix(far,near,(y-48)/30));for(let i=0;i<220;i++){let x=R()*W,y=49+R()*28;rect(x,y,2+R()*12,1,shade(near,R()*36))}for(let x of [1,219])tree(x,93,68,35,near)}
 if(theme==='fire'){for(let x of [7,55,179,220])mountain(x,88,60,44+R()*40,far);for(let i=0;i<15;i++){let x=R()*W;line(x,78,x+R()*17-8,94,shade(accent,-15))}for(let i=0;i<80;i++)px(R()*W,R()*70,shade(accent,-R()*60))}
 if(['sky','castle','throne'].includes(theme)){for(let i=0;i<12;i++){let x=i*22-8;column(x,79,9,66,mix(far,near,.7))}for(let x of [12,45,179,212])column(x,94,14,83,near);for(let x of [23,202]){ellipse(x,39,5,7,shade(accent,-45));ellipse(x,37,2,5,accent)}if(theme==='sky'){ellipse(120,29,21,24,mix(light,accent,.5));crystal(120,57,37,9)}else{poly([[91,70],[91,39],[120,13],[149,39],[149,70]],dark);poly([[100,70],[100,42],[120,24],[140,42],[140,70]],mix(near,far,.35))}}
 // Perspective ground. Keep central combat area uncluttered; texture grows toward the foreground.
 for(let i=0;i<1600;i++){let x=R()*W,y=77+R()*83,f=(y-76)/84;let c=shade(ground,(R()-.5)*42);rect(x,y,1+Math.floor(f*R()*4),1+Math.floor(f*R()*2),c)}
 if(['village','sky','castle','throne','desert'].includes(theme)){for(let y=80,step=4;y<160;y+=step,step+=2)line(0,y,W-1,y,shade(dark,14));for(let x=-120;x<370;x+=38)line(120+(x-120)*.2,78,x,159,shade(dark,14))}
 for(let i=0;i<65;i++){let x=R()<.5?R()*29:211+R()*29,y=80+R()*75;rect(x,y,2+R()*3,1,shade(near,-12));px(x,y-1,accent)}
 return {id:'hero-battle-native-'+theme,name:battleThemes.find(a=>a[0]===theme)[1]+'・戦闘背景（専用ドット）',category:'戦闘背景',cols:1,rows:1,dot:compactBattleDot(out),artOrigin:'procedural-native-v1'};
}
const byMap={main:'village',forest:'forest',cave:'cave',desert:'desert',snow:'snow',sea:'sea',fire:'fire',sky:'sky',castle:'castle',capital:'village',throne:'throne',inn:'village',home:'village'};
export function battleThemeForMap(m){return byMap[m.id]|| (palettes[m.tileTheme]?m.tileTheme:'forest')}
export function ensureBattleArt(assets,theme){let id='hero-battle-native-'+theme,a=assets.find(a=>a.id===id);if(!a){a=makeBattleScene(theme);assets.push(a)}return a}
export function installBattleArt(data){for(let m of data.maps||[]){if(m.travelMode==='atlas'||['world','inn','home'].includes(m.id))continue;let a=ensureBattleArt(data.assets,battleThemeForMap(m));m.battle=a.id}return data}
export function battleBackgroundIssues(assets,maps){return maps.filter(m=>m.travelMode!=='atlas').flatMap(m=>{let a=assets.find(a=>a.id===m.battle);if(!a)return [m.name+'：背景未設定'];if(a.dot&&(a.dot.width!==240||a.dot.height!==160))return [m.name+'：240×160pxではない'];if((a.cols||1)!==1||(a.rows||1)!==1)return [m.name+'：複数コマ画像'];return []})}
