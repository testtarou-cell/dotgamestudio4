import assert from 'node:assert/strict';
import {espCompatibility,packEspDraft} from '../public/esp-portable.js';
import {encodeDot} from '../public/sdot.js';
import {zipProject} from '../public/data-exchange.js';
const rgba=new Uint8ClampedArray(2*17*4);for(let i=0;i<rgba.length;i+=4)rgba.set([255,0,0,i===0?0:255],i);
const p={name:'test',world:{maps:[{id:'main',map:{w:30,h:20,tiles:Array(600).fill(0)},portals:[]}],title:'a',music:[]},rpg:{assets:[{id:'a',dot:encodeDot(2,17,rgba)}],eventRules:[],commonEvents:[]},events:[],screens:{}};
const before=JSON.stringify(p),report=espCompatibility(p);assert.equal(report.runtimeReady,false);assert.equal(report.hardwareVerified,false);assert.equal(report.issues.length,0);assert.equal(report.bytes,102);assert.equal(report.maxStripBytes,96);
const z=packEspDraft(p),v=new DataView(z.buffer,z.byteOffset,z.byteLength),files={};let i=0;while(v.getUint32(i,true)===0x04034b50){let n=v.getUint16(i+26,true),len=v.getUint32(i+18,true),start=i+30+n+v.getUint16(i+28,true);files[new TextDecoder().decode(z.subarray(i+30,i+30+n))]=z.subarray(start,start+len);i=start+len}
const m=JSON.parse(new TextDecoder().decode(files['manifest.json']));assert.deepEqual(m.assets[0].strips,[{y:0,height:16,offset:0,length:96},{y:16,height:1,offset:96,length:6}]);assert.deepEqual([...files['assets.bin'].slice(0,6)],[0,248,0,0,248,255]);assert.deepEqual(JSON.parse(new TextDecoder().decode(zipProject(z))),p);assert.equal(JSON.stringify(p),before);
p.world.title='missing';assert.ok(espCompatibility(p).issues.some(i=>i.kind==='error'));assert.throws(()=>packEspDraft(p));console.log('ESP draft: report, 16-row offsets, RGB565 alpha bytes, project round trip, no mutation, missing reference gate');
