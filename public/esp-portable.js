// Experimental ESP32 transfer package, not an executable game or firmware.
import {decodeDot} from './sdot.js';
import {assetReferences} from './asset-audit.js';
import {validatePixelCollision} from './pixel-tools.js';
import {zipStore} from './data-exchange.js';
export const ESP_PROFILE=Object.freeze({width:240,height:160,tile:16,stripRows:16,color:'RGB565LE+alpha8',targetFps:30});
const LIMIT=48000000;
export function espCompatibility(p){
 const assets=p.rpg?.assets||[],maps=p.world?.maps||[],ids=new Set(),issues=[],commands=new Set(),rows=[],refs=assetReferences(p);
 for(const [i,e] of (p.rpg?.eventRules||[]).entries())for(const [j,page] of (e.pages||[]).entries())for(const [k,c] of (page.commands||[]).entries())for(const key of ['asset','portrait','standing'])if(c[key])refs.push({id:c[key],path:'eventRules.'+i+'.pages.'+j+'.commands.'+k+'.'+key});
 for(const [i,e] of (p.rpg?.commonEvents||[]).entries())for(const [j,c] of (e.commands||[]).entries())for(const key of ['asset','portrait','standing'])if(c[key])refs.push({id:c[key],path:'commonEvents.'+i+'.commands.'+j+'.'+key});
 for(const a of assets){if(!a.id||ids.has(a.id))issues.push({kind:'error',message:'素材ID不正/重複: '+a.id});ids.add(a.id);let d=a.dot;
  if(!d){issues.push({kind:'conversion',message:'SDOT変換が必要: '+a.id+(a.mapRef?' (生成マップ)': '')});continue}
  if(d.format!=='SDOT1'||!['raw','rle','indexed8'].includes(d.encoding)||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<1||d.height<1||d.width>960||d.height>960){issues.push({kind:'error',message:'SDOT形式不正: '+a.id});continue}
  rows.push({id:a.id,width:d.width,height:d.height,bytes:d.width*d.height*3,stripBytes:d.width*Math.min(16,d.height)*3});
 }
 for(const ref of refs)if(!ids.has(ref.id))issues.push({kind:'error',message:'未登録素材: '+ref.id+' / '+ref.path});
 const mapIds=new Set(maps.map(m=>m.id));
 if(!maps.length||mapIds.size!==maps.length)issues.push({kind:'error',message:'マップID不正/重複'});
 for(const m of maps){if(m.map?.w!==30||m.map?.h!==20||m.map?.tiles?.length!==600||!validatePixelCollision(m))issues.push({kind:'error',message:'マップ/通行マスク不正: '+m.id});for(const q of m.portals||[])if(!mapIds.has(q.to))issues.push({kind:'error',message:'移動先なし: '+m.id+' → '+q.to});}
 for(const e of [...(p.rpg?.eventRules||[]),...(p.rpg?.commonEvents||[])])for(const list of [e.commands||[],...(e.pages||[]).map(x=>x.commands||[])])for(const c of list)commands.add(c.type);
 const bytes=rows.reduce((n,a)=>n+a.bytes,0);if(bytes>LIMIT)issues.push({kind:'error',message:'試験画像パック上限48MB超過'});
 for(const [i,b] of (p.world?.music||[]).entries())if(b.format!=='STUDIO3-BGM1')issues.push({kind:'conversion',message:'音声形式変換/再生検証が必要: '+(b.name||i)});
 return {format:'STUDIO3-ESP-AUDIT1',project:p.name,profile:ESP_PROFILE,mapCount:maps.length,assetCount:assets.length,sdotCount:rows.length,bytes,maxStripBytes:Math.max(0,...rows.map(a=>a.stripBytes)),assets:rows,commands:[...commands].sort(),issues,runtimeReady:false,hardwareVerified:false};
}
// Rows are stored consecutively in assets.bin; each independently seekable by offset.
// RGB565 little-endian followed by alpha8 for each pixel. No game logic changes.
export function espDraftEntries(p){
 const audit=espCompatibility(p);if(audit.issues.some(x=>x.kind==='error'))throw Error('ESP32検査エラーを解消してください');
 const data=new Uint8Array(audit.bytes),byId=new Map(p.rpg.assets.map(a=>[a.id,a]));let offset=0;
 const manifest={format:'STUDIO3-ESP-DRAFT1',profile:ESP_PROFILE,project:p.name,runtimeReady:false,hardwareVerified:false,issues:audit.issues,assets:[]};
 for(const a of audit.assets){let rgba=decodeDot(byId.get(a.id).dot),strips=[];for(let y=0;y<a.height;y+=16){let height=Math.min(16,a.height-y),start=offset;for(let i=y*a.width*4;i<(y+height)*a.width*4;i+=4){let c=(rgba[i]>>3)<<11|(rgba[i+1]>>2)<<5|(rgba[i+2]>>3);data[offset++]=c&255;data[offset++]=c>>8;data[offset++]=rgba[i+3]}strips.push({y,height,offset:start,length:offset-start})}manifest.assets.push({id:a.id,width:a.width,height:a.height,strips})}
 const enc=new TextEncoder();return [['manifest.json',enc.encode(JSON.stringify(manifest))],['assets.bin',data],['project.json',enc.encode(JSON.stringify(p))]];
}

export function packEspDraft(p){return zipStore(espDraftEntries(p))}
