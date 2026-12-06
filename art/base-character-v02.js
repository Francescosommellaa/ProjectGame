/* V02: shared-topology, local anatomical morphs of the exact V01 review mesh.
   Static presentation only. Authoring profiles are independent of gameplay. */
(function(root){
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const band=(v,c,w)=>Math.exp(-(((v-c)/w)**2)); 
const mix=(a,b,t)=>a+(b-a)*t;
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
const toneBase=[181/255,119/255,84/255];
const cache=new Map();
// Each profile uses separate regional controls, rather than uniform scaling.
const anatomy=Object.freeze({
 A:{shoulder:1.00,waist:.94,hip:1.00,leg:1.00,arm:.98,chest:1.00,neck:1.00,head:1.00,jaw:1.00},
 B:{shoulder:.86,waist:.79,hip:1.13,leg:1.04,arm:.83,chest:.89,neck:.83,head:.94,jaw:.86}
});
const builds=Object.freeze({Snella:{upper:.91,waist:.91,hip:.93,limb:.87,depth:.91},Media:{upper:1,waist:1,hip:1,limb:1,depth:1},Muscolosa:{upper:1.11,waist:1.04,hip:1.04,limb:1.12,depth:1.10}});
const faces=Object.freeze({
 A:{jaw:1,cheek:1,temple:1,height:1,nose:1,lip:1,chin:0},
 B:{jaw:.83,cheek:.94,temple:.99,height:1.05,nose:.92,lip:.90,chin:.007},
 C:{jaw:1.16,cheek:1.06,temple:1.03,height:.98,nose:1.08,lip:1.04,chin:-.004},
 D:{jaw:.96,cheek:1.10,temple:1.03,height:.95,nose:.85,lip:1.12,chin:.010},
 E:{jaw:.91,cheek:1.04,temple:.94,height:1.07,nose:1.17,lip:.95,chin:-.008}
});
function bodyVertex(x,y,z,a,b){
 const ax=Math.abs(x),neck=smooth((y-1.48)/.12),torso=smooth((y-.76)/.19);
 const arm=smooth((ax-(.21+Math.max(0,1.35-y)*.16))/.10)*smooth((y-.68)/.16);
 const shoulders=band(y,1.38,.22),waist=band(y,1.05,.17),hips=band(y,.80,.18);
 let width=1+(a.shoulder*b.upper-1)*shoulders+(a.waist*b.waist-1)*waist+(a.hip*b.hip-1)*hips;
 const legBlend=1-smooth((y-.60)/.22);
 width=mix(width,1+(a.leg*b.limb-1)*.70,legBlend);
 // Keep wrist/hand positions continuous while adjusting arm width and forearm volume.
 const armWidth=1+(a.shoulder-1)*.70+(b.limb-1)*.45;
 width=mix(width,armWidth,arm*(1-neck));
 width=mix(width,a.neck,neck);
 let depth=1+(b.depth-1)*(.35+.65*torso)+(a.chest-1)*band(y,1.32,.23)*(1-arm);
 depth=mix(depth,a.arm*b.limb,arm*.8);depth=mix(depth,a.neck,neck);
 let nz=z*depth;
 if(a===anatomy.B){
  // Separate bust contour, waist taper and posterior hip volume; keep the mannequin non-explicit.
  const front=smooth((z-.018)/.10),back=smooth((-z-.018)/.10);
  nz+=.035*band(y,1.32,.105)*band(ax,.13,.11)*front*(1-arm);
  nz-=.019*band(y,.77,.15)*back*(1-arm);
 }
 // Align the head-neck seam on both body types.
 return [x*width,y,nz];
}
function headVertex(x,y,z,a,f){
 const center=1.775,low=band(y,1.635,.085),cheek=band(y,1.735,.075),temple=band(y,1.855,.09);
 const front=smooth((z-.02)/.095);
 const width=a.head*(1+(a.jaw*f.jaw-1)*low+(f.cheek-1)*cheek+(f.temple-1)*temple);
 return [x*width,center+(y-center)*(1+(f.height-1)*smooth((y-1.59)/.13))+f.chin*low*front,z*a.head];
}
function shapeFeature(name,x,y,z,look,f){
 const side=x<0?-1:1,ax=Math.abs(x),eye=name.startsWith('eye_')||name.startsWith('iris_')||name.startsWith('pupil_');
 if(eye){
  const k={Affilati:[1,.87,-.065],Mandorla:[1.06,1.05,0],Aperti:[.94,1.28,.04]}[look.eyes];
  x=side*(.066+(ax-.066)*k[0]);y=1.781+(y-1.781)*k[1]+(ax-.066)*k[2];
 }
 if(name.startsWith('brow_')){
  const k={Decise:[1.05,1.08,-.16],Dritte:[1,.80,0],Arcuate:[.94,1.08,.12]}[look.brows];
  x=side*(.066+(ax-.066)*k[0]);y=1.807+(y-1.807)*k[1]+(ax-.066)*k[2];
 }
 if(name==='nose'){x*=mix(.9,1.12,clamp((f.nose-.85)/.32));z=.111+(z-.111)*f.nose;}
 if(name==='lips'||name==='mouth_line'){x*=f.lip;y=1.69+(y-1.69)*mix(.88,1.18,clamp((f.lip-.9)/.22));}
 return [x,y,z];
}
function hairVertex(x,y,z,look){
 const low=smooth((1.90-y)/.15),back=smooth((.065-z)/.16),sides=smooth((Math.abs(x)-.085)/.065);
 switch(look.hair){
  case 'Rasati':return [x*.94,1.86+(y-1.86)*.56,z*.95];
  case 'Lunghi':return [x*(1+.09*low),y-.23*low*Math.max(back,sides),z-.025*low*back];
  case 'Raccolti':return [x*(1-.12*back*low),y+.025*back*low,z-.035*back*low];
  case 'Treccia':return [x*(1-.10*back*low),y-.08*back*low,z-.025*back*low];
  default:return [x,y,z];
 }
}
// Small authored cross sections add a distinct hair knot or plait. No primitive clothing or weapons.
function strand(name,sections,sides,color,look,a,f){
 const vertices=[],faces=[];
 for(const [x,y,z,rx,rz] of sections)for(let k=0;k<sides;k++){const t=k*Math.PI*2/sides;vertices.push(...headVertex(x+rx*Math.cos(t),y,z+rz*Math.sin(t),a,f));}
 for(let i=0;i<sections.length-1;i++)for(let k=0;k<sides;k++){const p=i*sides+k,q=i*sides+(k+1)%sides,r=p+sides,s=q+sides;faces.push(p,r,q,q,r,s);}
 for(let k=1;k<sides-1;k++){faces.push(0,k+1,k);const last=(sections.length-1)*sides;faces.push(last,last+k,last+k+1);}
 return {name,materialId:'hair',color,vertices,faces};
}
function kit(look,level,options){
 const a=anatomy[look.body]||anatomy.A,b=builds[look.build]||builds.Media,f=faces[look.face]||faces.A;
 const key=level+':'+JSON.stringify([look.body,look.build,look.face,look.hair,look.tone,look.hairColor,look.eyes,look.eyeColor,look.eyeGlow,look.brows,look.beard]);
 if(cache.has(key))return cache.get(key);
 const hairColor=rgb(options.hairColor[look.hairColor]),eyeColor=rgb(options.eyeColor[look.eyeColor]),parts=[];
 for(const p of root.ProjectGameBaseCharacterV01[level]){
  let materialId=p.materialId,color=p.color;
  if(materialId==='skin')color=p.color.map((v,i)=>clamp(v*look.tone[i]/toneBase[i]));
  if(materialId==='hair')color=hairColor.map((v,i)=>clamp(v*p.color[i]/([46,36,39][i]/255)));
  if(p.name.startsWith('iris_')){color=eyeColor;if(look.eyeGlow==='Lieve')materialId='emissive';}
  const vertices=[];
  for(let i=0;i<p.vertices.length;i+=3){
   let [x,y,z]=p.vertices.slice(i,i+3);
   if(p.name==='base_body'){const q=bodyVertex(x,y,z,a,b);const blend=smooth((y-1.55)/.12),h=headVertex(x,y,z,a,f);vertices.push(...q.map((v,j)=>mix(v,h[j],blend)));}
   else{if(p.name==='hair_cap')[x,y,z]=hairVertex(x,y,z,look);else [x,y,z]=shapeFeature(p.name,x,y,z,look,f);vertices.push(...headVertex(x,y,z,a,f));}
  }
  parts.push({...p,materialId,color,vertices});
 }
 if(look.hair==='Raccolti')parts.push(strand('hair_knot',[[0,1.91,-.135,.038,.030],[0,1.94,-.171,.060,.045],[0,1.98,-.166,.045,.036],[0,2.00,-.15,.011,.014]],8,hairColor,look,a,f));
 if(look.hair==='Treccia')parts.push(strand('hair_plait',[[0,1.86,-.14,.033,.024],[.015,1.81,-.16,.031,.029],[-.008,1.75,-.175,.028,.026],[.008,1.69,-.177,.027,.023],[-.005,1.63,-.17,.023,.020],[.005,1.57,-.16,.016,.015],[0,1.54,-.15,.008,.009]],6,hairColor,look,a,f));
 if(look.beard!=='Nessuna'){
  // Small facial hair patch attached to the chin surface; no additional stats.
  const x=look.beard==='Corta'?.081:.040;
  const verts=[[-x,1.70,.088],[-x*.8,1.65,.094],[0,1.625,.084],[x*.8,1.65,.094],[x,1.70,.088],[0,1.675,.113]].flatMap(v=>headVertex(...v,a,f));
  parts.push({name:'beard_chin',materialId:'hair',color:hairColor,vertices:verts,faces:[0,1,5,1,2,5,2,3,5,3,4,5]});
 }
 if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,parts);return parts;
}
root.ProjectGameBaseCharacterV02=Object.freeze({kit,anatomy,builds,faces});
})(globalThis);
