import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const N=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../public/ui-navigation.js',import.meta.url))).toString('base64'));
const id='page_'+'a'.repeat(32),p={world:{uiPages:[{id,name:'人物紹介'}]},screens:{[id]:[]}};
const options=k=>N.actionGroups(p,k).flatMap(x=>x.options.map(y=>y[0]));
assert.ok(options('menu').includes('goto:'+id));assert.ok(options('title').includes('goto:'+id));assert.ok(options(id).includes('back'));assert.ok(options(id).includes('items'));assert.ok(!options('title').includes('items'));assert.deepEqual(options('battle'),[]);assert.deepEqual(options('hud'),[]);
console.log('UI action groups: separate custom screens and built-in actions, context validation');
