// AI drafts are data only. Never execute generated code.
export function promptFor(kind,idea,context){
const rules={event:'{"events":[{"x":15,"y":8,"text":"会話","enemy":-1,"flag":"","requires":""}]}',enemy:'{"enemies":[{"name":"敵","hp":20,"atk":5,"def":1,"xp":10,"gold":5}]}',quest:'{"quests":[{"name":"依頼","description":"内容","enemy":0,"reward":20}]}',story:'{"story":"日本語の物語案"}',art:'{"prompt":"画像生成用の詳細なプロンプト"}'};
return 'あなたは240×160 RGB565向けのオリジナルRPG制作支援者です。既存作品の固有素材をコピーしない。JSONオブジェクトのみ返す。コードやHTMLは禁止。最大8件。形式: '+rules[kind]+'\n制作指示: '+idea+'\n参考データ: '+JSON.stringify(context)+'\nイベント座標はx=0〜29,y=0〜19。敵番号は既存の一覧の0始まり、戦闘なしは-1。';
}
const str=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('文字列の形式または長さが不正');return v};
const int=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error('数値範囲が不正');return v};
export function parseDraft(raw,kind,enemyCount){
if(typeof raw!=='string'||raw.length>50000)throw Error('応答が長すぎます');
let q=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));
if(!q||typeof q!=='object'||Array.isArray(q))throw Error('JSONオブジェクトが必要');
if(kind==='story')return {story:str(q.story,8000)};
if(kind==='art')return {prompt:str(q.prompt,4000)};
let key={event:'events',enemy:'enemies',quest:'quests'}[kind];if(!key||!Array.isArray(q[key])||q[key].length<1||q[key].length>8)throw Error('1〜8件の配列が必要');
return {[key]:q[key].map(a=>{if(!a||typeof a!=='object')throw Error('不正な項目');if(kind==='event')return {x:int(a.x,0,29),y:int(a.y,0,19),text:str(a.text,1000),enemy:int(a.enemy,-1,enemyCount-1),flag:str(a.flag??'',80),requires:str(a.requires??'',80)};if(kind==='enemy')return {name:str(a.name,40),hp:int(a.hp,1,9999),atk:int(a.atk,0,999),def:int(a.def,0,999),xp:int(a.xp,0,9999),gold:int(a.gold,0,9999)};return {name:str(a.name,80),description:str(a.description,1000),enemy:int(a.enemy,0,enemyCount-1),reward:int(a.reward,0,9999)}})};
}
