/* Actual browser evidence. No runtime or npm dependencies. Requires Node 22+ and Chrome/Chromium. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const root=path.resolve(process.env.PG_ROOT||path.join(__dirname,'..')),out=path.resolve(process.env.PG_OUT||'artifacts/character-visual');
const chrome=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(x=>fs.existsSync(x));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,desc,ms=20000){const end=Date.now()+ms;while(Date.now()<end){try{const r=await fn();if(r)return r;}catch{}await sleep(100);}throw Error('Timeout: '+desc);}
async function main(){
 assert.ok(chrome,'Chrome or Chromium is required');assert.equal(typeof WebSocket,'function','Node 22+ WebSocket is required');
 fs.mkdirSync(out,{recursive:true});
 const manifest={root,renderer:null,engine:null,captures:[],errors:[]};
 const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost'),name=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(name!==root&&!name.startsWith(root+path.sep))throw Error('path');const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json'}[path.extname(name)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type});res.end(fs.readFileSync(name));}catch{res.writeHead(404);res.end('Not found');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pg-chrome-'));
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let ws,id=0;const pending=new Map();
 try{
  const port=await until(()=>{const f=path.join(profile,'DevToolsActivePort');return fs.existsSync(f)&&Number(fs.readFileSync(f,'utf8').split('\n')[0]);},'Chrome CDP port');
  const target=await until(async()=>{const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return tabs.find(t=>t.type==='page');},'page target');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [ok,fail]=pending.get(m.id);pending.delete(m.id);m.error?fail(Error(JSON.stringify(m.error))):ok(m.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,[resolve,reject]);ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await send('Page.enable');await send('Runtime.enable');
  manifest.engine=(await send('Browser.getVersion')).product;
  const viewport=async(width,height,mobile=false)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:height});await sleep(150);};
  const navigate=async(suffix='')=>{await send('Page.navigate',{url:url+suffix});await until(()=>evaluate("location.href==="+JSON.stringify(url+suffix)+"&&document.readyState==='complete'&&!!window.ProjectHub&&!!window.ProjectGame3D&&ProjectGame3D.state!=='loading'"),'game loaded');await sleep(200);return evaluate('({state:ProjectGame3D.state,error:ProjectGame3D.error})');};
  const snap=async(name)=>{await sleep(120);const r=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});const bytes=Buffer.from(r.data,'base64');assert.ok(bytes.length>1000&&bytes.subarray(1,4).toString()==='PNG','invalid screenshot '+name);fs.writeFileSync(path.join(out,name+'.png'),bytes);manifest.captures.push({name:name+'.png',bytes:bytes.length});console.log('captured',name,bytes.length);};
  const click=async(action)=>{await evaluate("(()=>{const e=document.querySelector('[data-hub="+JSON.stringify(action)+"]');if(!e||e.disabled)throw Error('Missing enabled action "+action+"');e.click();return true;})()");await sleep(180);};
  const storage=async(state)=>{await evaluate('localStorage.setItem("projectgame.hub.v1",'+JSON.stringify(JSON.stringify(state))+');true');};
  await viewport(1200,800);manifest.renderer=await navigate();
  const paint=async(name,appearance,angle=Math.PI/2,pose={},weapon='dagger',close=false,force2d=false,team=true)=>{
   const result=await evaluate('('+function(args){
    let c=document.getElementById('visualEvidence');if(!c){c=document.createElement('canvas');c.id='visualEvidence';Object.assign(c.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'99999',background:'#241c2d'});document.body.appendChild(c);}
    const w=innerWidth,h=innerHeight;c.width=w;c.height=h;const ctx=c.getContext('2d');const grd=ctx.createRadialGradient(w*.5,h*.45,10,w*.5,h*.5,h*.72);grd.addColorStop(0,'#383044');grd.addColorStop(1,'#21192b');ctx.fillStyle=grd;ctx.fillRect(0,0,w,h);
    const scale=args.close?Math.min(w/24,h/18):Math.min(w/96,h/90),centerY=args.close?h*.5+1.72*37.8*Math.sqrt(1-.32*.32)*scale:h*.91;
    const a={x:0,y:0,radius:14,angle:args.angle,weapon:args.weapon,ally:args.team,appearance:args.appearance,...args.pose};
    if(!args.close){ctx.fillStyle='#0f121688';ctx.beginPath();ctx.ellipse(w*.5,centerY,scale*18,scale*6,0,0,Math.PI*2);ctx.fill();}
    const v={stage:{x:0,y:0,w,h},cam:{x:0,y:0},scale,centerY,dpr:1,portrait:true,time:0};
    const r=window.ProjectGame3D,mode=args.force2d?'canvas':'webgl';const ok=args.force2d?r.fallbackActors(ctx,v,[a]):r.actors(ctx,v,[a]);if(!ok)throw Error('Render failed '+mode+': '+r.error);
    return {mode,triangles:r.characterTriangles(a,0).length/27,state:r.state};
   }.toString()+')('+JSON.stringify({appearance,angle,pose,weapon,close,force2d,team})+')');
   console.log(name,JSON.stringify(result));await snap(name);
  };
  const male={body:'A',build:'Media',face:'A',hair:'Corti',skin:'ranger',tone:'#c18c66',eyeGlow:'Spento'};
  const female={body:'B',build:'Snella',face:'B',hair:'Treccia',skin:'vanguard',tone:'#dca77c',eyeGlow:'Spento'};
  const force=manifest.renderer.state!=='ready';
  if(force)manifest.errors.push('WebGL unavailable: '+manifest.renderer.error);
  await paint('01-male-front',male,Math.PI/2,{},'dagger',false,force);
  await paint('02-male-three-quarter',male,Math.PI/4,{},'dagger',false,force);
  await paint('03-male-profile',male,0,{},'dagger',false,force);
  await paint('04-male-back',male,-Math.PI/2,{},'dagger',false,force);
  await paint('05-male-face',male,Math.PI/2,{},'dagger',true,force);
  await paint('06-female-full',female,Math.PI/2,{},'dagger',false,force);
  await paint('07-female-face',female,Math.PI/4,{},'dagger',true,force);
  await paint('08-muscular-long-hair-sword',{...male,build:'Muscolosa',face:'C',hair:'Lunghi',skin:'shade'},Math.PI/4,{},'sword',false,force);
  await paint('09-athletic-bow',{...female,build:'Media',hair:'Raccolti',skin:'aurora'},Math.PI/4,{},'bow',false,force);
  for(const [name,pose] of Object.entries({idle:{},move:{vx:100,step:.6,moveAngle:0},sprint:{dashing:true},windup:{attacking:true,attackProgress:.6},strike:{attacking:true,attackProgress:1},recovery:{recovering:true,recoveryProgress:.5},hit:{flash:.15}})){
   await paint('10-'+name,male,Math.PI/4,pose,'dagger',false,force);
  }
  await paint('11-glow-opt-in',{...male,eyeGlow:'Lieve'},Math.PI/2,{},'dagger',true,force);
  await paint('12-forced-canvas',female,Math.PI/4,{attacking:true,attackProgress:.6},'bow',false,true);
  await evaluate("document.getElementById('visualEvidence').remove();true");
  await storage({created:false,name:'Visual QA',...male,avatar:'ranger'});await navigate();
  await snap('13-creator-desktop');
  await click('editor:head');await snap('14-creator-face');
  await storage({created:true,name:'Visual QA',xp:2400,classes:['dagger','sword','bow'],...female,avatar:'vanguard',weapon:'bow',owned:['ranger','vanguard','dagger-base','sword-base','bow-base']});await navigate();
  await snap('15-hub-desktop');await click('page:weapons');await snap('16-armory');
  await click('page:home');await click('mode:duel');await click('start:duel');await until(()=>evaluate('ProjectHub.active===true'),'competitive active');await snap('17-gameplay-both-teams');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD',windowsVirtualKeyCode:68});await sleep(350);await snap('18-gameplay-move');await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD',windowsVirtualKeyCode:68});
  await viewport(852,393,true);await navigate();await snap('19-mobile-landscape-hub');await click('mode:duel');await click('start:duel');await until(()=>evaluate('ProjectHub.active===true'),'mobile competitive active');await snap('20-mobile-landscape-gameplay');
  await navigate('?render=2d');await snap('21-fallback-hub');await click('mode:duel');await click('start:duel');await until(()=>evaluate('ProjectHub.active===true'),'fallback competitive active');await snap('22-fallback-gameplay');
 }catch(e){manifest.errors.push(String(e.stack||e));console.error(e);process.exitCode=1;}
 finally{fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));if(ws)ws.close();browser.kill();server.close();if(manifest.errors.length)process.exitCode=1;}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
