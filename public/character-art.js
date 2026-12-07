import {decodeDot,encodeDot} from './sdot.js';
// Normalize opaque character extent across a complete 3x4 sheet, without changing frame order.
// One scale per sheet prevents walking frames from growing and shrinking.
export function normalizeWalkAsset(asset,{width=24,height=32,bodyHeight=28}={}){
 if(!asset?.dot||asset.cols!==3||asset.rows!==4)throw Error('SDOTの3列×4行の歩行画像を選択してください');
 const d=asset.dot,sw=d.width/3,sh=d.height/4;if(!Number.isInteger(sw)||!Number.isInteger(sh))throw Error('フレーム寸法が不正');
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<12||width>48||height<16||height>64)throw Error('出力寸法が不正');
 const rgba=decodeDot(d),boxes=[];
 for(let j=0;j<12;j++){let x0=sw,y0=sh,x1=-1,y1=-1;for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){let p=((Math.floor(j/3)*sh+y)*d.width+j%3*sw+x)*4;if(rgba[p+3]<128)continue;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}if(x1<0)throw Error('空の歩行コマ: '+(j+1));boxes.push({x0,y0,x1,y1,w:x1-x0+1,h:y1-y0+1})}
 const maxW=Math.max(...boxes.map(b=>b.w)),maxH=Math.max(...boxes.map(b=>b.h)),scale=Math.min((width-2)/maxW,Math.min(height-1,bodyHeight)/maxH),ow=width*3,oh=height*4,out=new Uint8ClampedArray(ow*oh*4);
 for(let [j,b] of boxes.entries()){let w=Math.max(1,Math.round(b.w*scale)),h=Math.max(1,Math.round(b.h*scale)),dx=j%3*width+Math.floor((width-w)/2),dy=Math.floor(j/3)*height+height-h;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sx=j%3*sw+b.x0+Math.min(b.w-1,Math.floor(x*b.w/w)),sy=Math.floor(j/3)*sh+b.y0+Math.min(b.h-1,Math.floor(y*b.h/h)),i=(sy*d.width+sx)*4,k=((dy+y)*ow+dx+x)*4;out.set(rgba.subarray(i,i+4),k)}}
 return {...asset,dot:encodeDot(ow,oh,out),cols:3,rows:4,normalizedWalk:true,sourceFrame:{width:sw,height:sh},displayWidth:width,displayHeight:height};
}
export function improveHeroWalk(data){let ids=new Set(data.assets.filter(a=>/^hero-(actor|npc)\d+$/.test(a.id)&&a.cols===3&&a.rows===4&&a.dot).map(a=>a.id));data.assets=data.assets.map(a=>ids.has(a.id)?normalizeWalkAsset(a):a);for(let m of data.maps||[]){if(m.travelMode!=='atlas'){m.spriteWidth=24;m.spriteHeight=32}}for(let a of data.actors||[]){a.displayWidth=24;a.displayHeight=32}return data}
export function characterSize(map,asset,override={}){if(map?.travelMode==='atlas')return {w:12,h:19};const n=(v,d,min,max)=>Number.isFinite(Number(v))&&Number(v)>0?Math.max(min,Math.min(max,Math.round(Number(v)))):d;let w=n(override.displayWidth,n(map?.spriteWidth,n(asset?.displayWidth,16,8,48),8,48),8,48),h=n(override.displayHeight,n(map?.spriteHeight,n(asset?.displayHeight,25,12,64),12,64),12,64);return {w,h}}
