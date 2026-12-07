// Single-pass display-only interpolation. Never evaluate user text as code.
export const textBindings=[
 ['name','作品名','プロジェクト → 作品名'],
 ['dialog','現在の会話文','シナリオ制作 → 会話文・会話コマンド。会話画面用'],
 ['speaker','現在の話者','シナリオ制作 → 話者・会話コマンド。会話画面用'],
 ['actor','仲間の名前','データベース → 仲間 → 名前'],
 ['hp','現在HP','データベース → 仲間 → 最大HP。戦闘・回復で変動'],
 ['maxHp','最大HP','データベース → 仲間 → 最大HP・成長'],
 ['mp','現在MP','データベース → 仲間 → 最大MP。魔法・回復で変動'],
 ['maxMp','最大MP','データベース → 仲間 → 最大MP・成長'],
 ['level','レベル','データベース → 仲間 → 成長設定。戦闘経験値で変動'],
 ['atk','攻撃力（装備込み）','データベース → 仲間・道具'],
 ['def','防御力（装備込み）','データベース → 仲間・道具'],
 ['xp','現在レベルの経験値','データベース → 敵の報酬・仲間の成長'],
 ['job','職業名','データベース → 職業・仲間'],
 ['gold','現在所持金','データベース → 初期所持金・所持品・装備。売買・報酬で変動'],
 ['objective','現在の冒険の目的','データベース → 冒険の目的・図鑑・HUD。前提を満たす最初の未完了目的。完了すると空欄'],
 ['map','現在のマップ名','マップ → マップ基本情報 → マップ名'],
 ['statusTitle','ステータス見出し','つよさ・詳細画面。詳細は選択した仲間名'],
 ['shopTitle','ショップ見出し','ショップ・宿屋のイベント。通常は道具屋'],
 ['notice','操作案内・通知','ショップ・メニューの実行時メッセージ'],
 ['saveResult','保存結果','ゲーム内セーブ結果画面用']
];
export const safeBindingKey=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
const own=(o,k)=>!!o&&Object.hasOwn(o,k);
export function renderUiText(text,values,{stat=()=>null,statLabel=()=>null,variables={},flags={}}={}){
 return String(text??'').replace(/\{([a-zA-Z]+)(?::([a-zA-Z0-9_-]{1,64}))?\}/g,(token,kind,id)=>{
  if(id===undefined)return own(values,kind)?String(values[kind]??''):token;
  if(!safeBindingKey(id))return token;
  if(kind==='stat'||kind==='statLabel')return String((kind==='stat'?stat:statLabel)(id)??'');
  if(kind==='var')return String(own(variables,id)&&Number.isSafeInteger(variables[id])?variables[id]:0);
  if(kind==='flag')return own(flags,id)&&flags[id]===true?'ON':'OFF';
  return token;
 });
}
export function bindingIssues(text,defs=[],symbols=[]){
 let known=new Set(textBindings.map(x=>x[0])),stats=new Set(defs.map(x=>x.id)),vars=new Set(symbols.filter(x=>x.type==='variable').map(x=>x.key)),flags=new Set(symbols.filter(x=>x.type==='flag').map(x=>x.key)),issues=[];
 for(let m of String(text??'').matchAll(/\{([a-zA-Z]+)(?::([a-zA-Z0-9_-]{1,64}))?\}/g)){
  let [token,k,id]=m;
  if(id===undefined?!known.has(k):!safeBindingKey(id)||(['stat','statLabel'].includes(k)?!stats.has(id):k==='var'?!vars.has(id):k==='flag'?!flags.has(id):true))issues.push(token+'：未登録または不明な連携');
 }
 return [...new Set(issues)];
}
