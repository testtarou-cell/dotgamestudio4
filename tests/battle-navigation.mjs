import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../public/battle-ui.js',import.meta.url),'utf8');
const {battleCommandColumns,nextBattleCommand,layoutCells,makeBattleUI}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const directions={UP:[0,-1],DOWN:[0,1],LEFT:[-1,0],RIGHT:[1,0]};
assert.equal(battleCommandColumns(undefined),1);
for(let cols=1;cols<=5;cols++){
 const ui=makeBattleUI('dq');ui.parts.command.columns=cols;
 const cells=layoutCells(ui.parts.command,5,battleCommandColumns(ui));
 for(let i=0;i<5;i++)for(let [key,[dx,dy]] of Object.entries(directions)){
  const a=cells[i],dest=cells.findIndex(b=>b.x===a.x+dx*a.w&&b.y===a.y+dy*a.h);
  assert.equal(nextBattleCommand(i,key,cols),dest===-1?i:dest,[cols,i,key].join('/'));
 }
}
assert.equal(nextBattleCommand(0,'RIGHT',3),1);
assert.equal(nextBattleCommand(0,'DOWN',3),3);
assert.equal(nextBattleCommand(2,'DOWN',3),2);
console.log('Battle layout navigation: 100 directions over 1–5 columns; edges and empty cells');
