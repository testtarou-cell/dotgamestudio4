// Lightweight pixel UI and map animation primitives. No dependency on DOM or WebGL.
export const skinOptions=[['','標準'],['gold','金縁'],['royal','王道ファンタジー'],['silver','銀縁'],['memory','セピア回想']];
const skins={gold:['#d9b76c','#75613f','#fff0b5'],royal:['#d8b577','#70513c','#fff0b9'],silver:['#a8c9e9','#516582','#edfaff'],memory:['#d7b98b','#735b43','#f7dfb0']};
export function paintWindow(ctx,x,y,w,h,{skin='royal',fill='#14213e',border='#d9b76c'}={}){
 if(w<=0||h<=0)return;ctx.save();ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);
 let c=skins[skin];if(!c){ctx.strokeStyle=border;ctx.strokeRect(x+.5,y+.5,w-1,h-1);ctx.restore();return}
 ctx.strokeStyle=c[0];ctx.strokeRect(x+.5,y+.5,w-1,h-1);if(w>=7&&h>=7){ctx.strokeStyle=c[1];ctx.strokeRect(x+2.5,y+2.5,w-5,h-5)}
 if(skin!=='gold'&&w>=16&&h>=12){for(let sx of [0,1])for(let sy of [0,1]){let X=sx?x+w-1:x,Y=sy?y+h-1:y,dx=sx?-1:1,dy=sy?-1:1;let dot=(a,b,col)=>{ctx.fillStyle=col;ctx.fillRect(X+a*dx,Y+b*dy,1,1)};for(let a=1;a<=6;a++){dot(a,1,c[0]);dot(1,a,c[0])}for(let [a,b] of [[0,2],[2,0],[2,2],[3,3],[4,2],[2,4]])dot(a,b,c[2]);dot(3,2,c[1]);dot(2,3,c[1])}}
 ctx.restore()
}
export function depthOrder(entries){return entries.map((a,i)=>({...a,order:i})).sort((a,b)=>a.depth-b.depth||a.order-b.order)}
export function facingPoint(x,y,dir){let d=[[0,1],[-1,0],[1,0],[0,-1]][dir]||[0,1];return {x:x+d[0],y:y+d[1]}}
export function actionTarget(e,x,y,dir,strict=true){if(e.x===x&&e.y===y)return true;if(!strict)return Math.abs(e.x-x)+Math.abs(e.y-y)<=1;let a=facingPoint(x,y,dir);return a.x===e.x&&a.y===e.y}
export function animationFrame(t,ms,count){return Math.floor(Math.max(0,t)/Math.max(40,ms||120))%Math.max(1,count||1)}
export const effectTypes=[['water','水面・噴水のきらめき'],['flame','炎・灯火'],['sparkle','光・魔法の粒子'],['sprite','連番画像アニメーション']];
export function paintEffect(ctx,e,time,ox=0,oy=0,drawFrame=()=>false){
 let x=Math.round(e.x+ox),y=Math.round(e.y+oy),w=Math.max(1,Math.min(96,e.w||16)),h=Math.max(1,Math.min(96,e.h||16)),f=animationFrame(time,e.ms,8);if(x+w<0||y+h<0||x>ctx.canvas.width||y>ctx.canvas.height)return;
 if(e.type==='sprite'){drawFrame(e.asset,x,y,w,h,time,e.ms);return}
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.globalAlpha=Math.max(0,Math.min(1,(e.opacity??85)/100));let dot=(a,b,c,ww=1,hh=1)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y+b,ww,hh)};
 if(e.type==='water'){for(let i=0;i<5;i++){let xx=(i*11+f*3)%w,yy=(i*7+f*2)%h;dot(xx,yy,'#8cd9ed',Math.min(4,w),1);if((i+f)%3===0)dot(xx+1,yy-1,'#e7fcff',2,1)}}
 else if(e.type==='flame'){let cx=Math.floor(w/2),cy=h-2,b=3+f%3;dot(cx-2,cy-b-2,'#d77a2d',5,b+2);dot(cx-1,cy-b,'#ffb94e',3,b);dot(cx,cy-b+1,'#fff0aa',1,b-1);dot(cx+(f%3)-1,cy-b-4,'#ffd47a')}
 else if(e.type==='sparkle'){for(let i=0;i<5;i++){let xx=(i*13+f*2)%w,yy=(i*9-f+8*h)%h;dot(xx,yy,'#f8ecb7');if((f+i)%4===0){dot(xx-1,yy,'#c9eaff',3);dot(xx,yy-1,'#c9eaff',1,3);dot(xx,yy,'#fff')}}}
 ctx.restore()
}
export function applyVisualDefaults(data){let m=data.maps.find(a=>a.id==='main');if(m){m.effects=[{name:'中央噴水の水光',type:'water',x:224,y:128,w:32,h:35,ms:110,opacity:75,layer:'ground'},{name:'川の水光',type:'water',x:422,y:86,w:20,h:34,ms:130,opacity:68,layer:'ground'}]}return data}
