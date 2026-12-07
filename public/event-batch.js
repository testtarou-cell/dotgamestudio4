// Editor metadata only: preserve every event command, flag and coordinate.
export function planEventBatch(events,indices,patch){
 if(!Array.isArray(events)||!Array.isArray(indices)||!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=events.length)||!patch||typeof patch!=='object')throw Error('イベント選択が不正');
 for(let [k,v] of Object.entries(patch))if(!['chapter','sceneName'].includes(k)||typeof v!=='string'||Array.from(v).length>64||/[\u0000-\u001f\u007f]/.test(v))throw Error('章・場面名が不正');
 let selected=new Set(indices),changed=0;
 return {events:events.map((e,i)=>{if(!selected.has(i))return e;let next={...e};for(let [k,v] of Object.entries(patch)){let name=v.trim();if(name)next[k]=name;else delete next[k]}if(JSON.stringify(e)===JSON.stringify(next))return e;changed++;return next}),get changed(){return changed}};
}
