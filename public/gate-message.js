export const defaultGateMessage='この先へ進むには先のイベントを完了する必要がある。';
export function gateMessage(gate,{portal=false,atlas=false}={}){
 let text=typeof gate?.lockedMessage==='string'?gate.lockedMessage.trim():'';
 if(!text&&(!portal||atlas))return null;
 text=(text||defaultGateMessage).slice(0,512);
 return {dialogMode:'text',text,speaker:'',portrait:''};
}
export function unmetGate(event,flags){return !!event?.requires&&!flags?.[event.requires]&&(!event.flag||!flags?.[event.flag])}
