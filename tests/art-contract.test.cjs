const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const zlib=require('node:zlib');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const sandbox={};vm.runInNewContext(read('art/style.js'),sandbox);
const art=sandbox.ProjectGameArt;
const game=read('index.html'),hub=read('hub.js'),renderer=read('art/render3d.js');
function registry(name){const line=game.match(new RegExp('^const '+name+'=(.*);$','m'));assert.ok(line,'Missing game registry '+name);return vm.runInNewContext('('+line[1]+')',{weighted:(_weight,w)=>w});}
const weapons=registry('weapons'),heroes=registry('heroes');
const meshMatch=read('art/mesh-pack.js').match(/PROJECTGAME_MESH_PACK=(.+);/);
const meshes=JSON.parse(zlib.inflateSync(Buffer.from(JSON.parse(meshMatch[1]),'base64')).toString());
test('every weapon and ability has an explicit matching visual contract',()=>{art.assertCoverage(weapons,heroes);assert.throws(()=>art.assertCoverage({...weapons,unregistered:{}},heroes),/Missing weapon art contract/);assert.throws(()=>art.assertCoverage(weapons,{...heroes,unregistered:{}}),/Missing ability art contract/);});
test('weapon assets, sockets, animation and fallback are valid',()=>{const profiles={dual:['R','L'],heavy:['R'],ranged:['L']};for(const [id,w] of Object.entries(art.weapons)){assert.ok(meshes[w.mesh]?.length,id+' missing mesh');assert.ok(profiles[w.pose],id+' missing animation profile');assert.deepEqual(Array.from(w.hands),profiles[w.pose]);assert.ok(['blade','bow'].includes(w.fallback));assert.ok(w.fallback==='bow'?w.length===0:w.length>0);assert.ok(w.name&&w.desc&&Number.isInteger(w.level));}assert.throws(()=>art.weapon('missing'),/Missing weapon/);});
test('abilities use shared semantic effect colors',()=>{for(const a of Object.values(art.abilities)){assert.ok(['heal','speed','poison'].includes(a.effect));assert.match(art.colors[a.effect],/^#[0-9a-f]{6}$/i);}assert.throws(()=>art.ability('missing'),/Missing ability/);});
test('runtime uses the contract and loads it before consumers',()=>{const scripts=Array.from(game.matchAll(/<script src="([^"]+)"/g),x=>x[1]);for(const p of ['art/render3d.js','hub.js'])assert.ok(scripts.indexOf('art/style.js')>=0&&scripts.indexOf('art/style.js')<scripts.indexOf(p));assert.match(hub,/ProjectGameArt\.weapons/);assert.match(hub,/ProjectGameArt\.abilities/);assert.match(renderer,/ProjectGameArt\.weapon\(/);assert.match(renderer,/profile\.hands/);assert.match(renderer,/profile\.mesh/);assert.match(game,/ProjectGameArt\.assertCoverage\(weapons,heroes\)/);assert.match(game,/ProjectGameArt\.weapon\(/);assert.match(game,/ProjectGameArt\.ability\(/);for(const s of [renderer,hub,game.match(/<script>([\s\S]*?)<\/script>/)[1]])assert.doesNotThrow(()=>new vm.Script(s));});
