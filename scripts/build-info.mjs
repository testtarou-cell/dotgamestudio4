import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
let commit=(process.env.WORKERS_CI_COMMIT_SHA||process.env.GITHUB_SHA||'').trim();
if(!/^[a-f0-9]{40}$/i.test(commit)){try{commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()}catch{commit=''}}
if(!/^[a-f0-9]{40}$/i.test(commit))commit=null;
const {version}=JSON.parse(readFileSync(new URL('./studio-version.json',import.meta.url),'utf8'));
if(typeof version!=='string'||!/^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/i.test(version))throw Error('Invalid Studio3 version');
const info={version,commit,builtAt:new Date().toISOString()};
writeFileSync(new URL('../public/build-info.json',import.meta.url),JSON.stringify(info,null,2)+'\n');
console.log('Studio3 build:',info.version,info.commit||'unknown',info.builtAt);
