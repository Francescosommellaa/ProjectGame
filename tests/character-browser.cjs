/* Real Chromium integration / visual evidence. No external JS dependencies. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {spawn}=require('node:child_process');
const os=require('node:os');
const {createHash}=require('node:crypto');
const root=path.resolve(process.env.PG_ROOT||path.join(__dirname,'..')),out=path.resolve(process.env.PG_OUT||path.join(root,'character-evidence'));
fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
});
let chrome,ws,profile;
async function waitFor(fn,label){for(let n=0;n<100;n++){try{const result=await fn();if(result)return result;}catch{}await sleep(100);}throw Error('Timeout: '+label);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 profile=fs.mkdtempSync(path.join(os.tmpdir(),'pg-character-'));
 const port=9228;
 chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+profile,'--window-size=852,393','about:blank'],{stdio:'ignore'});
 const target=await waitFor(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');return (await r.json()).find(t=>t.type==='page');},'Chromium CDP');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let seq=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown'){errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);}});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const click=action=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify('[data-hub="'+action+'"]')+');if(!e||e.disabled)throw Error("Missing action: "+"requested selector");e.click();return true;})()');
 const select=(key,value)=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify('[data-field="'+key+'"]')+');if(!e)throw Error("Missing field");e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));return e.value;})()');
 const hash=()=>evaluate('document.querySelector("#hubPreview").toDataURL()');
 const screenshot=async(name)=>{await sleep(160);const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:78,fromSurface:true});fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(r.data,'base64'));console.log('SCREENSHOT '+(process.env.PG_LABEL||'candidate')+'/'+name+' '+r.data);};
 const ready=async()=>{await waitFor(()=>evaluate('!!window.ProjectHub&&!!document.querySelector("#hubPreview")&&window.ProjectGame3D.state!=="loading"'),'hub ready');};
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 await cdp('Page.enable');await cdp('Runtime.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:852,height:393,deviceScaleFactor:1,mobile:true,screenOrientation:{type:'landscapePrimary',angle:90}});
 await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await cdp('Page.navigate',{url});await ready();
 assert.equal(await evaluate('window.ProjectGame3D.state'),'ready','WebGL must initialize in Chromium: '+await evaluate('window.ProjectGame3D.error'));
 await waitFor(()=>evaluate('document.querySelector("#hubPreview").width>50'),'preview dimensions');
 await screenshot('01-body-webgl');
 await click('editor:head');await select('face','C');await select('eyes','Aperti');await select('eyeColor','Ambra');await select('eyeGlow','Spento');
 await screenshot('02-face-webgl');
 const before=await hash();await click('rotate:right');await sleep(180);assert.notEqual(await hash(),before,'rotation must change rendered pixels');
 await click('rotate:reset');await sleep(180);assert.equal(await hash(),before,'reset rotation must restore pixels');
 const bounds=await evaluate('(()=>{const r=document.querySelector("#hubPreview").getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*.35,w:r.width}})()');
 await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bounds.x,y:bounds.y}]});
 await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bounds.x+Math.min(70,bounds.w*.2),y:bounds.y}]});
 await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await sleep(180);assert.notEqual(await hash(),before,'touch drag must change rendered pixels');
 await click('rotate:reset');await click('editor:hair');await select('hair','Treccia');await select('hairColor','Argento');await click('rotate:right');await click('rotate:right');await screenshot('03-hair-webgl');
 await click('editor:details');await select('brows','Arcuate');await select('beard','Pizzetto');await screenshot('04-details-webgl');
 await click('editor:body');await select('body','B');await select('build','Muscolosa');await select('tone','#80513d');
 await click('editor:skin');await click('starter:vanguard');await screenshot('05-skin-webgl');
 const stored=await evaluate('ProjectHub.state()');assert.equal(stored.hair,'Treccia');assert.equal(stored.beard,'Pizzetto');assert.equal(stored.avatar,'vanguard');
 await click('appearanceRandom');const random=await evaluate('ProjectHub.state()');assert.equal(random.avatar,stored.avatar);assert.equal(random.xp,stored.xp);
 await click('appearanceReset');const reset=await evaluate('ProjectHub.state()');assert.equal(reset.hair,'Corti');assert.equal(reset.beard,'Nessuna');assert.equal(reset.avatar,stored.avatar);
 await click('editor:hair');await select('hair','Raccolti');await select('hairColor','Ramato');
 await cdp('Page.navigate',{url:url+'?render=2d'});await ready();await click('editor:hair');
 assert.equal(await evaluate('ProjectHub.state().hair'),'Raccolti');await screenshot('06-hair-forced-canvas');
 await click('create');await screenshot('23-hub-hero-forced-canvas');await click('page:weapons');await screenshot('07-armory-forced-canvas');
 await click('page:home');await click('page:worlds');await click('world:0:farm');await screenshot('08-farm-forced-canvas');
 await cdp('Page.navigate',{url:url+'?lab=1'});await waitFor(()=>evaluate('window.ProjectGame3D?.state==="ready"&&typeof window.combatLab?.state==="function"'),'lab ready');await evaluate('document.querySelector("[data-mode=duel]").click()');assert.equal(await evaluate('combatLab.state().mode'),'duel');assert.ok(await evaluate('combatLab.state().enemies>0'));await screenshot('09-duel-webgl');
 await evaluate('document.querySelector("[data-mode=farm]").click()');assert.equal(await evaluate('combatLab.state().mode'),'farm');assert.ok(await evaluate('combatLab.state().enemies>=4'));await screenshot('34-creatures-webgl');
 await evaluate('document.querySelector("[data-mode=boss]").click()');assert.equal(await evaluate('combatLab.state().mode'),'boss');assert.equal(await evaluate('combatLab.state().enemies'),1);await screenshot('35-stone-boss-webgl');
 await evaluate('document.querySelector("[data-mode=duel]").click()');
 // Use the real renderer and packed weapon meshes to render representative
 // frozen phases in a grid, rather than altering the game simulation.
 await evaluate('(()=>{const c=document.createElement("canvas");c.id="phaseEvidence";c.width=852;c.height=393;c.style="position:fixed;inset:0;width:100%;height:100%;z-index:99999;background:#20252e";document.body.appendChild(c);const ctx=c.getContext("2d");const poses=[{}, {vx:100,step:.6,moveAngle:0},{dashing:true},{attacking:true,attackProgress:.6},{attacking:true,attackProgress:1},{recovering:true,recoveryProgress:.5},{flash:.15}];const labels=["Idle","Move","Sprint","Windup","Strike","Recovery","Hit"];const ws=["dagger","sword","bow"];for(let row=0;row<3;row++)for(let i=0;i<7;i++){const x=i*121,y=row*131;const v={stage:{x,y,w:121,h:125},cam:{x:0,y:0},scale:1.55,centerY:y+108,dpr:1,portrait:true,time:0};const actor={x:0,y:0,radius:14,angle:Math.PI/2+.24,ally:row!==1,weapon:ws[row],appearance:{hair:row===0?"Treccia":row===1?"Raccolti":"Lunghi",skin:row===0?"ranger":row===1?"shade":"vanguard",body:row===1?"B":"A",beard:row===2?"Corta":"Nessuna"},...poses[i]};if(!ProjectGame3D.actors(ctx,v,[actor]))throw Error("Phase rendering failed");ctx.fillStyle="#d7dfdc";ctx.font="10px system-ui";ctx.fillText(ws[row]+" · "+labels[i],x+4,y+12);}return true;})()');
 await screenshot('10-weapon-phase-grid-webgl');

 // Full-sized character plates use the same runtime model, material and rig path.
 // No concept art or separately drawn assets count as evidence.
 await cdp('Emulation.setTouchEmulationEnabled',{enabled:false});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1200,height:800,deviceScaleFactor:1,mobile:false});
 const paint=async(name,appearance,angle=Math.PI/2,pose={},weapon='dagger',close=false,force2d=false,ally=true)=>{
  const args={appearance,angle,pose,weapon,close,force2d,ally};
  const data=await evaluate('('+function(args){
   let c=document.getElementById('phaseEvidence');if(!c){c=document.createElement('canvas');c.id='phaseEvidence';document.body.appendChild(c);}
   const w=innerWidth,h=innerHeight;c.width=w;c.height=h;c.style='position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;background:#241c2d';
   const ctx=c.getContext('2d'),grd=ctx.createRadialGradient(w*.5,h*.45,10,w*.5,h*.5,h*.72);grd.addColorStop(0,'#383044');grd.addColorStop(1,'#21192b');ctx.fillStyle=grd;ctx.fillRect(0,0,w,h);
   const scale=args.close?Math.min(w/24,h/18):Math.min(w/96,h/90),centerY=args.close?h*.5+1.72*37.8*Math.sqrt(1-.32*.32)*scale:h*.91;
   const a={x:0,y:0,radius:14,angle:args.angle,weapon:args.weapon,ally:args.ally,appearance:args.appearance,...args.pose};
   if(!args.close){ctx.fillStyle='#0f121688';ctx.beginPath();ctx.ellipse(w*.5,centerY,scale*18,scale*6,0,0,Math.PI*2);ctx.fill();}
   const v={stage:{x:0,y:0,w,h},cam:{x:0,y:0},scale,centerY,dpr:1,portrait:true,time:0},r=ProjectGame3D;
   const ok=args.force2d?r.fallbackActors(ctx,v,[a]):r.actors(ctx,v,[a]);if(!ok)throw Error('Character plate render failed: '+r.error);
   return {triangles:r.detailStats?.().totalTriangles??r.characterTriangles(a,0).length/27,detail:r.detailStats?.(),state:r.state,backend:args.force2d?'canvas':'webgl'};
  }.toString()+')('+JSON.stringify(args)+')');
  console.log('PLATE '+name+' '+JSON.stringify(data));await screenshot(name);
 };
 const male={body:'A',build:'Media',face:'A',hair:'Corti',skin:'ranger',tone:'#c18c66',eyeGlow:'Spento'};
 const female={body:'B',build:'Snella',face:'B',hair:'Treccia',skin:'vanguard',tone:'#dca77c',eyeGlow:'Spento'};
 await paint('11-male-front',male);
 await paint('12-male-three-quarter',male,Math.PI/4);
 await paint('13-male-profile',male,0);
 await paint('14-male-back',male,-Math.PI/2);
 await paint('15-male-face',male,Math.PI/2,{},'dagger',true);
 await paint('16-female-full',female);
 await paint('17-female-face',female,Math.PI/4,{},'dagger',true);
 await paint('18-muscular-long-hair-sword',{...male,build:'Muscolosa',face:'C',hair:'Lunghi',skin:'shade'},Math.PI/4,{},'sword');
 await paint('19-athletic-bow',{...female,build:'Media',hair:'Raccolti',skin:'aurora'},Math.PI/4,{},'bow');
 await paint('20-combat-strike',male,Math.PI/4,{attacking:true,attackProgress:1});
 await paint('21-forced-canvas',female,Math.PI/4,{attacking:true,attackProgress:.6},'bow',false,true,false);
 await paint('22-glow-opt-in',{...male,eyeGlow:'Lieve'},Math.PI/2,{},'dagger',true);
 await paint('24-hero-presentation',{...male,hair:'Raccolti'},Math.PI/4,{presentation:'hero'});
 await paint('25-assassin-reference-front',{...male,hair:'Raccolti'},Math.PI/2,{presentation:'inspect'});
 await paint('26-assassin-reference-back',{...male,hair:'Raccolti'},-Math.PI/2,{presentation:'inspect'});
 await paint('27-assassin-reference-face',{...male,hair:'Raccolti',eyeGlow:'Lieve'},Math.PI/2,{presentation:'inspect'},'dagger',true);
 await paint('28-assassin-reference-canvas',{...male,hair:'Raccolti'},Math.PI/4,{presentation:'hero'},'dagger',false,true);
 const neutral={...male,skin:'neutral',hair:'Corti',eyeColor:'Ambra',eyeGlow:'Spento',brows:'Dritte'},unarmed={presentation:'inspect',hideWeapon:true};
 if(await evaluate('!!ProjectGameArt.customizationOptions.skins.neutral')){await paint('37-neutral-front',neutral,Math.PI/2,unarmed);await paint('38-neutral-three-quarter',neutral,Math.PI/4,unarmed);await paint('39-neutral-side',neutral,0,unarmed);await paint('40-neutral-back',neutral,-Math.PI/2,unarmed);await paint('41-neutral-face',neutral,Math.PI/2,unarmed,'dagger',true);await paint('42-neutral-fallback',neutral,Math.PI/4,unarmed,'dagger',false,true);}


 // Benchmark the real geometry assembly path and record actual selected runtime levels.
 // The baseline is the identical scenario on the parent commit; no timing pass/fail on shared CI hardware.
 const metrics=await evaluate('('+function(){
  const r=ProjectGame3D,a={x:0,y:0,radius:14,angle:Math.PI/2,ally:true,weapon:'dagger',appearance:{body:'A',build:'Media',hair:'Raccolti',skin:'ranger'}};
  const results={backend:r.state,assembly:[],frames:[]};
  const levels=r.selectDetail?['compact','gameplay','master']:['compact'];
  for(const level of levels){const times=[];let triangles=0;for(let i=0;i<8;i++)r.characterTriangles(a,0,true,level);
   for(let i=0;i<36;i++){const start=performance.now();for(let j=0;j<8;j++){const d=r.characterTriangles({...a,angle:i*.1,step:i*.15,vx:80,vy:20},i*.016,true,level);triangles=d.length/27;}times.push(performance.now()-start);}
   times.sort((a,b)=>a-b);results.assembly.push({level,actors:8,trianglesPerActor:triangles,p50Ms:times[18],p95Ms:times[34]});
  }
  if(r.selectDetail){const c=document.createElement('canvas');c.width=852;c.height=393;const ctx=c.getContext('2d'),v={stage:{x:0,y:0,w:852,h:393},cam:{x:0,y:0},scale:2,centerY:196,dpr:1,time:0,frameMs:12};
   // Observe the actual controller state before injecting deterministic frame samples.
   r.actors(ctx,v,[a,{...a,x:70,ally:false}]);results.observedCombat=r.detailStats();
   // CI software rendering may legitimately have downgraded during prior scenes.
   // Explicitly exercise real renderer recovery/degradation with synthetic frame intervals.
   for(let i=0;i<120;i++)r.actors(ctx,v,[]);
   r.actors(ctx,v,[a,{...a,x:70,ally:false}]);results.frames.push({context:'combat-recovered',...r.detailStats()});
   for(let i=0;i<24;i++)r.actors(ctx,{...v,frameMs:25},[]);
   r.actors(ctx,{...v,frameMs:25},[a,{...a,x:70,ally:false}]);results.frames.push({context:'combat-slow',...r.detailStats()});
   r.actors(ctx,{...v,portrait:true},[a]);results.frames.push({context:'portrait',...r.detailStats()});
   r.fallbackActors(ctx,{...v,portrait:true},[a]);results.frames.push({context:'canvas',...r.detailStats()});
  }return results;
 }.toString()+')()');
 if(metrics.frames.length){assert.equal(metrics.frames[0].gameplay,2);assert.equal(metrics.frames[1].compact,2);assert.equal(metrics.frames[2].master,1);assert.equal(metrics.frames[3].compact,1);}
 fs.writeFileSync(path.join(out,'detail-performance.json'),JSON.stringify(metrics,null,2));console.log('DETAIL_PERFORMANCE '+JSON.stringify(metrics));
 
  const materialPerf=await evaluate('('+function(){
   const c=document.createElement('canvas');c.width=852;c.height=393;const ctx=c.getContext('2d'),r=ProjectGame3D;
   const a={x:0,y:0,radius:14,angle:Math.PI/4,ally:true,weapon:'dagger',appearance:{body:'A',build:'Media',skin:'ranger'}};
   const v={stage:{x:0,y:0,w:852,h:393},cam:{x:0,y:0},scale:.85,centerY:196,dpr:1,time:0,frameMs:12};
   const result={};for(const backend of ['webgl','canvas']){const times=[],actors=Array.from({length:8},(_,i)=>({...a,x:(i-3.5)*35}));for(let i=0;i<18;i++){const start=performance.now();const ok=backend==='webgl'?r.actors(ctx,v,actors):r.fallbackActors(ctx,v,actors);if(!ok)throw Error('material frame failed');ctx.getImageData(426,196,1,1);if(i>=3)times.push(performance.now()-start);}times.sort((a,b)=>a-b);result[backend]={actors:8,p50Ms:times[7],p95Ms:times[14],detail:r.detailStats()};}return result;
  }.toString()+')()');
  fs.writeFileSync(path.join(out,'material-performance.json'),JSON.stringify(materialPerf,null,2));console.log('MATERIAL_PERFORMANCE '+JSON.stringify(materialPerf));
 const hasMaterialLab=await evaluate('typeof ProjectGame3D.materialScene==="function"');
 if(hasMaterialLab){
  await cdp('Page.navigate',{url:url.replace('/index.html','/art/material-lab.html')});
  await waitFor(()=>evaluate('window.materialLabReady===true'),'material lab ready');
  await screenshot('29-material-studio-same-color');
  const hashSamples=()=>evaluate('document.getElementById("samples").toDataURL()');
  const studio=await hashSamples();
  const change=async(id,value)=>evaluate('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change"));return window.materialLabReady;})()');
  await change('lighting','warm');assert.notEqual(await hashSamples(),studio,'light direction must change actual rendered pixels');await screenshot('30-material-warm');
  await change('lighting','cool');await screenshot('31-material-cool');
  await evaluate('document.getElementById("same").click()');await screenshot('32-material-native-colors');
  await change('backend','canvas');await screenshot('33-material-canvas');
  await change('backend','webgl');await change('lighting','standard');await screenshot('36-material-tactical-neutral');

 }
 // Capture the actual V01 hub route, not a separately rendered concept image.
 if(fs.existsSync(path.join(root,'art/base-character-v01.js'))){
  for(const [query,label,backend] of [['?base=1','43-base-v01-hub-webgl','webgl'],['?base=1&render=2d','44-base-v01-hub-canvas','canvas']]){
   await cdp('Page.navigate',{url:url+query});await ready();
   await waitFor(()=>evaluate('document.querySelector(".stage-tag")?.textContent.includes("BASE V01")&&ProjectGame3D.detailStats().bodyTriangles>1000'),'V01 hub review rendered');
   const stats=await evaluate('ProjectGame3D.detailStats()');
   if(backend==='webgl'){assert.equal(await evaluate('ProjectGame3D.state'),'ready');assert.ok(stats.bodyTriangles>3000&&stats.bodyTriangles<=3360);}
   else assert.ok(stats.bodyTriangles<1800);
   await screenshot(label);
  }
 }
 if(fs.existsSync(path.join(root,'art/base-character-v02.js'))){
  await cdp('Page.navigate',{url:url+'?base=2'});await ready();
  await click('page:appearance');await click('editor:body');
  await select('body','A');await select('build','Media');await screenshot('45-v02-male');
  const male=await hash();await select('body','B');await sleep(180);assert.notEqual(await hash(),male,'V02 female geometry must render differently');await screenshot('46-v02-female');
  await click('editor:head');await select('face','D');await screenshot('47-v02-face-round');const round=await hash();await select('face','E');await sleep(180);assert.notEqual(await hash(),round,'V02 face contours must differ');await screenshot('48-v02-face-long');
  await cdp('Page.navigate',{url:url+'?base=2&render=2d'});await ready();await click('page:appearance');await click('editor:body');await screenshot('49-v02-fallback');
 }
 assert.deepEqual(errors,[],'uncaught browser errors');
 fs.writeFileSync(path.join(out,'RESULT.txt'),'PASS: Chromium software WebGL, 852x393 emulation, creator selection, touch rotation, reset/random, persistence, forced Canvas, armory, farm, duel, phase grid and full-size front/side/back/face/variant plates. Physical GPU/mobile and exhaustive intersection review not verified.\n');
 console.log('CHARACTER_BROWSER_PASS');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();server.close();if(profile)setTimeout(()=>{try{fs.rmSync(profile,{recursive:true,force:true});}catch{}},500).unref();});
