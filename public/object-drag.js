// Dragging preserves the clicked offset; only pointer release commits.
export function objectAtCell(objects,x,y){for(let i=objects.length-1;i>=0;i--){let o=objects[i];if(x>=o.x&&y>=o.y&&x<o.x+o.w&&y<o.y+o.h)return i}return -1}
export function dragTarget(o,startX,startY,x,y){return {x:o.x+x-startX,y:o.y+y-startY}}

// Resize from the bottom-right corner, keeping the top-left anchored.
export function resizeTarget(o,startX,startY,x,y){return {x:o.x,y:o.y,w:Math.max(1,Math.min(12,o.w+x-startX)),h:Math.max(1,Math.min(12,o.h+y-startY))}}
