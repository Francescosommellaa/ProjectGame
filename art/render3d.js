/* ProjectGame 3D presentation adapter. Simulation stays in the original 2D coordinates. */
(function(){
'use strict';
const api={state:'loading',error:null,ground,actors,item,fallbackActors,characterTriangles,materialScene,createDetailController,selectDetail,detailStats:()=>({...lastDetail})};window.ProjectGame3D=api;
const materials=window.ProjectGameArt.materialSystem;
const canvas=document.createElement('canvas'), tilt=.88, rise=Math.sqrt(1-tilt*tilt);
let gl,program,staticBuffer,dynamicBuffer,loc,mesh={},groundKey='',groundCount=0;
function fail(e){api.state='fallback';api.error=String(e);console.warn('ProjectGame 3D fallback:',e);}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});
async function init(){
 try{
  if(!window.PROJECTGAME_MESH_PACK||!window.DecompressionStream)throw Error('Mesh decoder unavailable');
  const bytes=Uint8Array.from(atob(window.PROJECTGAME_MESH_PACK),c=>c.charCodeAt(0));
  const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).json();
  mesh=Object.fromEntries(Object.entries(decoded).map(([key,parts])=>[key,parts.map(([name,color,vertices,faces])=>({name,color:color.map(v=>v/255),vertices:vertices.map(v=>v/1000),faces,materialId:materials.packedMaterial(key,name).id}))]));
  for(const name of ['sword','dagger','bow','tree','rock','grass'])if(!mesh[name]?.length)throw Error('Missing '+name);
  gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:true,depth:true});
  if(!gl)throw Error('WebGL unavailable');
  const vs='attribute vec3 aPos;attribute vec3 aColor;attribute vec3 aNormal;uniform vec4 uView;uniform vec2 uCam;uniform vec2 uPitch;varying vec3 vColor;'+materials.glsl()+'void main(){float x=uView.x*.5+(aPos.x-uCam.x)*uView.z;float y=uView.w+((aPos.z-uCam.y)*uPitch.x-aPos.y*uPitch.y)*uView.z;gl_Position=vec4(x/uView.x*2.-1.,1.-y/uView.y*2.,-(aPos.z*uPitch.y+aPos.y*uPitch.x)/2048.,1.);vColor=materialShade(aColor,aNormal,vec3(0.,uPitch.x,uPitch.y));}';
  const fs='precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.);}';
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  loc={pos:gl.getAttribLocation(program,'aPos'),color:gl.getAttribLocation(program,'aColor'),normal:gl.getAttribLocation(program,'aNormal'),view:gl.getUniformLocation(program,'uView'),cam:gl.getUniformLocation(program,'uCam'),pitch:gl.getUniformLocation(program,'uPitch'),key:gl.getUniformLocation(program,'uKey'),fill:gl.getUniformLocation(program,'uFill'),keyColor:gl.getUniformLocation(program,'uKeyColor'),fillColor:gl.getUniformLocation(program,'uFillColor'),light:gl.getUniformLocation(program,'uLight'),reflection:gl.getUniformLocation(program,'uReflection')};staticBuffer=gl.createBuffer();dynamicBuffer=gl.createBuffer();api.state='ready';
 }catch(e){fail(e);}
}
function tri(out,a,b,c,color,emissive=false,material='earth'){const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);if(l<1e-8)return;n=emissive?[0,0,0]:n.map(v=>v/l*materials.material(material).code);for(const p of [a,b,c])out.push(...p,...color,...n);}
function asset(out,key,x,y,z,s,heading=0,tint=null,local=[0,0,0],pitch=0,deform=null){
 const sn=Math.sin(heading),cs=Math.cos(heading),sp=Math.sin(pitch),cp=Math.cos(pitch);
 for(const p of (typeof key==='string'?mesh[key]:key)){const color=typeof tint==='function'?(tint(p.name,p.color,p.materialId??p.material)||p.color):tint&&/^(cuirass|shield_face)$/.test(p.name)?tint:p.color;const v=p.vertices,pts=[];
  for(let i=0;i<v.length;i+=3){const [px,py,pz]=deform?deform([v[i],v[i+1],v[i+2]],p.name):[v[i]+local[0],v[i+1]*cp-v[i+2]*sp+local[1],v[i+1]*sp+v[i+2]*cp+local[2]];pts.push([x+s*(px*cs+pz*sn),y+s*py,z+s*(-px*sn+pz*cs)]);}
  for(let i=0;i<p.faces.length;i+=3)tri(out,pts[p.faces[i]],pts[p.faces[i+1]],pts[p.faces[i+2]],color,p.emissive,p.materialId??p.material);
 }
}
function rgb(hex){return [parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255];}
function noise(x,z){const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
function tile(out,x,z,x2,z2,color,c2=color,y=0,material='earth'){const a=[x,y,z],b=[x,y,z2],c=[x2,y,z2],d=[x2,y,z];tri(out,a,b,c,color,false,material);tri(out,a,c,d,c2,false,material);}
function buildGround(world,farm){const out=[],wx=world.x,wz=world.y,pad=450;
 tile(out,-wx-pad,-wz-pad,wx+pad,wz+pad,rgb('465e3d'),rgb('465e3d'),-1,'foliage');
 const grass=['81955f','849860','80935e','879961'].map(rgb),earth=['b8a477','baa779','b5a174'].map(rgb);
 for(let x=0;x<wx;x+=40)for(let z=0;z<wz;z+=40){const n=noise(x,z),path=z<44+(farm?14*Math.sin(x*.012):0),pal=path?earth:grass;const c=pal[Math.floor(n*pal.length)],c2=pal[Math.floor(noise(x+11,z+3)*pal.length)];
  for(const sx of [-1,1])for(const sz of [-1,1]){const a=x*sx,b=z*sz,cx=Math.min(wx,x+40)*sx,cz=Math.min(wz,z+40)*sz;tile(out,Math.min(a,cx),Math.min(b,cz),Math.max(a,cx),Math.max(b,cz),c,c2,0,path?'earth':'foliage');}
 }
 // River and scenery are outside the collision rectangle; no tall geometry on the arena floor.
 const river=wz+125;for(let x=-wx-pad;x<wx+pad;x+=60){const z=river+Math.sin(x*.009)*18,z2=river+Math.sin((x+60)*.009)*18;const a=[x,0,z],b=[x,0,z+58],c=[x+60,0,z2+58],d=[x+60,0,z2];tri(out,a,b,c,rgb('579c9a'),false,'water');tri(out,a,c,d,rgb('62aaa5'),false,'water');}
 for(let x=-wx-pad;x<wx+pad;x+=90)for(let z=-wz-pad;z<wz+pad;z+=90){const n=noise(x,z);if(Math.abs(x)<wx+110&&Math.abs(z)<wz+145)continue;if(Math.abs(z-river-25)<90)continue;asset(out,n>.32?'tree':'rock',x+(n-.5)*24,0,z, n>.32?21+n*7:18+n*6,n*6.28);}
 for(let x=-wx+35;x<wx;x+=70){asset(out,'rock',x,0,-wz-33,15,noise(x,1)*6.28);asset(out,'grass',x,0,wz+22,15,noise(x,2)*6.28);}
 return new Float32Array(out);
}
function prepare(v){if(api.state!=='ready'||gl.isContextLost()||v.stage.w<=0||v.stage.h<=0||v.scale<=0)return false;const d=Math.min(v.dpr||1,1.5),w=Math.max(1,Math.round(v.stage.w*d)),h=Math.max(1,Math.round(v.stage.h*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4f(loc.view,v.stage.w,v.stage.h,v.scale,v.centerY-v.stage.y);gl.uniform2f(loc.cam,v.cam.x,v.cam.y);gl.uniform2f(loc.pitch,v.portrait?.32:.88,v.portrait?Math.sqrt(1-.32*.32):.47497368);const light=materials.lightingFor(v),unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};gl.uniform3fv(loc.key,unit(light.key));gl.uniform3fv(loc.fill,unit(light.fill));gl.uniform3fv(loc.keyColor,light.keyColor);gl.uniform3fv(loc.fillColor,light.fillColor);gl.uniform3f(loc.light,light.intensity,light.fillIntensity,light.ambient);gl.uniform1f(loc.reflection,light.reflection);return true;}
function draw(buffer,count){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [attr,offset] of [[loc.pos,0],[loc.color,12],[loc.normal,24]]){gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,36,offset);}gl.drawArrays(gl.TRIANGLES,0,count);}
function composite(ctx,v){ctx.save();try{ctx.setTransform(v.dpr,0,0,v.dpr,0,0);ctx.drawImage(canvas,v.stage.x,v.stage.y,v.stage.w,v.stage.h);}finally{ctx.restore();}}
function ground(ctx,v){try{if(!prepare(v))return false;const key=v.world.x+':'+v.world.y+':'+v.farm;if(groundKey!==key){const data=buildGround(v.world,v.farm);gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);groundCount=data.length/9;groundKey=key;}draw(staticBuffer,groundCount);if(gl.getError()!==gl.NO_ERROR)throw Error('ground draw failed');composite(ctx,v);return true;}catch(e){fail(e);return false;}}

// Shared low-poly anatomy. Model-space only; +Z is the face. The kit is
// independent of combat state, and cached by normalized cosmetic appearance.
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
const shade=(c,f)=>c.map(v=>Math.max(0,Math.min(1,v*f)));
const modelCache=new Map();
const detailRules=window.ProjectGameArt.detail;
function createDetailController(){
 let compact=false,slow=0,fast=0;
 return {update(ms){if(!Number.isFinite(ms)||ms<=0||ms>250)return compact?'compact':'gameplay';
  if(ms>detailRules.performance.slowMs){slow++;fast=0;}else if(ms<detailRules.performance.recoverMs){fast++;slow=0;}else{slow=0;fast=0;}
  if(slow>=detailRules.performance.slowFrames){compact=true;slow=0;}
  if(fast>=detailRules.performance.recoverFrames){compact=false;fast=0;}
  return compact?'compact':'gameplay';
 },get level(){return compact?'compact':'gameplay';}};
}
const adaptiveDetail=createDetailController();let lastDetail={master:0,gameplay:0,compact:0,bodyTriangles:0,totalTriangles:0};
function selectDetail(v,a,backend='webgl',adaptive='gameplay'){
 if(backend==='canvas')return 'compact';
 if(v.portrait)return 'master';
 const height=a.radius*2.7*2*Math.sqrt(1-.88*.88)*v.scale;
 return adaptive==='compact'||height<detailRules.performance.smallActorPx?'compact':'gameplay';
}
function characterKit(look,level='compact'){
 const {weaponTint,...geometryLook}=look,key=level+':'+JSON.stringify(geometryLook);if(modelCache.has(key))return modelCache.get(key);
 const parts=[];
 function part(name,color,vertices,faces,emissive=false,material=null){const m=materials.characterMaterial(name,material,emissive);parts.push({name,color,vertices:vertices.flat(),faces,emissive,material:m.code,materialId:m.id});}
 function patch(name,color,vertices,emissive=false){const faces=[];for(let k=1;k<vertices.length-1;k++)faces.push(0,k,k+1);part(name,color,vertices,faces,emissive);}
 function wedge(name,color,base,tip){const vertices=[...base,tip],faces=[];for(let k=0;k<base.length;k++)faces.push(k,(k+1)%base.length,base.length);for(let k=1;k<base.length-1;k++)faces.push(0,k+1,k);part(name,color,vertices,faces);}
 const spec=window.ProjectGameArt.customizationOptions.skins[look.skin],skin=look.tone,cloth=rgb(spec.cloth),leather=rgb(spec.leather),dark=shade(cloth,.72),steel=rgb(spec.metal),trim=rgb(spec.trim);
 const red=mix(rgb(spec.accent),look.tint,.24),modules=globalThis.ProjectGameCharacterParts,options=window.ProjectGameArt.customizationOptions;
 const palette={skin,cloth,dark,leather,metal:steel,trim,accent:red,torso:red,pelvis:dark},g={part,patch,wedge};
 modules.body(g,look,palette,level);modules.limbs(g,look,palette,level);modules.head(g,look,options,level);modules.outfit(g,look,options,palette,level);modules.detail(g,look,palette,level);
 if(modelCache.size>=24)modelCache.delete(modelCache.keys().next().value);modelCache.set(key,parts);return parts;
}
// Emergency assets for browsers without the compressed mesh decoder.
function backupWeapon(id){
 const metal=rgb('c5d5db'),grip=rgb('493b3b'),p=(name,color,vertices,faces)=>({name,color,vertices:vertices.flat(),faces,materialId:name==='wood'?'wood':name==='string'?'cloth':name==='grip'?'leather':'metal'});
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
 const breath=Math.sin(time*2.7),twist=sword?.57:.40,hero=a.presentation==='hero',inspect=a.presentation==='inspect',stance=inspect?0:hero?1:Math.max(0,1-speed);
 const torso=[dash?.38:hit*-.18+speed*.14+stance*.08,-twist*wind+twist*swing+(bow?-.22:0)+(hero?.25:0),-.06*Math.sin(rel)*speed+.025*breath*(1-speed)+(hero?-.13:0)];
 const bob=dash?-.025:Math.abs(walk)*.025+(1-speed)*breath*.009-stance*(hero?.045:.021);const hip=[dash?.12:0,torso[1]*.18,hero?-.035:0];const pelvis=p=>joint(p,[0,.86,0],hip).map((v,i)=>i===1?v+bob:v);
 const limb={};
 for(const [side,sign] of [['L',-1],['R',1]]){
  const gait=walk*sign,leg=[dash?sign*.48:gait*.60*Math.cos(rel)+stance*(hero?(sign===1?-.70:.14):sign*.08),0,gait*.30*Math.sin(rel)+sign*stance*.09],knee=[dash?.42:Math.max(0,-gait)*.61+stance*(hero?(sign===1?1.12:.22):.12),0,0];
  const active=profile.hands.includes(side);
  let arm=[dash?-.68:-gait*.42-.15,0,sign*.15],elbow=[-.20,0,0];
  if(!dash){
   if(bow){arm=[side==='L'?-1.35:-.78-.38*wind,side==='L'?.10:-.72*wind,sign*(.16+.30*wind)];elbow=[side==='L'?-.06:-.95-.28*wind,0,0];}
   else if(sword){arm=[-.40-.95*wind+.70*swing,sign*(.18+.45*wind-.46*swing),sign*(.12+.27*wind)];elbow=[-.52-.27*wind+.25*swing,0,0];}
   else if(active){arm=[-.34-.98*wind+.90*swing-gait*.23,sign*(.15+.48*wind-.62*swing),sign*(.13+.27*wind+.22*swing)];elbow=[-.45-.30*wind+.20*swing,0,0];}
   if(inspect&&a.hideWeapon){arm=[-.035,sign*.025,sign*.045];elbow=[-.09,0,0];}
   if(hero&&!bow&&!sword){arm=side==='L'?[-1.42,.64,-.42]:[-.92,-.26,-.53];elbow=side==='L'?[-.56,0,0]:[-.84,0,-.24];}arm[0]+=hit*.22;
  }
  limb[side]={leg,knee,arm,elbow};
 }
 function part(p,name){
  const m=name.match(/_([LR])$/);
  if(m){const side=m[1],sign=side==='L'?-1:1,j=limb[side];
   if(/^(leg_|boot_|greave_)/.test(name)){
    if(/^(leg_lower|boot|greave)_/.test(name))p=joint(p,[sign*.16,.49,0],j.knee);
    return pelvis(joint(p,[sign*.16,.86,0],j.leg));
   }
   if(/^(arm_|hand_|bracer_|pauldron_)/.test(name)){
    if(/^(arm_lower|hand|bracer)_/.test(name))p=joint(p,[sign*.39,1.20,0],j.elbow);
    p=joint(p,[sign*.30,1.43,0],j.arm);
   }
   if(/^coat_/.test(name))return pelvis(joint(p,[sign*.18,.94,0],[walk*.12+wind*.12,-wind*.07,sign*(.035+speed*.08)]));
  }
  if(/^(head|eye|nose|brow|mouth|cheek|ear|hair|beard)/.test(name))p=joint(p,[0,1.52,0],[-torso[0]*.45,-torso[1]*.45,-torso[2]*.5]);
  if(/^(pelvis|belt|buckle)/.test(name))return pelvis(p);return pelvis(joint(p,[0,.88,0],torso));
 }
 function socket(p,side,weapon){const sign=side==='L'?-1:1;const reverse=hero&&!bow&&!sword&&side==='R';const local=rotatePoint(p,weapon==='bow'?0:Math.PI*.40+(reverse?Math.PI:0),weapon==='bow'?Math.PI/2:sign*.18,0);return part([local[0]+sign*.45,local[1]+.92,local[2]+.03],'hand_'+side);}
 return {part,socket};
}
const compiledMesh=new WeakMap();
function compilePart(p){
 if(compiledMesh.has(p))return compiledMesh.get(p);
 const normals=[],faces=[],v=p.vertices;
 for(let i=0;i<p.faces.length;i+=3){const a=p.faces[i]*3,b=p.faces[i+1]*3,c=p.faces[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2];const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z);if(l<1e-10)continue;const m=materials.material(p.materialId??p.material).code/l;normals.push(x*m,y*m,z*m);faces.push(a,b,c);}
 const definition=materials.material(p.materialId??p.material);let smoothNormals=null;if(definition.normalShading==='smooth'){const sums=new Float64Array(v.length);for(let i=0;i<faces.length;i+=3)for(let j=i;j<i+3;j++){const k=faces[j];for(let q=0;q<3;q++)sums[k+q]+=normals[i+q];}smoothNormals=Array.from(sums);for(let i=0;i<sums.length;i+=3){const len=Math.hypot(sums[i],sums[i+1],sums[i+2]);if(len>1e-8)for(let j=0;j<3;j++)smoothNormals[i+j]=sums[i+j]*definition.code/len;}}const result={normals,faces,smoothNormals};compiledMesh.set(p,result);return result;
}
function posedAsset(out,parts,a,heading,scale,pose,tint){
 const sn=Math.sin(heading),cs=Math.cos(heading),matrices=new Map();
 for(const p of parts){
  let m=matrices.get(p.name);if(!m){
   const o=pose([0,0,0],p.name),ex=pose([1,0,0],p.name).map((x,i)=>x-o[i]),ey=pose([0,1,0],p.name).map((x,i)=>x-o[i]),ez=pose([0,0,1],p.name).map((x,i)=>x-o[i]);
   const rotate=q=>[q[0]*cs+q[2]*sn,q[1],-q[0]*sn+q[2]*cs];
   m=[rotate(o),rotate(ex),rotate(ey),rotate(ez)];matrices.set(p.name,m);
  }
  const [o,x,y,z]=m,v=p.vertices,pts=new Float64Array(v.length),{normals,faces,smoothNormals}=compilePart(p),color=tint?tint(p.name,p.color):p.color;
  for(let i=0;i<v.length;i+=3){const u=v[i],w=v[i+1],q=v[i+2];pts[i]=a.x+scale*(o[0]+x[0]*u+y[0]*w+z[0]*q);pts[i+1]=scale*(o[1]+x[1]*u+y[1]*w+z[1]*q);pts[i+2]=a.y+scale*(o[2]+x[2]*u+y[2]*w+z[2]*q);}
  for(let i=0;i<faces.length;i+=3){const u=normals[i],w=normals[i+1],q=normals[i+2],nx=x[0]*u+y[0]*w+z[0]*q,ny=x[1]*u+y[1]*w+z[1]*q,nz=x[2]*u+y[2]*w+z[2]*q;
   for(let j=i;j<i+3;j++){const k=faces[j];let a=nx,b=ny,c=nz;if(smoothNormals){const u=smoothNormals[k],v=smoothNormals[k+1],w=smoothNormals[k+2];if(Math.hypot(u,v,w)>.1){a=x[0]*u+y[0]*v+z[0]*w;b=x[1]*u+y[1]*v+z[1]*w;c=x[2]*u+y[2]*v+z[2]*w;}}out.push(pts[k],pts[k+1],pts[k+2],color[0],color[1],color[2],a,b,c);}
  }
 }
}
// Static founder review uses the exact V01 mesh. Normal combat and customization retain their rig.
function isBaseReview(a){return a.baseCharacterReview===true&&a.presentation==='inspect'&&a.hideWeapon===true&&!!globalThis.ProjectGameBaseCharacterV01;}
function actorKit(a,look,level){if(!isBaseReview(a))return characterKit(look,level);return a.baseCharacterVersion===2&&globalThis.ProjectGameBaseCharacterV02?globalThis.ProjectGameBaseCharacterV02.kit(look,level,window.ProjectGameArt.customizationOptions):globalThis.ProjectGameBaseCharacterV01[level];}
function characterTriangles(a,time=0,includeWeapon=true,level='compact'){
 const out=[];if(a.dead)return out;
 const heading=Math.PI/2-a.angle,s=a.radius*2.7,look=window.ProjectGameArt.completeAppearance(a.appearance,a.ally),pose=makePose(a,time),kit=actorKit(a,look,Object.hasOwn(detailRules,level)&&level!=='performance'?level:'compact'),hit=saturate((a.flash||0)/.15);
 posedAsset(out,kit,a,heading,s,isBaseReview(a)?p=>p:pose.part,(name,c)=>hit&&!/^eye/.test(name)?mix(c,[1,.72,.47],hit*.25):c);
 if(includeWeapon&&!isBaseReview(a)){const profile=window.ProjectGameArt.weapon(a.weapon),weapon=profile.mesh,weaponParts=weaponAsset(weapon);
 for(const side of profile.hands)asset(out,weaponParts,a.x,0,a.y,s,heading,(name,original,material)=>materials.weaponTint(material,original,look.weaponTint),[0,0,0],0,p=>pose.socket(p,side,profile.pose==='ranged'?'bow':'blade'));}
 return out;
}
function actors(ctx,v,list){try{if(!prepare(v))return false;const out=[],adaptive=v.portrait?'gameplay':adaptiveDetail.update(v.frameMs),stats={master:0,gameplay:0,compact:0,bodyTriangles:0,totalTriangles:0};for(const a of list){if(a.dead)continue;const level=selectDetail(v,a,'webgl',adaptive),body=actorKit(a,window.ProjectGameArt.completeAppearance(a.appearance,a.ally),level);stats[level]++;stats.bodyTriangles+=body.reduce((n,p)=>n+compilePart(p).faces.length/3,0);const data=characterTriangles(a,v.time||0,!(v.portrait&&a.hideWeapon),level);for(const n of data)out.push(n);}stats.totalTriangles=out.length/27;lastDetail=stats;const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)throw Error('actor draw failed');composite(ctx,v);return true;}catch(e){fail(e);return false;}}
function fallbackActors(ctx,v,list){const live=list.filter(a=>!a.dead),groups=live.map(a=>characterTriangles(a,v.time||0,!(v.portrait&&a.hideWeapon),'compact'));lastDetail={master:0,gameplay:0,compact:live.length,bodyTriangles:live.reduce((n,a)=>n+actorKit(a,window.ProjectGameArt.completeAppearance(a.appearance,a.ally),'compact').reduce((s,p)=>s+compilePart(p).faces.length/3,0),0),totalTriangles:groups.reduce((n,d)=>n+d.length/27,0)};return projectTriangles(ctx,v,groups);}
// Match the WebGL material response in the Canvas path; no presentation fork.
function projectTriangles(ctx,v,groups){
 if(v.stage.w<=0||v.stage.h<=0||v.scale<=0)return false;
 const tilt=v.portrait?.32:.88,rise=Math.sqrt(1-tilt*tilt),faces=[],shadeMaterial=materials.shading([0,tilt,rise],materials.lightingFor(v));
 for(const data of groups){for(let i=0;i<data.length;i+=27){
  const first=data.slice(i+6,i+9),m=Math.hypot(...first),normal=first.map((x,j)=>(x+data[i+15+j]+data[i+24+j])/3),c=data.slice(i+3,i+6);
  const shaded=shadeMaterial(m<.1?0:Math.round(m),c,normal);const color=shaded.map(n=>Math.round(255*Math.max(0,Math.min(1,n))));
  const pts=[],depth=[];for(let k=0;k<3;k++){const j=i+k*9,x=data[j],y=data[j+1],z=data[j+2];pts.push([v.stage.x+v.stage.w*.5+(x-v.cam.x)*v.scale,v.centerY+((z-v.cam.y)*tilt-y*rise)*v.scale]);depth.push(z*rise+y*tilt);}
  faces.push({pts,depth:(depth[0]+depth[1]+depth[2])/3,color:'rgb('+color.join(',')+')'});
 }}
 faces.sort((a,b)=>a.depth-b.depth);ctx.save();try{ctx.setTransform(v.dpr,0,0,v.dpr,0,0);ctx.beginPath();ctx.rect(v.stage.x,v.stage.y,v.stage.w,v.stage.h);ctx.clip();for(const f of faces){ctx.beginPath();ctx.moveTo(...f.pts[0]);ctx.lineTo(...f.pts[1]);ctx.lineTo(...f.pts[2]);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}}finally{ctx.restore();}return true;
}

function item(ctx,v,id,tint,force2d=false){try{
 const profile=window.ProjectGameArt.weapon(id),name=profile.mesh,parts=weaponAsset(name);
 const out=[];asset(out,parts,0,0,0,1,.28,tint?((part,original,material)=>materials.weaponTint(material,original,tint)):null,[0,0,0],.25);
 if(!out.length)return false;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const rise=Math.sqrt(1-.32*.32);
 for(let i=0;i<out.length;i+=9){const x=out[i],y=out[i+2]*.32-out[i+1]*rise;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 const scale=Math.min(v.stage.w*.73/Math.max(.1,maxX-minX),v.stage.h*.77/Math.max(.1,maxY-minY));
 const view={...v,portrait:true,scale,cam:{x:(minX+maxX)/2,y:0},centerY:v.stage.h/2-(minY+maxY)/2*scale};
 if(force2d||!prepare(view))return projectTriangles(ctx,view,[out]);
 const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)return false;composite(ctx,view);return true;
 }catch(e){return false;}}

function materialScene(ctx,v,{ids=Object.keys(materials.materials),sameColor=false,environment=false,force2d=false}={}){
 const out=[],cols=5,step=2.6;
 function sample(id,x,z,base){const vertices=[],faces=[],rings=5,sides=10;
  for(let i=0;i<=rings;i++){const a=Math.PI*i/rings,y=.85*Math.cos(a)+.9,w=.76*Math.sin(a);for(let j=0;j<sides;j++){let t=j*2*Math.PI/sides+(i%2?.13:0);vertices.push([x+w*Math.cos(t),y,z+w*Math.sin(t)]);}}
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;faces.push(a,b,c,b,d,c);}
  for(let i=0;i<faces.length;i+=3)tri(out,vertices[faces[i]],vertices[faces[i+1]],vertices[faces[i+2]],base,false,id);
 }
 if(environment){asset(out,'tree',-3,0,0,1.5,.4);asset(out,'rock',0,0,0,1.8,.4);asset(out,'grass',2.4,0,0,1.5,.4);}
 else ids.forEach((id,i)=>sample(id,((i%cols)-(Math.min(cols,ids.length)-1)/2)*step,Math.floor(i/cols)*7, sameColor&&id!=='emissive'&&id!=='weaponGlow'?[.53,.39,.33]:materials.material(id).baseColor));
 if(force2d||!prepare(v))return projectTriangles(ctx,v,[out]);
 const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)return false;composite(ctx,v);return true;
}

 init();
})();
