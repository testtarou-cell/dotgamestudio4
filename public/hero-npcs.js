import {encodeDot} from './sdot.js';
// Six original town NPCs, each with 4 directions and 3 walk frames at 16x25.
const people=[
 ['旅商人','593e28','d9a75d','8d5a32','344f3f','4d856b','85b188','e1bc70'],
 ['村の少女','5c322e','b4774b','7c4237','843d63','c5758b','efb1b5','f4dd9a'],
 ['巡回兵','41485c','a8b8c1','657989','2b436c','486e9d','85b8db','e7cf91'],
 ['老職人','736960','e1d5bb','a9a08f','573c36','936b48','c59a67','ded6b4'],
 ['宿屋の女将','47302c','87503d','63352f','6a3946','ae6260','dc9b85','e9dfc1'],
 ['漁師','493a30','8e6547','644737','324d65','4e8390','91b6b0','d5c68b']
];
export function townAssets(){return people.map(([name,hd,hl,hm,cd,cm,cl,trim],id)=>{
 const w=48,h=100,rgba=new Uint8ClampedArray(w*h*4),out='292333',sd='a76951',skin='e7b58b',sl='ffe0ac',boot='54404a',bl='95705d',eye='363046';
 const rgb=c=>[parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16),255];
 for(let row=0;row<4;row++)for(let frame=0;frame<3;frame++){
  const X=frame*16,Y=row*25,step=frame-1;
  function f(x,y,ww,hh,c){let a=rgb(c);for(let j=Math.max(0,y);j<Math.min(25,y+hh);j++)for(let i=Math.max(0,x);i<Math.min(16,x+ww);i++)rgba.set(a,((Y+j)*w+X+i)*4)}
  const side=row===1||row===3,front=row===0,back=row===2,flip=row===3;
  // Render the right-facing pose, then mirror for left. Clothes and accessories have distinct silhouettes.
  let lx=side?5:4,rx=side?9:9,ly=20+Math.max(0,step),ry=20+Math.max(0,-step);
  f(lx,18,3,ly-17,cd);f(rx,18,3,ry-17,cd);f(lx,ly,3,4,out);f(rx,ry,3,4,out);f(lx+1,ly,2,2,cm);f(rx+1,ry,2,2,cm);f(lx-1,ly+2,4,2,boot);f(rx,ry+2,4,2,boot);f(lx,ly+2,2,1,bl);f(rx,ry+2,2,1,bl);
  if(id===1||id===4){f(4,14,8,5,out);f(3,18,10,3,out);f(4,15,8,5,cd);f(5,15,6,4,cm);f(5,16,2,3,cl);f(8,18,3,2,cm)}
  f(side?5:4,10,side?7:8,8,out);f(side?6:5,11,6,6,cd);f(side?6:5,11,5,5,cm);f(side?6:5,11,3,1,cl);f(6,13,1,3,cl);f(5,16,6,1,trim);f(6,16,2,1,hl);
  if(front||back){f(3,11,2,6,out);f(12,11,2,6,out);f(3,12,1,3,cm);f(12,12,1,3,cd);f(3,15,2,2,sd);f(3,15,1,1,sl);f(12,15,2,2,skin)}
  else{f(8,12,4,6,out);f(9,12,2,3,cm);f(9,12,1,2,cl);f(10,15,2,2,skin);f(10,15,1,1,sl)}
  // Hair outline, layered highlights, face and eyes. Back does not show facial pixels.
  f(5,1,6,1,out);f(4,2,8,2,out);f(3,4,10,5,out);f(4,9,8,2,out);f(4,3,8,6,hd);f(5,2,6,6,hm);f(5,3,2,1,hl);f(8,3,3,1,hl);f(4,5,2,2,hm);f(10,4,2,2,hm);
  if(front){f(5,5,6,4,skin);f(6,4,4,1,skin);f(5,5,2,1,sl);f(10,5,1,1,sl);f(5,6,1,2,eye);f(10,6,1,2,eye);f(6,8,4,1,sd);f(6,9,4,1,skin);f(6,10,4,1,trim);f(5,4,2,1,hd);f(9,4,2,1,hm)}
  if(side){f(9,5,3,4,skin);f(12,7,1,1,skin);f(10,5,2,1,sl);f(11,6,1,1,eye);f(11,8,2,1,sd);f(9,9,3,1,skin);f(8,9,1,2,hd)}
  if(back){f(5,5,6,5,hm);f(6,4,4,2,hl);f(5,7,2,2,hd);f(9,8,2,2,hd);f(6,10,4,1,trim);f(7,12,2,4,cl)}
  // Individual gear: not just palette swaps.
  if(id===0){f(2,3,12,2,out);f(3,2,10,2,hd);f(5,0,6,2,hm);f(5,1,6,1,hl);f(3,3,10,1,trim);f(2,12,3,5,hd);f(3,12,2,3,hm);f(3,12,1,1,trim)}
  if(id===1){f(3,7,2,5,hd);f(11,7,2,4,hd);f(3,9,1,3,hm);f(12,8,1,2,hl);f(11,3,3,2,trim);f(12,3,1,2,sl);f(6,13,4,1,trim);f(5,19,6,1,cl)}
  if(id===2){f(3,3,10,2,out);f(4,1,8,3,hm);f(6,0,4,2,hl);f(5,2,2,2,hl);f(4,4,8,1,hl);f(4,5,1,4,hm);f(11,5,1,4,hm);f(3,11,3,2,hl);f(11,11,3,2,hm);f(6,12,4,4,hm);f(7,12,2,3,hl);f(2,13,4,6,out);f(3,13,3,4,cd);f(4,14,1,2,trim);f(3,17,2,1,hl)}
  if(id===3){if(!back){f(side?9:5,8,side?3:6,2,hm);f(side?9:6,10,side?2:4,2,hl);f(side?9:7,12,2,1,hm)}f(3,12,2,6,hd);f(3,12,1,5,hl);f(3,17,1,2,hd);f(6,15,4,2,trim)}
  if(id===4){f(11,1,3,4,hd);f(12,2,1,2,hl);f(4,4,8,1,trim);f(6,13,4,5,trim);f(6,13,1,3,sl);f(7,16,3,1,hm);if(back){f(5,12,6,1,trim);f(7,13,2,3,trim)}}
  if(id===5){f(4,1,8,3,out);f(5,1,6,2,cm);f(5,1,4,1,cl);f(4,3,10,2,cd);f(7,3,6,1,trim);f(5,11,6,1,trim);f(6,13,4,3,cm);f(6,14,4,1,cl);f(12,12,2,8,hd);f(12,12,1,6,hl)}
  if(flip)for(let y=0;y<25;y++)for(let x=0;x<8;x++){let a=((Y+y)*w+X+x)*4,b=((Y+y)*w+X+15-x)*4;for(let c=0;c<4;c++){let t=rgba[a+c];rgba[a+c]=rgba[b+c];rgba[b+c]=t}}
 }
 return {id:'hero-npc'+id,name,category:'歩行',cols:3,rows:4,directionRows:[0,3,1,2],dot:encodeDot(w,h,rgba)}
})}

export function chestAsset(){let w=16,h=16,a=new Uint8ClampedArray(w*h*4);const f=(x,y,W,H,c)=>{let rgb=c.match(/../g).map(v=>parseInt(v,16));for(let j=y;j<y+H;j++)for(let i=x;i<x+W;i++)a.set([...rgb,255],(j*w+i)*4)};f(1,4,14,11,'392c29');f(2,3,12,6,'553928');f(3,4,10,4,'b8793d');f(2,9,12,5,'8c542d');f(3,10,10,1,'d69b50');f(3,4,2,10,'c6a04c');f(11,4,2,10,'c6a04c');f(6,8,4,4,'e5c66c');f(7,9,2,2,'624532');return {id:'hero-chest',name:'宝箱',category:'その他',cols:1,rows:1,dot:encodeDot(w,h,a)}}
