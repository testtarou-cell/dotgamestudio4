import {tileFootClear} from './pixel-tools.js';
import {routeAudit} from './route-navigation.js';
// Only freshly loaded sample maps are eligible. Keep atlas and unsafe starts unchanged.
export function enableSampleMovement(maps,pointsFor){
 let enabled=[],skipped=[];
 for(let m of maps){if(m.travelMode==='atlas'||m.id==='world'){skipped.push({id:m.id,reason:'atlas'});continue}
 let points=pointsFor(m),bad=points.filter(p=>['start','entry','exit','touch'].includes(p.kind)&&!tileFootClear(m,p.x,p.y));
 if(bad.length){skipped.push({id:m.id,reason:'blocked anchor'});continue}
 let trial={...m,pixelSweep:true,pixelDetour:true},before=routeAudit(m,points),after=routeAudit(trial,points);
 let oldIssues=new Set(before.issues.map(p=>p.kind+':'+p.x+','+p.y));
 if(after.issues.some(p=>!oldIssues.has(p.kind+':'+p.x+','+p.y))){skipped.push({id:m.id,reason:'route regression'});continue}
 m.pixelSweep=true;m.pixelDetour=true;m.npcYield=true;m.freeMovement=true;enabled.push(m.id);
 }
 return {enabled,skipped};
}
