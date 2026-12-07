import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const s=await readFile(new URL('../public/ai-art-workflow.js',import.meta.url),'utf8');
const {artProductionQueue,artFitRect,removeMagenta}=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const data={"assets":[{"id":"a","dot":{"width":96,"height":96},"artOrigin":"ai-generated-individual"},{"id":"b","dot":{"width":240,"height":160},"artOrigin":"procedural-native-v1"},{"id":"c","dot":{"width":12,"height":12}}],"enemies":[{"name":"敵","asset":"a"},{"name":"未登録","asset":"z"},{"name":"寸法","asset":"c"}],"maps":[{"id":"forest","name":"森","battle":"b"},{"id":"world","travelMode":"atlas"},{"id":"inn"}]};
const q=artProductionQueue(data);assert.equal(q.length,4);assert.deepEqual(q.map(v=>v.status),['ready','missing','size','interim']);assert.equal(q[3].region,'森');console.log('art production queue: 6 checks passed');

assert.deepEqual(artFitRect(200,100,96,96),{x:0,y:24,w:96,h:48});
assert.deepEqual(artFitRect(100,100,240,160,true),{x:0,y:-40,w:240,h:240});
const raw=new Uint8ClampedArray([255,0,255,255,20,30,40,255]);assert.deepEqual([...removeMagenta(raw)],[255,0,255,0,20,30,40,255]);assert.equal(raw[3],255);
assert.throws(()=>artFitRect(0,100,96,96));console.log('direct image fit and transparency checks passed');
