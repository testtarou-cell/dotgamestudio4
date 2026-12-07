// Apply only explicit, known legacy artwork IDs; never change face or standing references.
import prior from './hero-ai-pack-0126.js';
import more from './hero-ai-pack-0127.js';
const pack=[...prior,...more];
export function applyIndividualArt(data,assets=pack){
 let refs=0,added=0,ids=new Map();
 for(let a of assets){
  if(!data.assets.some(v=>v.id===a.id)){data.assets.push(structuredClone(a));added++}
  for(let id of a.replaceIds||[])ids.set(id,a.id);
 }
 const change=(o,k)=>{if(o&&ids.has(o[k])){o[k]=ids.get(o[k]);refs++}};
 for(let a of data.actors||[])change(a,'asset');
 for(let a of data.enemies||[])change(a,'asset');
 for(let m of data.maps||[]){change(m,'battle');for(let a of m.mobs||[])change(a,'asset');for(let a of m.stamps||[])change(a,'asset');for(let a of m.mapObjects||[])change(a,'asset')}
 for(let a of [...(data.events||[]),...(data.eventRules||[])])change(a,'asset');
 change(data.world,'battle');
 return {refs,added};
}
export default pack;
