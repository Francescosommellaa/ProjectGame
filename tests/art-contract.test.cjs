const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const zlib=require('node:zlib');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const sandbox={};vm.runInNewContext(read('art/style.js'),sandbox);
const art=sandbox.ProjectGameArt;
const game=read('index.html'),hub=read('hub.js'),renderer=read('art/render3d.js'),parts=read('art/character-parts.js');
function registry(name){const line=game.match(new RegExp('^const '+name+'=(.*);$','m'));assert.ok(line,'Missing game registry '+name);return vm.runInNewContext('('+line[1]+')',{weighted:(_weight,w)=>w});}
const weapons=registry('weapons'),heroes=registry('heroes');
const meshMatch=read('art/mesh-pack.js').match(/PROJECTGAME_MESH_PACK=(.+);/);
const meshes=JSON.parse(zlib.inflateSync(Buffer.from(JSON.parse(meshMatch[1]),'base64')).toString());
test('every weapon and ability has an explicit matching visual contract',()=>{art.assertCoverage(weapons,heroes);assert.throws(()=>art.assertCoverage({...weapons,unregistered:{}},heroes),/Missing weapon art contract/);assert.throws(()=>art.assertCoverage(weapons,{...heroes,unregistered:{}}),/Missing ability art contract/);});
test('weapon assets, sockets, animation and fallback are valid',()=>{const profiles={dual:['R','L'],heavy:['R'],ranged:['L']};for(const [id,w] of Object.entries(art.weapons)){assert.ok(meshes[w.mesh]?.length,id+' missing mesh');assert.ok(profiles[w.pose],id+' missing animation profile');assert.deepEqual(Array.from(w.hands),profiles[w.pose]);assert.ok(['blade','bow'].includes(w.fallback));assert.ok(w.fallback==='bow'?w.length===0:w.length>0);assert.ok(w.name&&w.desc&&Number.isInteger(w.level));}assert.throws(()=>art.weapon('missing'),/Missing weapon/);});
test('abilities use shared semantic effect colors',()=>{for(const a of Object.values(art.abilities)){assert.ok(['heal','speed','poison'].includes(a.effect));assert.match(art.colors[a.effect],/^#[0-9a-f]{6}$/i);}assert.throws(()=>art.ability('missing'),/Missing ability/);});
test('runtime uses the contract and loads it before consumers',()=>{const scripts=Array.from(game.matchAll(/<script src="([^"]+)"/g),x=>x[1]);for(const p of ['art/render3d.js','hub.js'])assert.ok(scripts.indexOf('art/style.js')>=0&&scripts.indexOf('art/style.js')<scripts.indexOf(p));assert.match(hub,/ProjectGameArt\.weapons/);assert.match(hub,/ProjectGameArt\.abilities/);assert.match(renderer,/ProjectGameArt\.weapon\(/);assert.match(renderer,/profile\.hands/);assert.match(renderer,/profile\.mesh/);assert.match(game,/ProjectGameArt\.assertCoverage\(weapons,heroes\)/);assert.match(game,/ProjectGameArt\.weapon\(/);assert.match(game,/ProjectGameArt\.ability\(/);for(const s of [renderer,hub,game.match(/<script>([\s\S]*?)<\/script>/)[1]])assert.doesNotThrow(()=>new vm.Script(s));});

test('creator options are bounded, migrated and presentation-only',()=>{
 const c=art.character;
 assert.equal(c.tones.length,6);
 for(const body of c.body)for(const face of c.face)for(const build of c.build)for(const hair of c.hair){
  const input={body,face,build,hair,tone:c.tones[3]},look=art.appearance(input);
  for(const k of ['body','face','build','hair'])assert.equal(look[k],input[k]);
  assert.equal(art.toneHex(look.tone),input.tone);
  assert.deepEqual(Object.keys(look).sort(),['body','build','face','hair','tint','tone','weaponTint']);
 }
 const invalid=art.appearance({body:'?',face:'?',build:'?',hair:'?',tone:'invalid'});
 for(const k of ['body','face','build','hair'])assert.equal(invalid[k],c.defaults[k]);
 assert.equal(art.toneHex(invalid.tone),c.defaults.tone);
});
test('shared character geometry, pose and fallback stay finite and cosmetic',()=>{
 const context={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(parts,context);vm.runInNewContext(renderer,context);
 const render=context.window.ProjectGame3D,base={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger'},c=art.character;
 for(const body of c.body)for(const face of c.face)for(const build of c.build)for(const hair of c.hair){
  const a={...base,appearance:{body,face,build,hair,tone:c.tones[2]}},before=JSON.stringify(a),data=render.characterTriangles(a,0,false);
  assert.equal(JSON.stringify(a),before);
  assert.ok(data.length>9000&&data.length%27===0);
  assert.ok(data.every(Number.isFinite));
  for(let i=0;i<data.length;i+=9){assert.ok(Math.abs(data[i])<a.radius*2);assert.ok(data[i+1]<a.radius*5.5);assert.ok(Math.abs(data[i+2])<a.radius*2);}
 }
 const signatures=['Corti','Lunghi','Rasati'].map(hair=>JSON.stringify(render.characterTriangles({...base,appearance:{hair}},0,false)));
 assert.equal(new Set(signatures).size,3);
 for(const weapon of Object.keys(art.weapons)){
  const states=[{}, {vx:100,step:.6,moveAngle:0},{dashing:true},{attacking:true,attackProgress:.6},{attacking:true,attackProgress:1},{recovering:true,recoveryProgress:.5},{flash:.15}];
  const poses=states.map(state=>render.characterTriangles({...base,weapon,...state},0));
  assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,states.length);
  for(const p of poses)assert.ok(p.every(Number.isFinite)&&p.length%27===0);
  assert.ok(poses[0].length>render.characterTriangles({...base,weapon},0,false).length);
 }
 const calls=[];const ctx=new Proxy({}, {get:(_o,k)=>k==='fill'?()=>calls.push(k):()=>{},set:()=>true});
 assert.equal(render.fallbackActors(ctx,{stage:{x:0,y:0,w:200,h:180},scale:1,centerY:100,cam:{x:0,y:0},dpr:1},[base]),true);
 assert.ok(calls.length>100);
 assert.match(hub,/appearance:currentAppearance\(\)/);assert.match(hub,/appearance\(\)\{return lab\?null:currentAppearance\(\)/);
 assert.match(hub,/fallbackActors/);assert.match(game,/fallbackActors\(ctx,artView,characterActors\)/);
});

test('portrait view retains shared Canvas geometry and fitted weapon previews',()=>{
 const context={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(parts,context);vm.runInNewContext(renderer,context);
 const render=context.window.ProjectGame3D,ctx=new Proxy({}, {get:()=>()=>{},set:()=>true});
 const v={stage:{x:0,y:0,w:200,h:180},scale:1,centerY:150,cam:{x:0,y:0},dpr:1,portrait:true};
 for(const id of Object.keys(art.weapons))assert.equal(render.item(ctx,v,id,null,true),true);
 assert.equal(render.fallbackActors(ctx,v,[{x:0,y:0,radius:14,angle:Math.PI/2,weapon:'dagger',ally:true}]),true);
 assert.match(renderer,/uniform vec2 uPitch/);assert.match(hub,/drawCards\(\)/);assert.match(hub,/renderer\.item\(ctx,v,model/);
});

test('module catalog covers all variants and legacy saves remain valid',()=>{
 const ctx={};vm.runInNewContext(parts,ctx);const coverage=ctx.ProjectGameCharacterParts.coverage(),o=art.customizationOptions;
 for(const [a,b] of [[coverage.faces,art.character.face],[coverage.hair,art.character.hair],[coverage.eyes,o.eyes],[coverage.brows,o.brows],[coverage.beard,o.beard]])assert.deepEqual(Array.from(a).sort(),Array.from(b).sort());
 for(const skin of Object.values(o.skins)){assert.ok(coverage.cuts.includes(skin.cut));assert.ok(coverage.accessories.includes(skin.accessory));}
 assert.ok(art.character.hair.length>=5);assert.equal(art.creationState({build:'Media'}).build,'Media');
 const reset=art.creationState();assert.equal(reset.beard,'Nessuna');assert.equal(reset.eyeGlow,'Spento');
 for(let i=0;i<50;i++){const state=art.randomCreation(()=>i/50);assert.equal(JSON.stringify(art.creationState(JSON.parse(JSON.stringify(state)))),JSON.stringify(state));assert.ok(!('skin' in state));}
 assert.equal(art.completeAppearance({skin:'invalid',hairColor:'invalid'}).skin,'ranger');
 assert.ok(game.indexOf('art/character-parts.js')<game.indexOf('art/render3d.js'));
});
test('new modules change geometry, not only color; pose and sockets stay independent of cosmetics',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const r=ctx.window.ProjectGame3D,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger'};
 const geometry=arr=>JSON.stringify(arr.filter((_,i)=>i%9<3));
 const o=art.customizationOptions;
 for(const [key,values] of [['hair',art.character.hair],['face',art.character.face],['body',art.character.body],['build',art.character.build],['eyes',o.eyes],['brows',o.brows],['beard',o.beard]]){
  const variants=values.map(value=>geometry(r.characterTriangles({...a,appearance:{[key]:value}},0,false)));
  assert.equal(new Set(variants).size,values.length,key);
 }
 assert.notEqual(geometry(r.characterTriangles({...a,appearance:{skin:'ranger'}},0,false)),geometry(r.characterTriangles({...a,appearance:{skin:'vanguard'}},0,false)));
 for(const weapon of Object.keys(art.weapons))for(const state of [{},{vx:100,step:.6,moveAngle:0},{dashing:true},{attacking:true,attackProgress:.6},{attacking:true,attackProgress:1},{recovering:true,recoveryProgress:.5},{flash:.15}]){
  const base={...a,weapon,...state},w0=r.characterTriangles(base,0).slice(r.characterTriangles(base,0,false).length);
  for(const hair of art.character.hair)for(const skin of Object.keys(o.skins)){
   const v={...base,appearance:{body:'B',build:'Muscolosa',face:'C',hair,skin,beard:'Corta',eyes:'Aperti'}};
   const body=r.characterTriangles(v,0,false),full=r.characterTriangles(v,0);
   assert.ok(full.every(Number.isFinite));assert.equal(geometry(full.slice(body.length)),geometry(w0),'socket must be unchanged');
   assert.ok(body.length/27<1800,'mobile triangle budget');
  }
 }
 assert.match(hub,/pointermove/);assert.match(hub,/appearanceReset/);assert.match(hub,/appearanceRandom/);
});

test('eyes are non-emissive by default, explicit legacy glow remains cosmetic',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger'},render=ctx.window.ProjectGame3D;
 const count=data=>{let n=0;for(let i=0;i<data.length;i+=9)if(Math.hypot(...data.slice(i+6,i+9))<.1)n++;return n;};
 assert.equal(art.completeAppearance({}).eyeGlow,'Spento');assert.equal(art.completeAppearance({eyeGlow:'Lieve'}).eyeGlow,'Lieve');
 assert.equal(count(render.characterTriangles(a,0,false)),0);assert.ok(count(render.characterTriangles({...a,appearance:{eyeGlow:'Lieve'}},0,false))>0);
 for(let i=0;i<50;i++)assert.equal(art.randomCreation(()=>i/50).eyeGlow,'Spento');
});
test('authored body catalog emits six distinct torso geometries without loft builders',()=>{
 const ctx={};vm.runInNewContext(parts,ctx);const modules=ctx.ProjectGameCharacterParts,seen=[];
 const g={part:(name,color,vertices,faces)=>{seen.push({name,vertices});assert.ok(faces.length%3===0);for(const i of faces)assert.ok(Number.isInteger(i)&&i>=0&&i<vertices.length);}};
 for(const body of art.character.body)for(const build of art.character.build)modules.body(g,{body,build},{torso:[1,0,0],pelvis:[0,0,0]});
 assert.equal(seen.length,12);assert.equal(new Set(seen.filter(x=>x.name==='torso').map(x=>JSON.stringify(x.vertices))).size,6);
});

test('authored weapon assets are shared by gameplay and forced Canvas fallback',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(read('art/mesh-pack.js'),ctx);vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const assets=ctx.window.PROJECTGAME_WEAPON_MESHES,r=ctx.window.ProjectGame3D,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true};
 for(const id of Object.keys(art.weapons)){assert.ok(assets[id].length>=6);for(const p of assets[id]){assert.ok(p.vertices.every(Number.isFinite));assert.ok(p.faces.every(i=>Number.isInteger(i)&&i>=0&&i<p.vertices.length/3));const expected=p.name==='blade_inlay'?'weaponGlow':/^wood/.test(p.name)?'wood':/^grip/.test(p.name)?'leather':p.name==='string'?'cloth':'metal';assert.equal(p.materialId,expected);assert.equal(p.material,art.materialSystem.material(expected).code);}const body=r.characterTriangles({...a,weapon:id},0,false),full=r.characterTriangles({...a,weapon:id},0,true);assert.ok(full.length>body.length);assert.ok(full.every(Number.isFinite));}
 const body=r.characterTriangles({...a,weapon:'dagger'},0,false),materials=new Set();for(let i=0;i<body.length;i+=9)materials.add(Math.round(Math.hypot(...body.slice(i+6,i+9))));for(const id of [2,3,4,5,6,7])assert.ok(materials.has(id),'missing material '+id);
 assert.match(renderer,/weaponParts=weaponAsset\(weapon\)/);assert.match(renderer,/parts=weaponAsset\(name\)/);assert.match(renderer,/shadeMaterial\(m<\.1\?0:Math.round\(m\),c,normal\)/);assert.match(renderer,/materials\.shading\(/);assert.match(renderer,/materials\.glsl\(\)/);
});

test('limb catalog is indexed, and inspection and hero poses are cosmetic',()=>{const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);const r=ctx.window.ProjectGame3D,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger'};const before=JSON.stringify(a);assert.notDeepEqual(r.characterTriangles({...a,presentation:'inspect'},0,false),r.characterTriangles({...a,presentation:'hero'},0,false));assert.equal(JSON.stringify(a),before);assert.doesNotMatch(renderer,/function loft\(/);assert.match(renderer,/modules\.limbs\(/);});

test('approved assassin preset uses the new mesh modules and retains all cosmetic options',()=>{const c={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};vm.runInNewContext(parts,c);vm.runInNewContext(renderer,c);const m=c.ProjectGameCharacterParts,r=c.window.ProjectGame3D,o=art.customizationOptions,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger'};assert.equal(m.assassinPreset(art.completeAppearance({})),true);assert.equal(m.assassinPreset(art.completeAppearance({body:'B'})),false);for(const face of art.character.face)for(const hair of art.character.hair)for(const eyes of o.eyes)for(const beard of o.beard){const v={...a,appearance:{face,hair,eyes,beard}};const d=r.characterTriangles(v,0,false);assert.ok(d.length/27<1800&&d.every(Number.isFinite));}assert.notEqual(JSON.stringify(r.characterTriangles({...a,appearance:{hair:'Corti'}},0,false)),JSON.stringify(r.characterTriangles({...a,appearance:{hair:'Raccolti'}},0,false)));});

test('portable glTF is a reproducible export of the exact shared runtime asset',()=>{const exportAssassin=require('../tools/export-assassin.cjs'),actual=exportAssassin(read('art/style.js'),parts,read('art/mesh-pack.js')),saved=JSON.parse(read('art/assets/assassin-hero.gltf'));assert.deepEqual(actual,saved);assert.equal(saved.asset.version,'2.0');assert.ok(saved.meshes.length>50);assert.ok(saved.extras.triangles>1500);const bytes=Buffer.from(saved.buffers[0].uri.split(',')[1],'base64');assert.equal(bytes.length,saved.buffers[0].byteLength);for(const v of saved.bufferViews)assert.ok(v.byteOffset%4===0&&v.byteOffset+v.byteLength<=bytes.length);for(const m of saved.meshes){const p=m.primitives[0],a=saved.accessors[p.attributes.POSITION],n=saved.accessors[p.attributes.NORMAL];assert.equal(a.count,n.count);assert.equal(a.count%3,0);}assert.ok(saved.nodes.some(n=>n.name==='Hand_L'));assert.ok(saved.nodes.some(n=>n.name==='Hand_R'));});

test('contextual mesh detail is explicit, bounded and never changes sockets or simulation',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(read('art/mesh-pack.js'),ctx);vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const r=ctx.window.ProjectGame3D,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger',appearance:{body:'A',build:'Media',skin:'ranger'}},before=JSON.stringify(a),geo=x=>JSON.stringify(x.filter((_,i)=>i%9<3));
 const counts={};for(const level of ['compact','gameplay','master']){const d=r.characterTriangles(a,0,false,level);counts[level]=d.length/27;assert.ok(counts[level]<=art.detail[level].bodyTriangles);assert.ok(d.every(Number.isFinite));}
 assert.ok(counts.master>counts.gameplay&&counts.gameplay>counts.compact);
 for(const weapon of Object.keys(art.weapons))for(const state of [{},{vx:100,step:.6,moveAngle:0},{dashing:true},{attacking:true,attackProgress:.6},{attacking:true,attackProgress:1},{recovering:true,recoveryProgress:.5},{flash:.15}]){
  const actor={...a,weapon,...state},w0=geo(r.characterTriangles(actor,0,true,'compact').slice(r.characterTriangles(actor,0,false,'compact').length));
  for(const level of ['gameplay','master']){const d=r.characterTriangles(actor,0,false,level),full=r.characterTriangles(actor,0,true,level);assert.ok(d.every(Number.isFinite)&&full.every(Number.isFinite));assert.equal(geo(full.slice(d.length)),w0);assert.ok((full.length-d.length)/27<=art.detail[level].weaponTriangles*art.weapons[weapon].hands.length);}
 }
 assert.equal(JSON.stringify(a),before);
 assert.equal(r.selectDetail({portrait:true,scale:1},a),'master');assert.equal(r.selectDetail({portrait:true,scale:1},a,'canvas'),'compact');
 assert.equal(r.selectDetail({scale:2},a),'gameplay');assert.equal(r.selectDetail({scale:.1},a),'compact');
 const c=r.createDetailController();for(let i=0;i<23;i++)assert.equal(c.update(24),'gameplay');assert.equal(c.update(24),'compact');for(let i=0;i<119;i++)assert.equal(c.update(12),'compact');assert.equal(c.update(12),'gameplay');
 assert.equal(c.update(1000),'gameplay');
 assert.match(game,/frameMs:dt\*1000/);
});
test('all supported body/build/skin options preserve the compact gate and high tier ceilings',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};vm.runInNewContext(read('art/protagonist.js'),ctx);vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const r=ctx.window.ProjectGame3D;
 for(const body of art.character.body)for(const build of art.character.build)for(const skin of Object.keys(art.customizationOptions.skins))for(const level of ['compact','gameplay','master']){
  const a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger',appearance:{body,build,skin,face:'C',hair:'Treccia',beard:'Corta',eyes:'Aperti'}};
  const d=r.characterTriangles(a,0,false,level);assert.ok(d.length/27<=art.detail[level].bodyTriangles);assert.ok(d.every(Number.isFinite));for(let i=0;i<d.length;i+=9){assert.ok(Math.abs(d[i])<a.radius*2);assert.ok(d[i+1]<a.radius*5.5);assert.ok(Math.abs(d[i+2])<a.radius*2);}
 }
});

test('master glTF export reproduces the authored portrait geometry without changing the compact artifact',()=>{const fn=require('../tools/export-assassin.cjs'),saved=JSON.parse(read('art/assets/assassin-hero-master.gltf')),compact=JSON.parse(read('art/assets/assassin-hero.gltf'));assert.deepEqual(fn(read('art/style.js'),parts,read('art/mesh-pack.js'),'master'),saved);assert.ok(saved.extras.triangles>compact.extras.triangles);assert.ok(saved.extras.triangles<art.detail.master.bodyTriangles+2*art.detail.master.weaponTriangles);});

test('central materials have stable IDs, bounded physical-inspired properties and strict registration',()=>{
 const m=art.materialSystem;
 for(const id of ['skin','cloth','leather','hair','metal','wood','stone','emissive','weaponGlow'])assert.equal(m.material(id).id,id);
 const codes=new Set();for(const d of Object.values(m.materials)){assert.ok(!codes.has(d.code));codes.add(d.code);assert.equal(m.material(d.code),d);assert.ok(Object.isFrozen(d));for(const key of ['roughness','metalness','specular','emissiveIntensity','highlight','anisotropy'])assert.ok(d[key]>=0&&d[key]<=1);assert.ok(['flat','smooth'].includes(d.normalShading));}
 assert.throws(()=>m.material('unknown'),/Unregistered material/);
 assert.throws(()=>m.characterMaterial('new_part',null),/Explicit material required/);
 for(const [asset,parts] of Object.entries(meshes))for(const [name] of parts)assert.ok(m.packedMaterial(asset,name).id);
 assert.throws(()=>m.packedMaterial('tree','new_part'),/Missing/);
 assert.ok(m.material('metal').specular>m.material('leather').specular);assert.ok(m.material('leather').specular>m.material('cloth').specular);
 assert.ok(m.material('metal').metalness>.5);assert.equal(m.material('cloth').metalness,0);assert.ok(m.material('stone').roughness>m.material('metal').roughness);
 const view=[0,.32,.9474],color=[.53,.39,.33],normal=[-.3,.65,.7],light=m.lighting();
 const signatures=['skin','cloth','leather','hair','metal','wood','stone'].map(id=>JSON.stringify(m.shade(id,color,normal,view,light)));assert.equal(new Set(signatures).size,7);
 const red=[.8,.1,.1];assert.notDeepEqual(m.weaponTint('metal',color,red),color);assert.equal(m.weaponTint('wood',color,red),color);
 const c=m.materialInstance('metal','#af332e');assert.equal(c.materialId,'metal');assert.equal(m.material(c.materialId).metalness,m.material('metal').metalness);
 for(const id of Object.keys(m.materials))for(const light of Object.values(m.lights))for(const normal of [[0,1,0],[0,-1,0],[1,0,0],[0,0,1]])assert.ok(m.shade(id,color,normal,view,light).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 const em=m.shade('emissive',color,normal,view,m.lighting('warm'));assert.deepEqual(em,m.shade('emissive',color,normal,view,m.lighting('cool')));assert.ok(m.material('weaponGlow').emissiveIntensity<=.2);
});
test('all generated actor surfaces resolve registered materials across cosmetics and LODs',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};vm.runInNewContext(read('art/mesh-pack.js'),ctx);vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const r=ctx.window.ProjectGame3D,m=art.materialSystem,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'bow'};
 for(const skin of Object.keys(art.customizationOptions.skins))for(const body of art.character.body)for(const hair of art.character.hair)for(const level of ['compact','master']){const d=r.characterTriangles({...a,appearance:{skin,body,hair}},0,true,level);for(let i=0;i<d.length;i+=9){const code=Math.round(Math.hypot(...d.slice(i+6,i+9)));assert.ok(m.material(code));}}
 const normal=r.characterTriangles(a,0,true),tinted=r.characterTriangles({...a,appearance:{weaponTint:'#ff2233'}},0,true);
 for(let i=0;i<normal.length;i+=9){assert.deepEqual(normal.slice(i,i+3),tinted.slice(i,i+3));assert.deepEqual(normal.slice(i+6,i+9),tinted.slice(i+6,i+9));}
 assert.notDeepEqual(normal,tinted);
 assert.match(game,/surfaceColor\('stone'/);assert.match(game,/surfaceColor\('skin'/);assert.match(renderer,/materials\.packedMaterial/);
});

test('non-gameplay material presentation has its own registered studio response without changing tactical lighting',()=>{const m=art.materialSystem;assert.equal(m.lightingFor({portrait:true}),m.lights.presentation);assert.equal(m.lightingFor({portrait:false}),m.lights.standard);assert.equal(m.lightingFor({portrait:true,lighting:'warm'}),m.lights.warm);assert.notDeepEqual(m.shade('metal',[.6,.6,.6],[0,.8,.6],[0,.32,.9474],m.lights.presentation),m.shade('metal',[.6,.6,.6],[0,.8,.6],[0,.32,.9474],m.lights.standard));assert.match(renderer,/materials\.lightingFor\(v\)/);});

test('studio reflections selectively enrich metal without turning cloth or leather into metal',()=>{const m=art.materialSystem,light=m.lights.presentation,plain={...light,reflection:0},c=[.6,.15,.14],n=[-.24,.38,1],v=[0,.32,.9474];const metal=m.shade('metal',c,n,v,light),matte=m.shade('metal',c,n,v,plain);assert.ok(metal.some((x,i)=>x>matte[i]+.03));for(const id of ['skin','cloth','leather','hair','wood','stone'])assert.deepEqual(m.shade(id,c,n,v,light),m.shade(id,c,n,v,plain));assert.match(m.glsl(),/uReflection\*metalness/);});

test('neutral master is an unarmed, independently exportable review model with shared detail and material pipeline',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const r=ctx.window.ProjectGame3D,a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger',presentation:'inspect',hideWeapon:true,appearance:{skin:'neutral',hair:'Corti',eyeGlow:'Spento'}};
 const levels=['compact','gameplay','master'].map(level=>r.characterTriangles(a,0,false,level));for(let i=0;i<levels.length;i++){assert.ok(levels[i].every(Number.isFinite));assert.ok(levels[i].length/27<=art.detail[['compact','gameplay','master'][i]].bodyTriangles);}
 assert.ok(levels[2].length>levels[1].length&&levels[1].length>levels[0].length);assert.ok(r.characterTriangles(a,0,true,'master').length>levels[2].length);
 const gltf=JSON.parse(read('art/assets/neutral-master.gltf')),fn=require('../tools/export-assassin.cjs');assert.deepEqual(fn(read('art/style.js'),parts,read('art/mesh-pack.js'),'master','neutral'),gltf);assert.ok(!gltf.meshes.some(m=>m.name.startsWith('dagger_')));assert.ok(!gltf.materials.some(m=>m.name==='emissive'||m.name==='weaponGlow'));assert.ok(gltf.meshes.some(m=>m.name==='head'));assert.ok(gltf.meshes.some(m=>m.name==='hand_L'));
 // The playable default is the protagonist asset; the neutral review body stays owned and reachable.
 assert.match(hub,/avatar:'protagonist'/);assert.match(hub,/owned:\[\.\.\.base,'neutral','protagonist'\]/);assert.match(renderer,/v\.portrait&&a\.hideWeapon/);
});

test('V01 review uses the original GLB mesh, finite geometry, compact fallback and a static unarmed pose',()=>{
 const asset=read('art/base-character-v01.js'),glb=fs.readFileSync(path.join(__dirname,'../art/assets/base-character-v01.glb'));
 assert.equal(require('node:crypto').createHash('sha256').update(glb).digest('hex'),'32036e7b84fa0f11eb89cf692affa8c024a08c1dc726394c12f7d0a24980bf79');
 assert.equal(require('node:crypto').createHash('sha256').update(asset).digest('hex'),'1abe186b26e01b118bb13be96380c8219e946908b4de5f80f81ce5a7256b2d86');
 const c={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(parts,c);vm.runInNewContext(asset,c);vm.runInNewContext(renderer,c);
 const models=c.ProjectGameBaseCharacterV01,r=c.window.ProjectGame3D;
 for(const [tier,expected] of [['master',3360],['gameplay',3360],['compact',1458]]){let count=0;for(const p of models[tier]){assert.ok(['skin','hair','eye'].includes(p.materialId));assert.ok(p.vertices.every(Number.isFinite));assert.ok(p.color.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.equal(p.vertices.length%3,0);assert.equal(p.faces.length%3,0);assert.ok(p.faces.every(v=>Number.isInteger(v)&&v>=0&&v<p.vertices.length/3));count+=p.faces.length/3;}assert.equal(count,expected);}
 const a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger',appearance:{skin:'neutral'},presentation:'inspect',hideWeapon:true,baseCharacterReview:true};
 const d=r.characterTriangles(a,0,true,'master');assert.ok(d.length/27>3000&&d.length/27<=3360&&d.every(Number.isFinite));assert.deepEqual(d,r.characterTriangles({...a,attacking:true,attackProgress:1},2,false,'master'));
 assert.ok(r.characterTriangles(a,0,false,'compact').length/27<1800);
 const combat={...a,presentation:'hero',hideWeapon:false};assert.deepEqual(r.characterTriangles(combat,0),r.characterTriangles({...combat,baseCharacterReview:false},0));
 assert.ok(game.indexOf('art/base-character-v01.js')<game.indexOf('art/render3d.js'));
});

test('protagonist asset is authored, bounded and shares the rig, sockets and materials',()=>{
 const ctx={window:{ProjectGameArt:art},document:{createElement:()=>({addEventListener(){}})},console:{warn(){}}};
 vm.runInNewContext(read('art/mesh-pack.js'),ctx);vm.runInNewContext(read('art/protagonist.js'),ctx);vm.runInNewContext(parts,ctx);vm.runInNewContext(renderer,ctx);
 const asset=ctx.ProjectGameProtagonist,m=ctx.ProjectGameCharacterParts,r=ctx.window.ProjectGame3D;
 assert.ok(asset,'protagonist asset must be loaded before the character modules');
 assert.ok(asset.triangles('master')>asset.triangles('gameplay')&&asset.triangles('gameplay')>asset.triangles('compact'),'authored LODs must actually differ');
 const look=art.completeAppearance({skin:'protagonist'});
 assert.equal(m.protagonistPreset(look),true);
 assert.equal(m.protagonistPreset(art.completeAppearance({skin:'protagonist',body:'B'})),false);
 assert.equal(m.protagonistPreset(art.completeAppearance({skin:'ranger'})),false);
 const names=new Set(asset.kits.master.map(p=>p.name));
 for(const n of ['torso','pelvis','neck','coat_L','coat_R','collar','belt','buckle','sash','pauldron_L','pauldron_R','bracer_L','bracer_R','greave_L','greave_R','hand_L','hand_R','boot_L','boot_R','arm_upper_L','arm_upper_R','arm_lower_L','arm_lower_R','leg_upper_L','leg_upper_R','leg_lower_L','leg_lower_R'])assert.ok(names.has(n),'missing rig part '+n);
 for(const level of ['compact','gameplay','master'])for(const p of asset.kits[level]){
  assert.ok(p.verts.length>=3&&p.verts.every(v=>v.length===3&&v.every(Number.isFinite)),level+' '+p.name+' finite vertices');
  assert.ok(p.faces.length%3===0&&p.faces.every(i=>Number.isInteger(i)&&i>=0&&i<p.verts.length),level+' '+p.name+' valid indices');
  const family={skin:'skin',cloth:'cloth',dark:'cloth',accent:'cloth',leather:'leather',metal:'metal',trim:'metal'}[p.material];
  assert.ok(family&&art.materialSystem.material(family),level+' '+p.name+' registered material');
 }
 const a={x:0,y:0,radius:11,angle:Math.PI/2,ally:true,weapon:'dagger',appearance:{skin:'protagonist'}},counts={};
 for(const level of ['compact','gameplay','master']){const d=r.characterTriangles(a,0,false,level);counts[level]=d.length/27;assert.ok(d.every(Number.isFinite));assert.ok(counts[level]<=art.detail[level].bodyTriangles,level+' over budget');}
 assert.ok(counts.compact<1800,'protagonist compact gate');
 assert.ok(counts.master>counts.gameplay&&counts.gameplay>counts.compact,'composed LODs must actually differ');
 assert.ok(counts.master>5000,'master portrait asset must keep its authored outfit detail');
 assert.ok(counts.gameplay>2500,'gameplay LOD must keep the layered silhouette');
 const geo=x=>JSON.stringify(x.filter((_,i)=>i%9<3));
 const bodyCompact=r.characterTriangles(a,0,false,'compact'),w0=geo(r.characterTriangles(a,0,true,'compact').slice(bodyCompact.length));
 for(const hair of art.character.hair)for(const eyes of art.customizationOptions.eyes)for(const beard of art.customizationOptions.beard){
  const v={...a,appearance:{skin:'protagonist',hair,eyes,beard}},full=r.characterTriangles(v,0,true,'compact'),body=r.characterTriangles(v,0,false,'compact');
  assert.equal(geo(full.slice(body.length)),w0,'weapon socket moved with cosmetics');
  assert.ok(full.every(Number.isFinite));
 }
 assert.notEqual(JSON.stringify(r.characterTriangles(a,0,false,'master')),JSON.stringify(r.characterTriangles({...a,appearance:{skin:'ranger'}},0,false,'master')),'protagonist must not reuse the reviewer silhouette');
});
