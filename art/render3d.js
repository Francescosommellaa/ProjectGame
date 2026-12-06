/* ProjectGame 3D presentation adapter. Simulation stays in the original 2D coordinates. */
(function(){
'use strict';
const api={state:'loading',error:null,ground,actors,item,fallbackActors,characterTriangles};window.ProjectGame3D=api;
const canvas=document.createElement('canvas'), tilt=.88, rise=Math.sqrt(1-tilt*tilt);
let gl,program,staticBuffer,dynamicBuffer,loc,mesh={},groundKey='',groundCount=0;
function fail(e){api.state='fallback';api.error=String(e);console.warn('ProjectGame 3D fallback:',e);}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});
async function init(){
 try{
  if(!window.PROJECTGAME_MESH_PACK||!window.DecompressionStream)throw Error('Mesh decoder unavailable');
  const bytes=Uint8Array.from(atob(window.PROJECTGAME_MESH_PACK),c=>c.charCodeAt(0));
  const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).json();
  mesh=Object.fromEntries(Object.entries(decoded).map(([key,parts])=>[key,parts.map(([name,color,vertices,faces])=>({name,color:color.map(v=>v/255),vertices:vertices.map(v=>v/1000),faces}))]));
  for(const name of ['sword','dagger','bow','tree','rock','grass'])if(!mesh[name]?.length)throw Error('Missing '+name);
  gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:true,depth:true});
  if(!gl)throw Error('WebGL unavailable');
  const vs='attribute vec3 aPos;attribute vec3 aColor;attribute vec3 aNormal;uniform vec4 uView;uniform vec2 uCam;uniform vec2 uPitch;varying vec3 vColor;void main(){float x=uView.x*.5+(aPos.x-uCam.x)*uView.z;float y=uView.w+((aPos.z-uCam.y)*uPitch.x-aPos.y*uPitch.y)*uView.z;gl_Position=vec4(x/uView.x*2.-1.,1.-y/uView.y*2.,-(aPos.z*uPitch.y+aPos.y*uPitch.x)/2048.,1.);float m=length(aNormal);if(m<.1){vColor=aColor;}else{vec3 n=normalize(aNormal);if(m<1.5){float d=max(0.,dot(n,normalize(vec3(-.6,.9,-.45))));vColor=aColor*(.70+.30*d)+vec3(.035,.025,.008)*d;}else{vec3 k=normalize(vec3(-.65,.85,.75)),f=normalize(vec3(.7,.35,-.65)),v=vec3(0.,uPitch.x,uPitch.y);float kd=max(0.,dot(n,k)),fd=max(0.,dot(n,f)),ambient=.47,diff=.46,spec=.07,power=18.;if(m<2.5){ambient=.52;diff=.43;spec=.08;power=16.;}else if(m<3.5){ambient=.49;diff=.45;spec=.018;power=8.;}else if(m<4.5){ambient=.43;diff=.49;spec=.17;power=18.;}else if(m<5.5){ambient=.36;diff=.51;spec=.43;power=28.;}else if(m<6.5){ambient=.43;diff=.48;spec=.12;power=22.;}else{ambient=.60;diff=.34;spec=.14;power=20.;}float shine=pow(max(0.,dot(n,normalize(k+v))),power)*spec*kd;float rim=pow(1.-max(0.,dot(n,v)),3.)*fd;vColor=aColor*(ambient+diff*kd+.14*fd)+vec3(1.,.88,.73)*shine+vec3(.18,.44,.60)*rim*.10;}}}';
  const fs='precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.);}';
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  loc={pos:gl.getAttribLocation(program,'aPos'),color:gl.getAttribLocation(program,'aColor'),normal:gl.getAttribLocation(program,'aNormal'),view:gl.getUniformLocation(program,'uView'),cam:gl.getUniformLocation(program,'uCam'),pitch:gl.getUniformLocation(program,'uPitch')};staticBuffer=gl.createBuffer();dynamicBuffer=gl.createBuffer();api.state='ready';
 }catch(e){fail(e);}
}
function tri(out,a,b,c,color,emissive=false,material=1){const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);if(l<1e-8)return;n=emissive?[0,0,0]:n.map(v=>v/l*material);for(const p of [a,b,c])out.push(...p,...color,...n);}
function asset(out,key,x,y,z,s,heading=0,tint=null,local=[0,0,0],pitch=0,deform=null){
 const sn=Math.sin(heading),cs=Math.cos(heading),sp=Math.sin(pitch),cp=Math.cos(pitch);
 for(const p of (typeof key==='string'?mesh[key]:key)){const color=typeof tint==='function'?(tint(p.name,p.color)||p.color):tint&&/^(cuirass|shield_face)$/.test(p.name)?tint:p.color;const v=p.vertices,pts=[];
  for(let i=0;i<v.length;i+=3){const [px,py,pz]=deform?deform([v[i],v[i+1],v[i+2]],p.name):[v[i]+local[0],v[i+1]*cp-v[i+2]*sp+local[1],v[i+1]*sp+v[i+2]*cp+local[2]];pts.push([x+s*(px*cs+pz*sn),y+s*py,z+s*(-px*sn+pz*cs)]);}
  for(let i=0;i<p.faces.length;i+=3)tri(out,pts[p.faces[i]],pts[p.faces[i+1]],pts[p.faces[i+2]],color,p.emissive,p.material||1);
 }
}
function rgb(hex){return [parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255];}
function noise(x,z){const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
function tile(out,x,z,x2,z2,color,c2=color,y=0){const a=[x,y,z],b=[x,y,z2],c=[x2,y,z2],d=[x2,y,z];tri(out,a,b,c,color);tri(out,a,c,d,c2);}
function buildGround(world,farm){const out=[],wx=world.x,wz=world.y,pad=450;
 tile(out,-wx-pad,-wz-pad,wx+pad,wz+pad,rgb('465e3d'),rgb('465e3d'),-1);
 const grass=['81955f','849860','80935e','879961'].map(rgb),earth=['b8a477','baa779','b5a174'].map(rgb);
 for(let x=0;x<wx;x+=40)for(let z=0;z<wz;z+=40){const n=noise(x,z),path=z<44+(farm?14*Math.sin(x*.012):0),pal=path?earth:grass;const c=pal[Math.floor(n*pal.length)],c2=pal[Math.floor(noise(x+11,z+3)*pal.length)];
  for(const sx of [-1,1])for(const sz of [-1,1]){const a=x*sx,b=z*sz,cx=Math.min(wx,x+40)*sx,cz=Math.min(wz,z+40)*sz;tile(out,Math.min(a,cx),Math.min(b,cz),Math.max(a,cx),Math.max(b,cz),c,c2);}
 }
 // River and scenery are outside the collision rectangle; no tall geometry on the arena floor.
 const river=wz+125;for(let x=-wx-pad;x<wx+pad;x+=60){const z=river+Math.sin(x*.009)*18,z2=river+Math.sin((x+60)*.009)*18;const a=[x,0,z],b=[x,0,z+58],c=[x+60,0,z2+58],d=[x+60,0,z2];tri(out,a,b,c,rgb('579c9a'));tri(out,a,c,d,rgb('62aaa5'));}
 for(let x=-wx-pad;x<wx+pad;x+=90)for(let z=-wz-pad;z<wz+pad;z+=90){const n=noise(x,z);if(Math.abs(x)<wx+110&&Math.abs(z)<wz+145)continue;if(Math.abs(z-river-25)<90)continue;asset(out,n>.32?'tree':'rock',x+(n-.5)*24,0,z, n>.32?21+n*7:18+n*6,n*6.28);}
 for(let x=-wx+35;x<wx;x+=70){asset(out,'rock',x,0,-wz-33,15,noise(x,1)*6.28);asset(out,'grass',x,0,wz+22,15,noise(x,2)*6.28);}
 return new Float32Array(out);
}
function prepare(v){if(api.state!=='ready'||gl.isContextLost()||v.stage.w<=0||v.stage.h<=0||v.scale<=0)return false;const d=Math.min(v.dpr||1,1.5),w=Math.max(1,Math.round(v.stage.w*d)),h=Math.max(1,Math.round(v.stage.h*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4f(loc.view,v.stage.w,v.stage.h,v.scale,v.centerY-v.stage.y);gl.uniform2f(loc.cam,v.cam.x,v.cam.y);gl.uniform2f(loc.pitch,v.portrait?.32:.88,v.portrait?Math.sqrt(1-.32*.32):.47497368);return true;}
function draw(buffer,count){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [attr,offset] of [[loc.pos,0],[loc.color,12],[loc.normal,24]]){gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,36,offset);}gl.drawArrays(gl.TRIANGLES,0,count);}
function composite(ctx,v){ctx.save();try{ctx.setTransform(v.dpr,0,0,v.dpr,0,0);ctx.drawImage(canvas,v.stage.x,v.stage.y,v.stage.w,v.stage.h);}finally{ctx.restore();}}
function ground(ctx,v){try{if(!prepare(v))return false;const key=v.world.x+':'+v.world.y+':'+v.farm;if(groundKey!==key){const data=buildGround(v.world,v.farm);gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);groundCount=data.length/9;groundKey=key;}draw(staticBuffer,groundCount);if(gl.getError()!==gl.NO_ERROR)throw Error('ground draw failed');composite(ctx,v);return true;}catch(e){fail(e);return false;}}

// Shared low-poly anatomy. Model-space only; +Z is the face. The kit is
// independent of combat state, and cached by normalized cosmetic appearance.
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
const shade=(c,f)=>c.map(v=>Math.max(0,Math.min(1,v*f)));
const modelCache=new Map();
function characterKit(look){
 const {weaponTint,...geometryLook}=look,key=JSON.stringify(geometryLook);if(modelCache.has(key))return modelCache.get(key);
 const parts=[];
 function part(name,color,vertices,faces,emissive=false,material=null){const m=material??(/^(hair|brow|beard)/.test(name)?6:/^eye/.test(name)?7:color===skin||/^(head|nose|mouth|ear|neck|cheek)/.test(name)?2:color===steel||color===trim||/^(buckle|accessory|outfit_closure)/.test(name)?5:color===leather||/^(belt|crossstrap|bracer|boot)/.test(name)?4:3);parts.push({name,color,vertices:vertices.flat(),faces,emissive,material:m});}
 function loft(name,color,sections,n=8){
  // Six-sided secondary trim preserves the silhouette and reduces mobile triangle cost.
  if(n===8&&/^(boot|bracer|greave|hand|belt|collar|neck|pauldron)/.test(name))n=6;
  const vertices=[],faces=[];
  for(const [y,x,z,w,d] of sections)for(let k=0;k<n;k++){const a=2*Math.PI*k/n;vertices.push([x+w*Math.cos(a),y,z+d*Math.sin(a)]);}
  for(let j=0;j<sections.length-1;j++)for(let k=0;k<n;k++){const a=j*n+k,b=j*n+(k+1)%n,c=a+n,d=b+n;faces.push(a,c,b,b,c,d);}
  const end=(sections.length-1)*n;for(let k=1;k<n-1;k++)faces.push(0,k,k+1,end,end+k+1,end+k);
  part(name,color,vertices,faces);
 }
 function patch(name,color,vertices,emissive=false){const faces=[];for(let k=1;k<vertices.length-1;k++)faces.push(0,k,k+1);part(name,color,vertices,faces,emissive);}
 function wedge(name,color,base,tip){const vertices=[...base,tip],faces=[];for(let k=0;k<base.length;k++)faces.push(k,(k+1)%base.length,base.length);for(let k=1;k<base.length-1;k++)faces.push(0,k+1,k);part(name,color,vertices,faces);}
 const spec=window.ProjectGameArt.customizationOptions.skins[look.skin],skin=look.tone,cloth=rgb(spec.cloth),leather=rgb(spec.leather),dark=shade(cloth,.72),steel=rgb(spec.metal),trim=rgb(spec.trim);
 const red=mix(rgb(spec.accent),look.tint,.24),sash=shade(red,1.25);
 const shape={Snella:{shoulder:.93,waist:.88,hip:.95,depth:.91,limb:.9},Media:{shoulder:1,waist:1,hip:1,depth:1,limb:1},Muscolosa:{shoulder:1.08,waist:1.03,hip:1.02,depth:1.10,limb:1.13}}[look.build],build=shape.limb,body=look.body==='B',shoulder=(body?.275:.305)*shape.shoulder,waist=(body?.175:.195)*shape.waist,hip=(body?.235:.215)*shape.hip;
 const modules=globalThis.ProjectGameCharacterParts,options=window.ProjectGameArt.customizationOptions;
 modules.body({part},look,{torso:red,pelvis:dark});
 loft('collar',cloth,[[1.39,0,0,.255,.16],[1.46,0,0,.21,.17],[1.51,0,0,.135,.11]]);
 loft('neck',skin,[[1.44,0,0,body?.069:.082,body?.070:.079],[1.59,0,0,body?.072:.085,body?.077:.085]]);
 loft('belt',leather,[[.89,0,0,hip+.012,.158],[.97,0,0,waist+.025,.159]]);
 patch('buckle',trim,[[-.055,.905,.163],[.055,.905,.163],[.055,.962,.163],[-.055,.962,.163]]);
 patch('buckle_inset',dark,[[-.028,.918,.166],[.028,.918,.166],[.028,.947,.166],[-.028,.947,.166]]);
 patch('crossstrap',leather,[[-shoulder*.75,1.42,.155],[-shoulder*.51,1.43,.169],[.145,1.01,.156],[.072,1.01,.16]]);
 patch('crossstrap_edge',trim,[[-shoulder*.75,1.42,.157],[-shoulder*.69,1.42,.163],[.087,1.01,.162],[.072,1.01,.162]]);
 for(const [side,s] of [['L',-1],['R',1]]){
  const x=s*.16,ax=s*.39;
  loft('leg_upper_'+side,cloth,[[.46,x,0,.09,.09],[.65,x,0,.12*build,.13],[.84,x,0,.126*build,.136],[.92,x,0,.10,.10]]);
  loft('leg_lower_'+side,dark,[[.12,x,0,.082,.08],[.26,x,0,.088,.09],[.46,x,0,.10,.102],[.51,x,0,.093,.092]]);
  loft('boot_'+side,leather,[[.02,x,.065,.105,.15],[.095,x,.065,.105,.15],[.17,x,0,.084,.093],[.25,x,0,.094,.094]]);
  loft('greave_'+side,steel,[[.24,x,.028,.075,.08],[.40,x,.036,.089,.092],[.50,x,.02,.095,.086]]);
  patch('greave_'+side,dark,[[x-.06,.25,.115],[x+.035,.27,.12],[x+.06,.43,.13],[x-.025,.46,.13]]);
  loft('boot_'+side,trim,[[.16,x,0,.093,.098],[.19,x,0,.093,.098]]);
  loft('arm_upper_'+side,red,[[1.16,ax,0,.078,.082],[1.30,s*.35,0,.108*build,.107],[1.43,s*.30,0,.11,.11],[1.46,s*.28,0,.08,.09]]);
  loft('arm_lower_'+side,skin,[[.99,s*.45,.03,.063,.065],[1.08,s*.43,.01,.078,.083],[1.22,ax,0,.078,.078]]);
  loft('bracer_'+side,leather,[[.99,s*.45,.03,.074,.074],[1.08,s*.43,.014,.091,.092],[1.18,s*.40,0,.09,.086]]);
  loft('bracer_'+side,steel,[[1.045,s*.44,.018,.079,.081],[1.077,s*.433,.013,.084,.085]]);
  loft('hand_'+side,skin,[[.865,s*.45,.03,.055,.06],[.92,s*.45,.03,.073,.072],[.99,s*.45,.03,.063,.062]]);
  loft('hand_'+side,leather,[[.94,s*.45,.03,.076,.075],[.98,s*.45,.03,.07,.07]]);
  loft('pauldron_'+side,side==='L'?dark:leather,[[1.33,s*.32,0,.102,.107],[1.40,s*.31,0,.142,.135],[1.47,s*.29,0,.124,.12]]);
  patch('pauldron_'+side,side==='L'?steel:trim,[[s*.21,1.44,.115],[s*.38,1.42,.113],[s*.40,1.37,.102],[s*.26,1.39,.132]]);
  const outer=s*(hip+.025);
  patch('coat_'+side,side==='L'?red:sash,[[s*.045,.94,.171],[outer,.94,.115],[s*(hip+.045),.68,.125],[s*.10,.72,.166]]);
  patch('coat_'+side,shade(red,.72),[[s*.045,.94,-.155],[outer,.94,-.11],[s*(hip+.035),.70,-.12],[s*.10,.73,-.17]]);
 }
 modules.head({part,loft,patch,wedge},look,options);
 modules.outfit({loft,patch,wedge},look,options,.164);
 if(modelCache.size>=24)modelCache.delete(modelCache.keys().next().value);modelCache.set(key,parts);return parts;
}
// Emergency assets for browsers without the compressed mesh decoder.
function backupWeapon(id){
 const metal=rgb('c5d5db'),grip=rgb('493b3b'),p=(name,color,vertices,faces)=>({name,color,vertices:vertices.flat(),faces});
 const blade=(len,w,curve)=>p('blade',metal,[[-w,0,0],[w,0,0],[w*.8,len*.65,curve],[0,len,curve*1.6],[-w*.8,len*.65,curve],[0,len*.4,.04]], [0,1,5,1,2,5,2,3,5,3,4,5,4,0,5,0,4,3,0,3,1,1,3,2]);
 const handle=p('grip',grip,[[-.035,-.14,-.025],[.035,-.14,-.025],[.035,0,-.025],[-.035,0,-.025],[-.035,-.14,.025],[.035,-.14,.025],[.035,0,.025],[-.035,0,.025]],[0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
 if(id==='dagger')return [handle,blade(.57,.072,.10)];
 if(id==='sword')return [handle,blade(1.0,.105,0)];
 if(id==='bow'){const verts=[],faces=[];for(let i=0;i<9;i++){const t=i/8,y=(t-.5)*1.05,z=Math.sin(t*Math.PI)*.24;verts.push([-.025,y,z],[.025,y,z]);if(i){const n=i*2;faces.push(n-2,n-1,n,n-1,n+1,n);}}return [p('wood',rgb('91694b'),verts,faces),p('string',metal,[[-.008,-.525,0],[.008,-.525,0],[.008,.525,0],[-.008,.525,0]],[0,1,2,0,2,3])];}
 throw Error('Missing backup weapon: '+id);
}

function weaponAsset(id){return window.PROJECTGAME_WEAPON_MESHES?.[id]||mesh[id]||backupWeapon(id);}

// Rigid-part hierarchical rig; no simulation writes. Coordinates in model units.
const saturate=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=x=>{x=saturate(x);return x*x*(3-2*x);};
function rotatePoint(p,rx=0,ry=0,rz=0){let [x,y,z]=p,c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ry);s=Math.sin(ry);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(rz);s=Math.sin(rz);return [x*c-y*s,x*s+y*c,z];}
function joint(p,pivot,angles){return rotatePoint(p.map((x,i)=>x-pivot[i]),...angles).map((x,i)=>x+pivot[i]);}
function makePose(a,time){
 const speed=saturate(Math.hypot(a.vx||0,(a.vy||0)*.88)/125),phase=(a.step||0)*2;
 const rel=(a.moveAngle??a.angle)-a.angle,walk=Math.sin(phase)*speed;
 const charge=a.attacking?saturate(a.attackProgress):0,recovery=a.recovering?saturate(a.recoveryProgress):1;
 const wind=a.attacking?smooth(Math.min(1,charge/.78))*(1-smooth((charge-.78)/.22)):0;
 const swing=a.attacking?smooth((charge-.78)/.22):a.recovering?1-smooth(recovery):0;
 const dash=!!a.dashing,hit=saturate((a.flash||0)/.15),profile=window.ProjectGameArt.weapon(a.weapon),bow=profile.pose==='ranged',sword=profile.pose==='heavy';
 const breath=Math.sin(time*2.7),twist=sword?.57:.40;
 const torso=[dash?.32:hit*-.18+speed*.10,-twist*wind+twist*swing+(bow?-.22:0),-.06*Math.sin(rel)*speed+.025*breath*(1-speed)];
 const bob=dash?.025:Math.abs(walk)*.028+(1-speed)*breath*.009;
 const limb={};
 for(const [side,sign] of [['L',-1],['R',1]]){
  const gait=walk*sign,leg=[dash?sign*.42:gait*.56*Math.cos(rel),0,gait*.30*Math.sin(rel)],knee=[dash?.36:Math.max(0,-gait)*.55,0,0];
  const active=profile.hands.includes(side);
  let arm=[dash?-.68:-gait*.42-.15,0,sign*.15],elbow=[-.20,0,0];
  if(!dash){
   if(bow){arm=[side==='L'?-1.35:-.78-.38*wind,side==='L'?.10:-.72*wind,sign*(.16+.30*wind)];elbow=[side==='L'?-.06:-.95-.28*wind,0,0];}
   else if(sword){arm=[-.40-.95*wind+.70*swing,sign*(.18+.45*wind-.46*swing),sign*(.12+.27*wind)];elbow=[-.52-.27*wind+.25*swing,0,0];}
   else if(active){arm=[-.34-.98*wind+.90*swing-gait*.23,sign*(.15+.48*wind-.62*swing),sign*(.13+.27*wind+.22*swing)];elbow=[-.45-.30*wind+.20*swing,0,0];}
   arm[0]+=hit*.22;
  }
  limb[side]={leg,knee,arm,elbow};
 }
 function part(p,name){
  const m=name.match(/_([LR])$/);
  if(m){const side=m[1],sign=side==='L'?-1:1,j=limb[side];
   if(/^(leg_|boot_|greave_)/.test(name)){
    if(/^(leg_lower|boot|greave)_/.test(name))p=joint(p,[sign*.16,.49,0],j.knee);
    return joint(p,[sign*.16,.86,0],j.leg);
   }
   if(/^(arm_|hand_|bracer_|pauldron_)/.test(name)){
    if(/^(arm_lower|hand|bracer)_/.test(name))p=joint(p,[sign*.39,1.20,0],j.elbow);
    p=joint(p,[sign*.30,1.43,0],j.arm);
   }
   if(/^coat_/.test(name))p=joint(p,[sign*.18,.94,0],[walk*.12+wind*.12,-wind*.07,sign*(.035+speed*.08)]);
  }
  if(/^(head|eye|nose|brow|mouth|cheek|ear|hair|beard)/.test(name))p=joint(p,[0,1.52,0],[-torso[0]*.45,-torso[1]*.45,-torso[2]*.5]);
  return joint(p,[0,.88,0],torso).map((v,i)=>i===1?v+bob:v);
 }
 function socket(p,side,weapon){const sign=side==='L'?-1:1;const local=rotatePoint(p,weapon==='bow'?0:Math.PI*.40,weapon==='bow'?Math.PI/2:sign*.18,0);return part([local[0]+sign*.45,local[1]+.92,local[2]+.03],'hand_'+side);}
 return {part,socket};
}
function characterTriangles(a,time=0,includeWeapon=true){
 const out=[];if(a.dead)return out;
 const heading=Math.PI/2-a.angle,s=a.radius*2.7,look=window.ProjectGameArt.completeAppearance(a.appearance,a.ally),pose=makePose(a,time),kit=characterKit(look),hit=saturate((a.flash||0)/.15);
 asset(out,kit,a.x,0,a.y,s,heading,(name,c)=>hit&&!/^eye/.test(name)?mix(c,[1,.72,.47],hit*.25):c,[0,0,0],0,pose.part);
 if(includeWeapon){const profile=window.ProjectGameArt.weapon(a.weapon),weapon=profile.mesh,weaponParts=weaponAsset(weapon);
 for(const side of profile.hands)asset(out,weaponParts,a.x,0,a.y,s,heading,(name,original)=>/grip|handle|string|leather|wood/i.test(name)?original:mix(original,look.weaponTint,.42),[0,0,0],0,p=>pose.socket(p,side,profile.pose==='ranged'?'bow':'blade'));}
 return out;
}
function actors(ctx,v,list){try{if(!prepare(v))return false;const out=[];for(const a of list)for(const n of characterTriangles(a,v.time||0))out.push(n);const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)throw Error('actor draw failed');composite(ctx,v);return true;}catch(e){fail(e);return false;}}
function fallbackActors(ctx,v,list){return projectTriangles(ctx,v,list.map(a=>characterTriangles(a,v.time||0)));}
// Match the WebGL material response in the Canvas path; no presentation fork.
function shadeMaterial(c,normal,m,tilt,rise){
 if(m<.1)return c;
 const unit=v=>{const l=Math.hypot(...v);return v.map(n=>n/l);},dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),n=unit(normal);
 if(m<1.5){const d=Math.max(0,dot(n,unit([-.6,.9,-.45])));return c.map((x,j)=>x*(.70+.30*d)+[.035,.025,.008][j]*d);}
 const k=unit([-.65,.85,.75]),f=unit([.7,.35,-.65]),v=[0,tilt,rise],kd=Math.max(0,dot(n,k)),fd=Math.max(0,dot(n,f));
 const [ambient,diff,spec,power]=m<2.5?[.52,.43,.08,16]:m<3.5?[.49,.45,.018,8]:m<4.5?[.43,.49,.17,18]:m<5.5?[.36,.51,.43,28]:m<6.5?[.43,.48,.12,22]:[.60,.34,.14,20];
 const h=unit(k.map((x,i)=>x+v[i])),shine=Math.pow(Math.max(0,dot(n,h)),power)*spec*kd,rim=Math.pow(1-Math.max(0,Math.min(1,dot(n,v))),3)*fd;
 return c.map((x,j)=>x*(ambient+diff*kd+.14*fd)+[1,.88,.73][j]*shine+[.18,.44,.60][j]*rim*.10);
}
function projectTriangles(ctx,v,groups){
 if(v.stage.w<=0||v.stage.h<=0||v.scale<=0)return false;
 const tilt=v.portrait?.32:.88,rise=Math.sqrt(1-tilt*tilt),faces=[],light=[-.6,.9,-.45],len=Math.hypot(...light);
 for(const data of groups){for(let i=0;i<data.length;i+=27){
  const normal=data.slice(i+6,i+9),c=data.slice(i+3,i+6),m=Math.hypot(...normal);
  const shaded=shadeMaterial(c,normal,m,tilt,rise);const color=shaded.map(n=>Math.round(255*Math.max(0,Math.min(1,n))));
  const pts=[],depth=[];for(let k=0;k<3;k++){const j=i+k*9,x=data[j],y=data[j+1],z=data[j+2];pts.push([v.stage.x+v.stage.w*.5+(x-v.cam.x)*v.scale,v.centerY+((z-v.cam.y)*tilt-y*rise)*v.scale]);depth.push(z*rise+y*tilt);}
  faces.push({pts,depth:(depth[0]+depth[1]+depth[2])/3,color:'rgb('+color.join(',')+')'});
 }}
 faces.sort((a,b)=>a.depth-b.depth);ctx.save();try{ctx.setTransform(v.dpr,0,0,v.dpr,0,0);ctx.beginPath();ctx.rect(v.stage.x,v.stage.y,v.stage.w,v.stage.h);ctx.clip();for(const f of faces){ctx.beginPath();ctx.moveTo(...f.pts[0]);ctx.lineTo(...f.pts[1]);ctx.lineTo(...f.pts[2]);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}}finally{ctx.restore();}return true;
}

function item(ctx,v,id,tint,force2d=false){try{
 const profile=window.ProjectGameArt.weapon(id),name=profile.mesh,parts=weaponAsset(name);
 const out=[];asset(out,parts,0,0,0,1,.28,tint?((part,original)=>/grip|handle|string|leather|wood/i.test(part)?original:mix(original,tint,.42)):null,[0,0,0],.25);
 if(!out.length)return false;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const rise=Math.sqrt(1-.32*.32);
 for(let i=0;i<out.length;i+=9){const x=out[i],y=out[i+2]*.32-out[i+1]*rise;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 const scale=Math.min(v.stage.w*.73/Math.max(.1,maxX-minX),v.stage.h*.77/Math.max(.1,maxY-minY));
 const view={...v,portrait:true,scale,cam:{x:(minX+maxX)/2,y:0},centerY:v.stage.h/2-(minY+maxY)/2*scale};
 if(force2d||!prepare(view))return projectTriangles(ctx,view,[out]);
 const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)return false;composite(ctx,view);return true;
 }catch(e){return false;}}

 init();
})();
