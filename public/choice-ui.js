// Set all text metrics explicitly; no dependency on underlying screen.
export function drawEventChoice(g,c,index){
 g.save();
 try{
  g.textBaseline='middle';g.textAlign='left';g.font='10px sans-serif';
  g.fillStyle='#172844';g.fillRect(8,83,224,72);
  g.strokeStyle='#d9b76c';g.strokeRect(8.5,83.5,223,71);
  g.fillStyle='#fff';const chars=Array.from(String(c.text??''));g.fillText(chars.slice(0,22).join(''),16,96,208);g.fillText(chars.slice(22).join(''),16,108,208);
  for(let [i,t] of [c.yes,c.no].entries()){
   let y=115+i*17,h=16;
   if(i===index){g.fillStyle='#385d79';g.fillRect(12,y,216,h)}
   g.fillStyle='#fff';g.fillText((i===index?'▶ ':'  ')+String(t??''),18,y+h/2,204);
  }
 }finally{g.restore()}
}
