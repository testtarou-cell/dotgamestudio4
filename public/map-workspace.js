export function folderPath(value){return String(value||'').split('/').map(v=>v.trim()).filter(Boolean).slice(0,3).map(v=>v.slice(0,40))}
export function mapFolderTree(maps){let root={maps:[],folders:[]};for(let m of maps){let node=root;for(let name of folderPath(m.folder)){let next=node.folders.find(x=>x.name===name);if(!next){next={name,maps:[],folders:[]};node.folders.push(next)}node=next}node.maps.push(m)}return root}
export function pinchScale(startScale,startDistance,distance){if(![startScale,startDistance,distance].every(Number.isFinite)||startDistance<=0)return 1;return Math.max(1,Math.min(3,Math.round(startScale*distance/startDistance*100)/100))}
export function anchorScroll(oldScroll,anchor,oldScale,newScale){return Math.max(0,(oldScroll+anchor)*newScale/oldScale-anchor)}
