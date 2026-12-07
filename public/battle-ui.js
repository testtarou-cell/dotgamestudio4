// Native 240x160 battle designer. No dependency on DOM or game state mutation.
export const battlePresets=[['standard','標準（従来互換）'],['dq','ドラクエ風・フロントビュー'],['ff','FF風・サイドビュー'],['custom','カスタム']];
export const partNames={enemy:'敵の配置範囲',party:'味方の配置範囲',message:'メッセージ窓',command:'コマンド窓',status:'ステータス窓'};
const window=(x,y,w,h,extra={})=>({x,y,w,h,visible:true,skin:'project',fill:'#101d3b',border:'#d9b76c',color:'#f5f2e7',font:9,line:10,pad:4,align:'left',shadow:false,...extra});
export function makeBattleUI(preset='ff'){
 let front=preset==='dq';
 return {preset,view:front?'front':'side',order:['enemy','party','message','command','status'],parts:{
 enemy:{x:front?20:5,y:front?35:24,w:front?200:128,h:front?67:77,visible:true,size:64,bossSize:76,gap:4,bar:!front},
 party:{x:front?152:157,y:24,w:80,h:78,visible:!front,sizeW:20,sizeH:28,gap:5},
 message:window(3,front?106:3,234,front?16:20,{font:9,line:10}),
 command:window(3,front?124:105,front?234:72,front?33:52,{font:8,line:9,columns:front?3:1,selectedFill:'#49658c',selectedColor:'#fff0af',cursor:'▶'}),
 status:window(front?3:77,front?3:105,front?234:160,front?28:52,{font:8,line:10,pad:2,columns:front?4:1,faces:!front,faceSize:12,gauges:!front,hpColor:'#71cf8a',mpColor:'#55baf4',faceX:0,faceY:0,textX:0,textY:0,gaugeX:0,gaugeY:0})
 }};
}
const num=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):d;
export function boundPart(p){p.w=num(p.w,40,4,240);p.h=num(p.h,20,4,160);p.x=num(p.x,0,0,240-p.w);p.y=num(p.y,0,0,160-p.h);return p}
export function cleanBattleUI(data){let base=makeBattleUI(data?.preset==='dq'?'dq':'ff'),d=data||{};base.preset=battlePresets.some(([id])=>id===d.preset)?d.preset:base.preset;base.view=d.view==='front'?'front':'side';for(let id of Object.keys(base.parts)){let q=base.parts[id],v=d.parts?.[id]||{};for(let k of Object.keys(q))if(typeof v[k]===typeof q[k])q[k]=v[k];boundPart(q);for(let [k,min,max] of [['font',6,16],['line',7,22],['pad',1,12],['columns',1,5],['size',8,96],['bossSize',8,120],['sizeW',8,48],['sizeH',8,56],['gap',0,24],['faceSize',4,24],['faceX',-30,30],['faceY',-30,30],['textX',-30,30],['textY',-30,30],['gaugeX',-30,30],['gaugeY',-30,30]])if(k in q)q[k]=num(q[k],min,min,max)}let order=Array.isArray(d.order)?d.order.filter(x=>Object.hasOwn(base.parts,x)):[];base.order=[...new Set([...order,...base.order])];return base}
export function layoutCells(p,n,cols,gap=0){cols=Math.max(1,Math.min(n||1,cols));let rows=Math.ceil(n/cols)||1,pad=p.pad||0,w=Math.max(1,Math.floor((p.w-2*pad-(cols-1)*gap)/cols)),h=Math.max(1,Math.floor((p.h-2*pad-(rows-1)*gap)/rows));return Array.from({length:n},(_,i)=>({x:p.x+pad+(i%cols)*(w+gap),y:p.y+pad+Math.floor(i/cols)*(h+gap),w,h}))}
// Command drawing and cursor navigation share the same row-major layout.
export function battleCommandColumns(ui){return num(ui?.parts?.command?.columns,1,1,5)}
export function nextBattleCommand(index,key,columns){
 const cols=num(columns,1,1,5),i=num(index,0,0,4),x=i%cols,y=Math.floor(i/cols);
 const d={UP:[0,-1],DOWN:[0,1],LEFT:[-1,0],RIGHT:[1,0]}[key];if(!d)return i;
 const nx=x+d[0],ny=y+d[1],n=ny*cols+nx;
 return nx>=0&&nx<cols&&ny>=0&&n<5?n:i;
}
export function hitPart(ui,x,y){return [...ui.order].reverse().find(id=>{let p=ui.parts[id];return p.visible&&x>=p.x&&x<p.x+p.w&&y>=p.y&&y<p.y+p.h})||''}
export function battlePartIssues(ui,partyCount=4){let issues=[];for(let id of ['message','command','status']){let p=ui.parts[id];if(!p.visible){issues.push(partNames[id]+'が非表示');continue}if(id==='command'&&Math.min(p.line,Math.floor((p.h-2*p.pad)/Math.ceil(5/p.columns)))<p.font)issues.push('コマンド窓の高さが不足');if(id==='status'){let cell=layoutCells(p,partyCount,p.columns)[0];if(cell&&cell.h<(p.columns>1?p.font+p.line:p.font))issues.push('ステータス窓の高さが不足');if(cell&&p.gauges&&cell.h<(p.columns>1?p.line+p.font+4:p.font+4))issues.push('HP/MPゲージを表示する高さが不足')}}return issues}
function clip(g,p,fn){g.save();g.beginPath();g.rect(p.x,p.y,p.w,p.h);g.clip();fn();g.restore()}
function text(g,t,x,y,w,p,color=p.color){g.font=p.font+'px sans-serif';g.textBaseline='top';g.fillStyle=color;g.textAlign=p.align==='center'?'center':p.align==='right'?'right':'left';let tx=g.textAlign==='center'?x+w/2:g.textAlign==='right'?x+w:x;if(p.shadow){g.shadowColor='#000';g.shadowOffsetX=1;g.shadowOffsetY=1}g.fillText(String(t),tx,y,Math.max(1,w));g.shadowColor='transparent';g.shadowOffsetX=0;g.shadowOffsetY=0;g.textAlign='left'}
export function paintBattleUI(g,ui,state,api){let b=state.battle,hit=null;let {sprite,window,bar,portrait,selected=0,anim=null,t=0,skin='gold'}=api;
 for(let id of ui.order){let p=ui.parts[id];if(!p.visible)continue;clip(g,p,()=>{
 if(id==='enemy'){let enemies=b.group.filter(e=>e.hp>0),cells=layoutCells(p,enemies.length,Math.min(enemies.length,ui.view==='front'?4:2),p.gap);enemies.forEach((e,i)=>{let c=cells[i],max=e.maxHp>65&&enemies.length===1?p.bossSize:p.size,w=Math.max(1,Math.min(c.w-2,c.h-(p.bar?7:3),max)),x=c.x+Math.floor((c.w-w)/2),y=c.y+Math.floor((c.h-w-(p.bar?6:0))/2);if(!sprite(e.asset,x,y,w,w)){g.fillStyle='#a96370';g.fillRect(x,y,w,w)}if(b.group[b.target]===e){hit={x:x+w/2,y:y+w/2};g.strokeStyle='#ffe6a3';g.strokeRect(x-.5,y-.5,w+1,w+1)}if(p.bar)bar(x,y+w+2,w,e.hp,e.maxHp,'#d86d70')});return}
 if(id==='party'){let cells=layoutCells(p,state.party.length,2,p.gap);state.party.forEach((a,i)=>{let c=cells[i],w=Math.min(c.w,p.sizeW),h=Math.min(c.h,p.sizeH),lunge=anim&&anim.actor===i&&anim.cmd==='attack'?Math.round(Math.sin(t*Math.PI)*6):0,x=c.x+Math.floor((c.w-w)/2)-lunge,y=c.y+c.h-h;g.fillStyle='#00000055';g.fillRect(x+2,y+h-2,Math.max(1,w-4),2);sprite(a.asset,x,y,w,h,4);if(a.hp===0){g.fillStyle='#00000088';g.fillRect(x,y,w,h)}});return}
 window(p.x,p.y,p.w,p.h,{skin:p.skin==='project'?skin:p.skin,fill:p.fill,border:p.border});
 if(id==='message'){text(g,state.log,p.x+p.pad,p.y+p.pad,p.w-2*p.pad,p);return}
 if(id==='command'){let cols=battleCommandColumns(ui),cells=layoutCells(p,5,cols);let rowStep=Math.min(cells[0].h,p.line);for(let [i,c] of cells.entries())c.y=p.y+p.pad+Math.floor(i/cols)*rowStep;['たたかう','まほう','どうぐ','ぼうぎょ','にげる'].forEach((label,i)=>{let c=cells[i];if(i===selected){g.fillStyle=p.selectedFill;g.fillRect(c.x,c.y,c.w,Math.min(c.h,p.line))}text(g,(i===selected?p.cursor+' ':'　')+label,c.x,c.y,c.w,p,i===selected?p.selectedColor:p.color)});return}
 if(id==='status'){let cells=layoutCells(p,state.party.length,p.columns);state.party.forEach((a,i)=>{let c=cells[i];clip(g,c,()=>{let face=p.faces?Math.min(p.faceSize,c.h,c.w/4):0,tx=c.x+(face?face+2:0)+p.textX,ty=c.y+p.textY,tw=Math.max(1,c.x+c.w-tx);if(face)sprite(portrait(a,i),c.x+p.faceX,c.y+p.faceY,face,face);if(p.columns>1){text(g,a.name,tx,ty,tw,p);text(g,'HP'+a.hp+' MP'+a.mp,tx,ty+p.line,tw,p);if(p.gauges&&c.h>=p.line+p.font+4){let half=Math.floor(tw/2);bar(tx+p.gaugeX,c.y+c.h-4+p.gaugeY,Math.max(3,half-2),a.hp,a.maxHp,p.hpColor);bar(tx+half+p.gaugeX,c.y+c.h-4+p.gaugeY,Math.max(3,half-2),a.mp,a.maxMp,p.mpColor)}}else{let nw=Math.floor(tw*.31),vw=Math.floor((tw-nw)/2);text(g,a.name,tx,ty,nw,p);text(g,'HP '+a.hp,tx+nw,ty,vw,p);text(g,'MP '+a.mp,tx+nw+vw,ty,vw,p);if(p.gauges&&c.h>=p.font+4){bar(tx+nw+p.gaugeX,c.y+c.h-4+p.gaugeY,Math.max(3,vw-2),a.hp,a.maxHp,p.hpColor);bar(tx+nw+vw+p.gaugeX,c.y+c.h-4+p.gaugeY,Math.max(3,vw-2),a.mp,a.maxMp,p.mpColor)}}})});return}
 })}return hit}
