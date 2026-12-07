// Independent page metadata and geometry-based selection. No executable user code.
export const pageIdPattern=/^page_[a-f0-9]{32}$/;
export function uiPages(p){return Array.isArray(p.world?.uiPages)?p.world.uiPages:[]}
export function pageLinks(p,id){return Object.entries(p.screens||{}).flatMap(([screen,nodes])=>Array.isArray(nodes)?nodes.filter(n=>n?.type==='button'&&n.action==='goto:'+id).map(n=>({screen,text:n.text})):[])}
export function pageIssues(p){
 const rows=p.world?.uiPages;if(rows===undefined)return [];if(!Array.isArray(rows)||rows.length>32)return ['追加画面は最大32件'];
 const ids=new Set(),out=[];for(const a of rows){if(!a||typeof a.id!=='string'||!pageIdPattern.test(a.id)||ids.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>64||!Array.isArray(p.screens?.[a.id]))out.push('追加画面の形式またはIDが不正');else ids.add(a.id)}
 return out;
}
export function pageButtons(nodes){return (nodes||[]).filter(n=>n.type==='button'&&n.visible).sort((a,b)=>a.y-b.y||a.x-b.x)}
export function nextPageButton(buttons,index,key){
 if(!buttons.length)return 0;index=Math.max(0,Math.min(buttons.length-1,index));let a=buttons[index],cx=a.x+a.w/2,cy=a.y+a.h/2,d={UP:[0,-1],DOWN:[0,1],LEFT:[-1,0],RIGHT:[1,0]}[key];if(!d)return index;
 let result=index,best=Infinity;
 for(let [i,b] of buttons.entries()){if(i===index)continue;let dx=b.x+b.w/2-cx,dy=b.y+b.h/2-cy,forward=dx*d[0]+dy*d[1],cross=Math.abs(dx*d[1]-dy*d[0]);if(forward<=0)continue;let score=forward+cross*2;if(score<best){best=score;result=i}}
 return result;
}
export function hitPageButton(buttons,x,y){for(let i=buttons.length-1;i>=0;i--){let n=buttons[i];if(x>=n.x&&y>=n.y&&x<n.x+n.w&&y<n.y+n.h)return i}return -1}
export function navigationAudit(p){
 let pages=uiPages(p),ids=new Set(pages.map(x=>x.id)),issues=[],edges=[];
 for(let [from,nodes] of Object.entries(p.screens||{}))for(let n of Array.isArray(nodes)?nodes:[]){if(n?.type!=='button'||typeof n.action!=='string'||!n.action.startsWith('goto:'))continue;let to=n.action.slice(5);edges.push({from,to,text:n.text||'',visible:n.visible===true});if(!ids.has(to))issues.push('遷移先なし：'+from+' / '+n.text);if(!['title','menu'].includes(from)&&!ids.has(from))issues.push('遷移未対応の画面：'+from)}
 const reached=new Set(['title','menu']);for(let i=0;i<pages.length+1;i++)for(let e of edges)if(e.visible&&reached.has(e.from)&&ids.has(e.to))reached.add(e.to);
 for(let a of pages)if(!reached.has(a.id))issues.push('タイトル・メニューから到達できない：'+a.name);
 return {edges,issues};
}

export function supportsPageActions(p,screen){return ['title','menu'].includes(screen)||uiPages(p).some(a=>a.id===screen)}
export function actionGroups(p,screen){
 if(!supportsPageActions(p,screen))return [];
 const custom=uiPages(p).some(a=>a.id===screen),root=screen==='title';
 const builtins=[['items','どうぐ'],['magic','じゅもん'],['equip','そうび'],['status','つよさ'],['quests','クエスト'],['journal','冒険記録'],['settings','せってい'],['save','ゲーム進行保存'],['shop','ショップ']];
 if(root)builtins.splice(0,builtins.length,['new','ゲーム開始'],['load','ゲーム再開'],['settings','せってい']);
 else if(!custom)builtins.push(['load','ゲーム再開'],['ending','エンディング表示']);
 else builtins.push(['new','ゲーム開始（タイトルから）'],['load','ゲーム再開（タイトルから）']);
 return [
  {label:'基本操作',options:[['none','未設定'],['close',root?'ゲーム開始（従来の閉じる）':'閉じる'],...(custom?[['back','前の画面へ戻る']]:[])]},
  {label:'追加画面へ遷移',options:uiPages(p).map(a=>['goto:'+a.id,'画面へ：'+a.name])},
  {label:'標準RPG機能',options:builtins}
 ];
}
