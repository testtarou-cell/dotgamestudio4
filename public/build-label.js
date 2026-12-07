export function formatBuildInfo(info){
 const version=typeof info?.version==='string'&&/^[0-9]+\.[0-9]+\.[0-9]+(?:-[a-z0-9.]+)?$/i.test(info.version)?info.version:null;
 const commit=typeof info?.commit==='string'&&/^[a-f0-9]{40}$/i.test(info.commit)?info.commit:null;
 const date=new Date(info?.builtAt||'');
 const time=Number.isFinite(date.getTime())?new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(date):null;
 return {text:(version?'開発版 '+version:'バージョン不明')+' ｜ '+(commit?commit.slice(0,7):'Commit 不明')+' ｜ '+(time?time+' JST':'ビルド日時不明'),title:'GitHub commit: '+(commit||'不明')+' / UTC: '+(time?date.toISOString():'不明')};
}
if(typeof document!=='undefined'){const el=document.getElementById('buildInfo');if(el)fetch('./build-info.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('build metadata unavailable');return r.json()}).then(info=>{const q=formatBuildInfo(info);el.textContent=q.text;el.title=q.title}).catch(()=>{const q=formatBuildInfo(null);el.textContent=q.text;el.title=q.title})}
