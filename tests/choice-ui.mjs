import assert from 'node:assert/strict';
import {drawEventChoice} from '../public/choice-ui.js';
for(const inherited of ['top','alphabetic','bottom']){
 for(const selected of [0,1]){
  let log=[],saved;const g={textBaseline:inherited,textAlign:'right',save(){saved=[this.textBaseline,this.textAlign]},restore(){[this.textBaseline,this.textAlign]=saved},fillRect(x,y,w,h){log.push({type:'rect',x,y,w,h,color:this.fillStyle})},strokeRect(){},fillText(t,x,y,w){log.push({type:'text',t,x,y,w,baseline:this.textBaseline,align:this.textAlign})}};
  drawEventChoice(g,{text:'どちらにしますか？',yes:'はい',no:'いいえ'},selected);
  const rect=log.find(x=>x.color==='#385d79'),label=log.find(x=>x.type==='text'&&x.t.startsWith('▶'));
  assert.equal(label.y,rect.y+rect.h/2);assert.equal(label.baseline,'middle');assert.equal(label.align,'left');assert.equal(label.t,selected?'▶ いいえ':'▶ はい');assert.equal(g.textBaseline,inherited);assert.equal(g.textAlign,'right');assert.ok(rect.y+rect.h<=155);
 }
}console.log('Choice text and highlight share row geometry regardless of previous canvas state');
