/* ProjectGame 3D presentation adapter. Simulation stays in the original 2D coordinates. */
(function(){
'use strict';
const api={state:'loading',error:null,ground,actors,item};window.ProjectGame3D=api;
const canvas=document.createElement('canvas'), tilt=.88, rise=Math.sqrt(1-tilt*tilt);
let gl,program,staticBuffer,dynamicBuffer,loc,mesh,groundKey='',groundCount=0;
function fail(e){api.state='fallback';api.error=String(e);console.warn('ProjectGame 3D fallback:',e);}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});
async function init(){
 try{
  gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:true,depth:true});
  if(!gl||!window.PROJECTGAME_MESH_PACK||!window.DecompressionStream)throw Error('WebGL or mesh decoder unavailable');
  const bytes=Uint8Array.from(atob(window.PROJECTGAME_MESH_PACK),c=>c.charCodeAt(0));
  const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).json();
  mesh=Object.fromEntries(Object.entries(decoded).map(([key,parts])=>[key,parts.map(([name,color,vertices,faces])=>({name,color:color.map(v=>v/255),vertices:vertices.map(v=>v/1000),faces}))]));
  for(const name of ['character_base','armor_knight','sword','dagger','bow','shield','tree','rock','grass'])if(!mesh[name]?.length)throw Error('Missing '+name);
  const vs='attribute vec3 aPos;attribute vec3 aColor;attribute vec3 aNormal;uniform vec4 uView;uniform vec2 uCam;uniform vec2 uPitch;varying vec3 vColor;void main(){float x=uView.x*.5+(aPos.x-uCam.x)*uView.z;float y=uView.w+((aPos.z-uCam.y)*uPitch.x-aPos.y*uPitch.y)*uView.z;gl_Position=vec4(x/uView.x*2.-1.,1.-y/uView.y*2.,-(aPos.z*uPitch.y+aPos.y*uPitch.x)/2048.,1.);float d=max(0.,dot(normalize(aNormal),normalize(vec3(-.6,.9,-.45))));vColor=aColor*(.70+.30*d)+vec3(.035,.025,.008)*d;}';
  const fs='precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.);}';
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  loc={pos:gl.getAttribLocation(program,'aPos'),color:gl.getAttribLocation(program,'aColor'),normal:gl.getAttribLocation(program,'aNormal'),view:gl.getUniformLocation(program,'uView'),cam:gl.getUniformLocation(program,'uCam'),pitch:gl.getUniformLocation(program,'uPitch')};staticBuffer=gl.createBuffer();dynamicBuffer=gl.createBuffer();api.state='ready';
 }catch(e){fail(e);}
}
function tri(out,a,b,c,color){const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);if(l<1e-8)return;n=n.map(v=>v/l);for(const p of [a,b,c])out.push(...p,...color,...n);}
function asset(out,key,x,y,z,s,heading=0,tint=null,local=[0,0,0],pitch=0,deform=null){
 const sn=Math.sin(heading),cs=Math.cos(heading),sp=Math.sin(pitch),cp=Math.cos(pitch);
 for(const p of mesh[key]){const color=typeof tint==='function'?(tint(p.name,p.color)||p.color):tint&&/^(cuirass|shield_face)$/.test(p.name)?tint:p.color;const v=p.vertices,pts=[];
  for(let i=0;i<v.length;i+=3){const [px,py,pz]=deform?deform([v[i],v[i+1],v[i+2]],p.name):[v[i]+local[0],v[i+1]*cp-v[i+2]*sp+local[1],v[i+1]*sp+v[i+2]*cp+local[2]];pts.push([x+s*(px*cs+pz*sn),y+s*py,z+s*(-px*sn+pz*cs)]);}
  for(let i=0;i<p.faces.length;i+=3)tri(out,pts[p.faces[i]],pts[p.faces[i+1]],pts[p.faces[i+2]],color);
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

// Rigid-part hierarchical rig; no simulation writes. Coordinates in model units.
const saturate=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=x=>{x=saturate(x);return x*x*(3-2*x);};
function rotatePoint(p,rx=0,ry=0,rz=0){let [x,y,z]=p,c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ry);s=Math.sin(ry);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(rz);s=Math.sin(rz);return [x*c-y*s,x*s+y*c,z];}
function joint(p,pivot,angles){return rotatePoint(p.map((x,i)=>x-pivot[i]),...angles).map((x,i)=>x+pivot[i]);}
function makePose(a,time){
 const speed=saturate(Math.hypot(a.vx||0,(a.vy||0)*.88)/125),phase=(a.step||0)*2;
 const rel=(a.moveAngle??a.angle)-a.angle,walk=Math.sin(phase)*speed;
 const charge=a.attacking?smooth(a.attackProgress):0, recovery=a.recovering?saturate(a.recoveryProgress):1;
 const swing=a.attacking?Math.max(0,(charge-.72)/.28):a.recovering?1-smooth(recovery):0;
 const wind=a.attacking?Math.sin(charge*Math.PI):0;
 const dash=!!a.dashing,hit=saturate((a.flash||0)/.15),profile=window.ProjectGameArt.weapon(a.weapon),bow=profile.pose==='ranged',sword=profile.pose==='heavy';
 const torso=[dash?-.25:hit*.11-speed*.045,bow?-.25*wind:(-.40*wind+.40*swing)*(sword?1:.75),-.07*Math.sin(rel)*speed];
 const bob=dash?.025:Math.abs(walk)*.025+(1-speed)*Math.sin(time*2.7)*.012;
 const limb={};
 for(const [side,sign] of [['L',-1],['R',1]]){
  const gait=walk*sign,leg=[dash?sign*.38:gait*.50*Math.cos(rel),0,gait*.28*Math.sin(rel)];
  const active=bow?side==='L':profile.hands.includes(side);
  const arm=[dash?-.65:-gait*.42+ (active?(-.65*wind-1.10*swing):0)+(bow&&active?-.70:0),active&&!bow?sign*(.55*wind-.65*swing):0,sign*(.09+(active?.22*wind+.35*swing:0))];
  limb[side]={leg,arm};
 }
 function part(p,name){const m=name.match(/_([LR])$/);if(m){const side=m[1],sign=side==='L'?-1:1,j=limb[side];if(/^(leg|boot|greave)_/.test(name))return joint(p,[sign*.17,.86,0],j.leg);if(/^(arm|hand|bracer|pauldron)_/.test(name))p=joint(p,[sign*.33,1.43,0],j.arm);}
  return joint(p,[0,.88,0],torso).map((v,i)=>i===1?v+bob:v);
 }
 function socket(p,side,weapon){const sign=side==='L'?-1:1;const local=rotatePoint(p,weapon==='bow'?0:Math.PI*.40,weapon==='bow'?Math.PI/2:sign*.18,0);return part([local[0]+sign*.45,local[1]+.92,local[2]+.03],'hand_'+side);}
 return {part,socket};
}

function actors(ctx,v,list){try{if(!prepare(v))return false;const out=[];for(const a of list){if(a.dead)continue;const heading=Math.PI/2-a.angle,s=a.radius*2.7,tint=a.appearance?.tint||(a.ally?[.28,.45,.58]:[.63,.32,.28]);const y=0;
 const pose=makePose(a,v.time||0);
 const look=a.appearance;
 const bodyPart=(p,name)=>{if(!look)return pose.part(p,name);let [x,y,z]=p;const width=(look.build==='Muscolosa'?1.09:look.build==='Snella'?.92:1)*(look.body==='B'?.94:1);if(/head|face|hair/i.test(name)){if(look.face==='B')x*=.94;else if(look.face==='C')z*=1.08;if(/hair/i.test(name)){if(look.hair==='Rasati')y=1.61+(y-1.61)*.16;if(look.hair==='Lunghi'&&y<1.78)y-=.12;}}else{x*=width;}return pose.part([x,y,z],name);};
 const bodyColor=look?((name,original)=>/head|face|hand|skin|neck/i.test(name)&&!/hair|eye|brow/i.test(name)?look.tone:original):null;
 asset(out,'character_base',a.x,y,a.y,s,heading,bodyColor,[0,0,0],0,bodyPart);
 asset(out,'armor_knight',a.x,y,a.y,s,heading,a.flash?[1,.86,.61]:tint,[0,0,0],0,bodyPart);
 const profile=window.ProjectGameArt.weapon(a.weapon);
 const weapon=profile.mesh;
 if(!mesh[weapon])throw Error('Missing registered weapon mesh: '+weapon);
 for(const side of profile.hands){
  asset(out,weapon,a.x,y,a.y,s,heading,look?.weaponTint?((name,original)=>/grip|handle|string|leather/i.test(name)?original:look.weaponTint):null,[0,0,0],0,p=>pose.socket(p,side,profile.pose==='ranged'?'bow':'blade'));
 }

 }
 const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)throw Error('actor draw failed');composite(ctx,v);return true;}catch(e){fail(e);return false;}}
function item(ctx,v,id,tint){try{
 const profile=window.ProjectGameArt.weapon(id),name=profile.mesh;if(!mesh?.[name])return false;
 const out=[];asset(out,name,0,0,0,1,.28,tint?((part,original)=>/grip|handle|string|leather/i.test(part)?original:tint):null,[0,0,0],.25);
 if(!out.length)return false;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const rise=Math.sqrt(1-.32*.32);
 for(let i=0;i<out.length;i+=9){const x=out[i],y=out[i+2]*.32-out[i+1]*rise;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 const scale=Math.min(v.stage.w*.73/Math.max(.1,maxX-minX),v.stage.h*.77/Math.max(.1,maxY-minY));
 const view={...v,portrait:true,scale,cam:{x:(minX+maxX)/2,y:0},centerY:v.stage.h/2-(minY+maxY)/2*scale};
 if(!prepare(view))return false;
 const data=new Float32Array(out);gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/9);if(gl.getError()!==gl.NO_ERROR)return false;composite(ctx,view);return true;
 }catch(e){return false;}}
 init();
})();
