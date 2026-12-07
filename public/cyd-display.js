// Physical 320x240 layout only; no gameplay or raw touch calibration here.
const rect=(x,y,w,h)=>Object.freeze({x,y,w,h});
export const CYD_VIEWS=Object.freeze({touch:rect(40,0,240,160),full:rect(0,0,320,240)});
export const CYD_BUTTONS=Object.freeze([
 ['UP',33,164,24,24],['DOWN',33,212,24,24],['LEFT',9,188,24,24],['RIGHT',57,188,24,24],['A',266,164,40,40],['B',220,196,40,40],['L',4,8,32,24],['R',284,8,32,24],['SELECT',90,190,62,23],['START',158,190,50,23]
].map(([id,x,y,w,h],i)=>Object.freeze({id,code:i+1,...rect(x,y,w,h)})));
export function cydLayout(mode){if(mode!=='touch'&&mode!=='full')throw Error('表示モード不正');return {view:CYD_VIEWS[mode],buttons:mode==='touch'?CYD_BUTTONS:[]}}
export function cydTouchCode(mode,x,y){let {buttons}=cydLayout(mode);if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=320||y<0||y>=240)return 0;return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)?.code||0}
