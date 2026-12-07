// Pixel-aware movement paths while keeping 16px event/save coordinates compatible.
import {footClear,pixelStepClear,tileFootClear,sweepFoot} from './pixel-tools.js';
const T=16,dirs=[[0,1],[-1,0],[1,0],[0,-1]];
const inside=(m,x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<m.map.w&&y<m.map.h;
export function movementPath(m,x,y,nx,ny){
 if(!inside(m,x,y)||!inside(m,nx,ny)||Math.abs(nx-x)+Math.abs(ny-y)!==1)return null;
 if(m.pixelSweep===true){let X=x*T+8,Y=y*T+14,U=nx*T+8,V=ny*T+14;if(!tileFootClear(m,x,y)||!tileFootClear(m,nx,ny))return null;let q=sweepFoot(m,X,Y,U-X,V-Y);if(q.x===U&&q.y===V)return [[x,y],[nx,ny]];if(!m.pixelDetour)return null;}else if(pixelStepClear(m,x,y,nx,ny))return [[x,y],[nx,ny]];
 if(!m.pixelDetour||!tileFootClear(m,x,y)||!tileFootClear(m,nx,ny))return null;
 // Only the two participating logical cells: never step into a third event or occupied tile.
 let X=x*T+8,Y=y*T+14,U=nx*T+8,V=ny*T+14,left=Math.min(x,nx)*T,top=Math.min(y,ny)*T,w=(Math.abs(nx-x)+1)*T,h=(Math.abs(ny-y)+1)*T;
 let start=(Y-top)*w+X-left,end=(V-top)*w+U-left,prev=new Int16Array(w*h).fill(-1),q=[start];prev[start]=start;
 for(let i=0;i<q.length;i++){let k=q[i];if(k===end)break;let a=k%w,b=Math.floor(k/w);for(let [dx,dy] of dirs){let c=a+dx,d=b+dy,j=d*w+c;if(c<0||d<0||c>=w||d>=h||prev[j]>=0||!footClear(m,left+c,top+d))continue;prev[j]=k;q.push(j)}}
 if(prev[end]<0)return null;let path=[];for(let k=end;;k=prev[k]){path.push([(left+k%w-8)/T,(top+Math.floor(k/w)-14)/T]);if(k===start)break}if(path.length>49)return null;return path.reverse();
}
export function pathPosition(path,t){if(!path?.length)return null;let k=Math.max(0,Math.min(path.length-1,t*(path.length-1))),i=Math.floor(k),f=k-i,a=path[i],b=path[Math.min(i+1,path.length-1)];return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f}}
export function routeAudit(m,points=[]){
 let w=m.map.w,h=m.map.h,n=w*h,component=new Int32Array(n).fill(-1),sizes=[],links=new Uint8Array(n),open=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let k=y*w+x;if(!tileFootClear(m,x,y))continue;open++;for(let j of [0,2]){let [dx,dy]=dirs[j],a=x+dx,b=y+dy;if(inside(m,a,b)&&tileFootClear(m,a,b)&&movementPath(m,x,y,a,b)){links[k]|=1<<j;links[b*w+a]|=1<<(j===0?3:1)}}}
 for(let k=0;k<n;k++){if(component[k]>=0||!tileFootClear(m,k%w,Math.floor(k/w)))continue;let id=sizes.length,q=[k];component[k]=id;for(let i=0;i<q.length;i++){let a=q[i];for(let j=0;j<4;j++)if(links[a]&(1<<j)){let [dx,dy]=dirs[j],b=a+dy*w+dx;if(component[b]<0){component[b]=id;q.push(b)}}}sizes.push(q.length)}
 const roots=points.filter(p=>p.kind==='entry'||p.kind==='start').filter(p=>inside(m,p.x,p.y)).map(p=>component[p.y*w+p.x]).filter(v=>v>=0);
 let main=roots.length?roots[0]:sizes.indexOf(Math.max(...sizes)),reachable=new Set(roots.length?roots:main>=0?[main]:[]);
 let issues=[],results=points.map(p=>{let candidates=[];if(inside(m,p.x,p.y)){if(p.kind==='talk'){for(let [dx,dy] of [[0,0],...dirs])if(inside(m,p.x+dx,p.y+dy))candidates.push(component[(p.y+dy)*w+p.x+dx])}else candidates.push(component[p.y*w+p.x])}
 let valid=candidates.filter(v=>v>=0),ok=valid.some(v=>reachable.has(v)),status=!valid.length?'blocked':ok?'reachable':'isolated';if(status!=='reachable')issues.push({...p,status});return {...p,status}});
 let isolated=sizes.reduce((s,v,i)=>s+(reachable.has(i)?0:v),0);
 // Articulation points: a single occupied tile here can disconnect a walking region.
 let visited=new Int32Array(n).fill(-1),low=new Int32Array(n),choke=new Set(),clock=0;
 function visit(k,parent=-1){visited[k]=low[k]=clock++;let children=0;for(let j=0;j<4;j++)if(links[k]&(1<<j)){let [dx,dy]=dirs[j],b=k+dy*w+dx;if(visited[b]<0){children++;visit(b,k);low[k]=Math.min(low[k],low[b]);if(parent>=0&&low[b]>=visited[k])choke.add(k)}else if(b!==parent)low[k]=Math.min(low[k],visited[b])}if(parent<0&&children>1)choke.add(k)}
 for(let k=0;k<n;k++)if(component[k]>=0&&visited[k]<0)visit(k);
 let chokeNPCs=(m.mobs||[]).filter(a=>inside(m,a.x,a.y)&&choke.has(a.y*w+a.x));
 return {w,h,open,component,sizes,reachable,isolated,issues,results,links,choke,chokeNPCs,entryComponents:new Set(roots).size};
}
export function projectRoutePoints(p,m){let a=[];if((p.world.start?.map||p.world.maps[0]?.id)===m.id)a.push({kind:'start',x:p.world.start?.x??15,y:p.world.start?.y??18,label:'ゲーム開始地点'});for(let src of p.world.maps)for(let q of src.portals||[])if(q.to===m.id)a.push({kind:'entry',x:q.tx,y:q.ty,label:src.name+'からの到着地点'});for(let q of m.portals||[])a.push({kind:'exit',x:q.x,y:q.y,label:'出口 → '+q.to});for(let e of [...(p.events||[]),...(p.rpg.eventRules||[])])if((e.map||'main')===m.id)a.push({kind:e.trigger==='touch'?'touch':'talk',x:e.x,y:e.y,label:e.speaker||e.flag||'イベント'});for(let e of m.mobs||[])a.push({kind:'talk',x:e.x,y:e.y,label:e.name||'NPC'});return a}

// Compile an explicitly chosen route to existing move commands; no new runtime opcode.
// Static terrain and portal check only. Dynamic NPC/event positions require playtest.
export function compileEventRoute(map,points,{target='player',ms=160,blocked=()=>false}={}){
 if(map.travelMode==='atlas'||!Array.isArray(points)||points.length<2||points.length>257||!Number.isInteger(ms)||ms<80||ms>1000||!(/^(player|npc:\d+)$/.test(target)))throw Error('移動ルート設定が不正');
 for(let q of points)if(!Array.isArray(q)||q.length!==2||!inside(map,...q)||!tileFootClear(map,...q))throw Error('足元が通行できません');
 let out=[];for(let i=1;i<points.length;i++){let [x,y]=points[i-1],[nx,ny]=points[i],dx=nx-x,dy=ny-y;
 if(Math.abs(dx)+Math.abs(dy)!==1||!movementPath(map,x,y,nx,ny)||map.portals?.some(p=>p.x===nx&&p.y===ny)||blocked(nx,ny))throw Error('第'+i+'歩：隣接・地形・出入口・障害物を確認');
 if(target==='player'&&map.freeMovement===true){let q=sweepFoot(map,x*T+8,y*T+14,dx*T,dy*T);if(q.x!==nx*T+8||q.y!==ny*T+14)throw Error('第'+i+'歩：自由移動の直線経路が塞がれています')}
 let dir=dx===1?'RIGHT':dx===-1?'LEFT':dy===1?'DOWN':'UP',last=out.at(-1);if(last?.dir===dir&&last.steps<16)last.steps++;else out.push({type:'move',target,dir,steps:1,ms});if(out.length>64)throw Error('最大64命令');
 }return out;
}
