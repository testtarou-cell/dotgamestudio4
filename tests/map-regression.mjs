import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
const cache=new Map();
async function load(name){if(cache.has(name))return cache.get(name);let source=await readFile(resolve(root,name),'utf8');for(const match of [...source.matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)]){const dep=await load(match[1].slice(2));source=source.replace(match[0], 'from '+JSON.stringify(dep))}const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');cache.set(name,url);return url}
const api=Object.assign({},...await Promise.all(["pixel-tools.js","route-navigation.js","map-traffic.js","foreground-tools.js","map-layers.js","object-drag.js"].map(async n=>import(await load(n)))));
function runRegression(api,check){
 const {blockedPixel,setBlockedPixel,footClear,sweepFoot,movementPath,routeAudit,chooseYieldStep,planGroupPlacement,copyObjectGroup,planGroupPaste,planObjectPlacement,paintForegroundMask,extractForeground,restoreForegroundMask,editorLayerVisible,setEditorLayer,objectAtCell,resizeTarget}=api;
 const map=(w=6,h=5)=>({map:{w,h,tiles:Array(w*h).fill(0)},mapObjects:[],pixelSweep:true,pixelDetour:true});
 let m=map();check('clear path',movementPath(m,1,1,2,1)?.length===2);
 setBlockedPixel(m,32,29,true);let path=movementPath(m,1,1,2,1);
 check('detour',path?.length>2);check('detour foot clearance',path?.every(([x,y])=>footClear(m,x*16+8,y*16+14)));
 check('invalid coordinate blocked',blockedPixel(m,NaN,1));check('boundary',!movementPath(m,0,0,-1,0));
 check('sweep occupancy',sweepFoot(m,24,30,8,0,x=>x<=26).x===26);
 let audit=routeAudit(m,[{kind:'start',x:1,y:1}]);check('route connected',audit.sizes.length===1);
 m=map();m.npcYield=true;let npc={x:2,y:2,ox:2,oy:2,moveType:'random',radius:3};let yieldStep=chooseYieldStep(m,npc,1,2);check('NPC yields laterally',yieldStep&&yieldStep.x===2&&yieldStep.y!==2);check('fixed NPC',!chooseYieldStep(m,{...npc,moveType:'fixed'},1,2));
 m=map();let original=[{x:1,y:1,w:1,h:1,under:[1],asset:'a'},{x:2,y:1,w:1,h:1,under:[0],asset:'b'}];m.mapObjects=original;m.map.tiles[7]=m.map.tiles[8]=2;
 let move=planGroupPlacement(m,[0,1],1,0);check('group move',!move.error&&move.objects[0].x===2&&move.objects[1].x===3);check('restore ground',move.tiles[7]===1);check('group nonmutation',m.map.tiles[7]===2&&original[0].x===1);
 check('group event guard',!!planGroupPlacement(m,[0,1],1,0,[{x:3,y:1}]).error);
 let clip=copyObjectGroup(original),dest=map();dest.map.tiles[14]=1;let paste=planGroupPaste(dest,clip,2,2);
 check('cross-map paste',paste.added?.length===2);check('destination ground',paste.added?.[0].under[0]===1);check('paste atomic',dest.map.tiles[14]===1&&dest.mapObjects.length===0);
 check('paste mask guard',!!planGroupPaste({...dest,pixelCollision:{14:'mask'}},clip,2,2).error);
 check('paste event guard',!!planGroupPaste(dest,clip,2,2,[{x:3,y:2}]).error);
 let placed={...dest,map:{...dest.map,tiles:paste.tiles},mapObjects:paste.objects};let resize=planObjectPlacement(placed,1,3,2,2,1);check('resize pasted object',!resize.error&&resize.object.w===2);
 check('object hit',objectAtCell(paste.objects,3,2)===1);check('resize lower bound',resizeTarget(paste.objects[0],2,2,-10,-10).w===1);
 let mask=new Uint8Array(9),rgba=new Uint8ClampedArray(36).fill(255);paintForegroundMask(mask,3,3,0,0,1,true);let fg=extractForeground(rgba,mask,3,3);
 check('foreground round trip',String(restoreForegroundMask(rgba,fg,3,3))===String(mask));check('foreground source unchanged',rgba.every(x=>x===255));check('foreground transparency',fg[35]===0);
 let layers=setEditorLayer({},'front',false);check('editor hidden',!editorLayerVisible(layers,'front'));check('play unaffected',editorLayerVisible(layers,'front',true));check('other layer unaffected',editorLayerVisible(layers,'object'));
}

let count=0;runRegression(api,(name,ok)=>{assert.ok(ok,name);count++;console.log('PASS '+name)});console.log(count+' integration checks passed');
