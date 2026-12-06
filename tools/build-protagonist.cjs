#!/usr/bin/env node
/* Authoring generator for the protagonist asset (art/protagonist.js).
   Indexed, faceted geometry in the shared bind pose. No runtime tessellation.

   Quality tiers (founder direction, 6 December 2026):
   - master:   close-up hub / creator / armory presentation, layered outfit, authored plates.
   - gameplay: same rig, outfit and silhouette with fewer authored modules and rings.
   - compact:  legacy compatibility kit, kept inside the <1800 body-triangle gate.

   Run: node tools/build-protagonist.cjs */
'use strict';
const fs=require('fs'),path=require('path');

const round=v=>Math.round(v*1000)/1000;

// ---------- primitives ----------
function ring(y,hw,hd,n,cx=0,cz=0){
 const pts=[];for(let i=0;i<n;i++){const a=Math.PI*2*i/n+Math.PI/n;pts.push([cx+Math.cos(a)*hw,y,cz+Math.sin(a)*hd]);}
 return pts;
}
function loft(rings,{capTop=true,capBottom=true}={}){
 const n=rings[0].length,verts=[],faces=[];
 for(const r of rings)for(const p of r)verts.push(p);
 const id=(r,i)=>r*n+(i%n);
 for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++)faces.push(id(r,i),id(r,i+1),id(r+1,i+1),id(r,i),id(r+1,i+1),id(r+1,i));
 const cap=(r,flip)=>{
  const c=rings[r].reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n,s[2]+p[2]/n],[0,0,0]);
  const base=verts.length;verts.push(c);
  for(let i=0;i<n;i++){const a=id(r,i),b=id(r,i+1);if(flip)faces.push(base,b,a);else faces.push(base,a,b);}
 };
 if(capBottom)cap(0,false);
 if(capTop)cap(rings.length-1,true);
 return {verts,faces};
}
function box(cx,cy,cz,sx,sy,sz,rot=0){
 const hx=sx/2,hy=sy/2,hz=sz/2,c=Math.cos(rot),s=Math.sin(rot);
 const pts=[[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]]
  .map(([x,y,z])=>[cx+x*c-z*s,cy+y,cz+x*s+z*c]);
 return {verts:pts,faces:[0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]};
}
// Extruded planar polygon in XY, thickness along Z, optional yaw/placement.
function poly(points,thickness,{z=0,rotY=0,tx=0,ty=0,tz=0}={}){
 const c=Math.cos(rotY),s=Math.sin(rotY),h=thickness/2,verts=[],faces=[];
 const place=([x,y,dz])=>[tx+x*c-dz*s,ty+y,tz+x*s+dz*c];
 for(const [x,y] of points)verts.push(place([x,y,h]));
 for(const [x,y] of points)verts.push(place([x,y,-h]));
 const n=points.length;
 for(let i=1;i<n-1;i++)faces.push(0,i,i+1);
 for(let i=1;i<n-1;i++)faces.push(n,n+i+1,n+i);
 for(let i=0;i<n;i++){const j=(i+1)%n;faces.push(i,j,n+j,i,n+j,n+i);}
 return {verts,faces};
}
function ribbon(points,width,thickness){
 const verts=[],faces=[],w=width/2,t=thickness/2;
 for(let i=0;i<points.length;i++){
  const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=Math.hypot(dx,dy)||1;
  const sx=-dy/l*w,sy=dx/l*w;
  for(const [oz] of [[-t],[t]]){
   const z=points[i][2]+oz;
   verts.push([points[i][0]-sx,points[i][1]-sy,z],[points[i][0]+sx,points[i][1]+sy,z]);
  }
 }
 for(let i=0;i<points.length-1;i++){
  const q=i*4;faces.push(q,q+1,q+5,q,q+5,q+4);          // front
  faces.push(q+2,q+6,q+7,q+2,q+7,q+3);                  // back
  faces.push(q,q+4,q+6,q,q+6,q+2);                      // left rim
  faces.push(q+1,q+3,q+7,q+1,q+7,q+5);                  // right rim
 }
 faces.push(0,2,3,0,3,1);
 const q=(points.length-1)*4;faces.push(q,q+1,q+3,q,q+3,q+2);
 return {verts,faces};
}
function mirrored(part){return {verts:part.verts.map(([x,y,z])=>[-x,y,z]),faces:part.faces.slice()};}
// Consistent outward winding: robust for star-shaped authored parts.
function outward(part){
 const {verts,faces}=part,n=verts.length;
 const c=verts.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n,s[2]+p[2]/n],[0,0,0]);
 for(let i=0;i<faces.length;i+=3){
  const a=verts[faces[i]],b=verts[faces[i+1]],d=verts[faces[i+2]];
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
  const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
  const m=[(a[0]+b[0]+d[0])/3-c[0],(a[1]+b[1]+d[1])/3-c[1],(a[2]+b[2]+d[2])/3-c[2]];
  if(nx*m[0]+ny*m[1]+nz*m[2]<0){const t=faces[i+1];faces[i+1]=faces[i+2];faces[i+2]=t;}
 }
 return part;
}

// ---------- profile helpers (LOD authoring) ----------
const lerp=(a,b,t)=>a+(b-a)*t;
// Resample control rows (any arity) without changing their endpoints.
function profile(points,steps){
 const out=[];
 for(let i=0;i<steps;i++){
  const t=i/(steps-1)*(points.length-1);
  const k=Math.min(points.length-2,Math.floor(t)),f=t-k;
  out.push(points[k].map((v,q)=>lerp(v,points[k+1][q],f)));
 }
 return out;
}
function ringAt(r,n,cx=0,cz=0,k=1){
 const [y,hw,hd]=r;
 return Array.from({length:n},(_,i)=>{const a=Math.PI*2*i/n+Math.PI/n;return [cx+Math.cos(a)*hw*k,y,cz+Math.sin(a)*hd*k];});
}
// Open arc shell row: front of the body is +Z (angle PI/2).
function arcAt(r,a0,a1,n,k=1){
 const [y,hw,hd]=r;
 return Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [Math.cos(a)*hw*k,y,Math.sin(a)*hd*k];});
}
// Open quad sheet from rows of equal length (single authored layer).
function band(rows){
 const verts=[],faces=[],cols=rows[0].length;
 for(const r of rows)for(const p of r)verts.push(p);
 for(let r=0;r<rows.length-1;r++)for(let i=0;i<cols-1;i++){
  const a=r*cols+i,b=a+1,c=a+cols+1,d=a+cols;
  faces.push(a,b,c,a,c,d);
 }
 return {verts,faces};
}
// Interpolated [halfWidth,halfDepth] of a vertical profile.
function dims(points){
 return y=>{
  if(y<=points[0][0])return [points[0][1],points[0][2]];
  for(let i=1;i<points.length;i++)if(y<=points[i][0]){
   const t=(y-points[i-1][0])/(points[i][0]-points[i-1][0]);
   return [lerp(points[i-1][1],points[i][1],t),lerp(points[i-1][2],points[i][2],t)];
  }
  const l=points[points.length-1];return [l[1],l[2]];
 };
}

// ---------- authored proportions ----------
// Shared bind pose landmarks (same pivots as the existing rig):
// shoulders ±.30,1.43 · elbows ±.39,1.20 · hips ±.16,.86 · knees ±.16,.49
const torsoPts=[[0.92,.142,.098],[1.00,.132,.096],[1.09,.140,.106],[1.18,.160,.120],[1.27,.185,.132],[1.35,.202,.140],[1.42,.212,.128],[1.475,.118,.082]];
const pelvisPts=[[0.70,.132,.090],[0.78,.158,.106],[0.86,.176,.120],[0.945,.170,.114]];
const armPts=[[1.455,.262,.064,.066],[1.36,.282,.060,.062],[1.26,.310,.053,.055],[1.19,.338,.046,.048]];
const forePts=[[1.19,.352,.046,.048],[1.07,.386,.041,.043],[0.945,.418,.034,.037]];
const handPts=[[0.945,.425,.040,.048],[0.875,.432,.042,.052],[0.815,.428,.037,.045]];
const legPts=[[0.905,.100,.076,.082],[0.78,.116,.072,.078],[0.64,.130,.064,.070],[0.505,.142,.058,.064]];
const lowerLegPts=[[0.505,.144,.056,.062],[0.36,.150,.050,.056],[0.215,.154,.044,.049]];
const bootPts=[[0.02,.156,.062,.125,.042],[0.06,.156,.062,.104,.022],[0.14,.154,.060,.076,.004],[0.205,.154,.055,.062,0]];
const neckPts=[[1.45,.058,.054],[1.585,.052,.048]];
const torsoDims=dims(torsoPts),pelvisDims=dims(pelvisPts);

// ---------- authored character ----------
function build(q){
 const S=q.sides,parts=[];
 const add=(name,material,tone,part)=>{const p=outward(part);parts.push({name,material,tone,verts:p.verts.map(v=>v.map(round)),faces:p.faces});};
 const steps=pts=>Math.max(2,Math.round((pts.length-1)*q.dense)+1);
 const limbN=Math.max(6,S-2);
 // Garment shells sit just outside the body's own chord plane so they never clip.
 const off=1+1.2*(1-Math.cos(Math.PI/S))+.012;

 // Torso: shoulder shelf, chest plane, narrow waist.
 add('torso','cloth',1,loft(profile(torsoPts,steps(torsoPts)).map(r=>ringAt(r,S))));

 const pelvis=profile(pelvisPts,steps(pelvisPts));
 add('pelvis','dark',1,loft(pelvis.map(r=>ringAt(r,S))));

 add('neck','skin',1,loft(profile(neckPts,steps(neckPts)).map(r=>ringAt(r,limbN))));

 // Arms: dark sleeve to the elbow, bare forearm, gloved hand.
 const armRows=profile(armPts,steps(armPts));
 add('arm_upper_R','cloth',0.86,loft(armRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1]))));
 add('arm_upper_L','cloth',0.86,mirrored(loft(armRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1])))));
 const foreRows=profile(forePts,steps(forePts));
 add('arm_lower_R','skin',1,loft(foreRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1]))));
 add('arm_lower_L','skin',1,mirrored(loft(foreRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1])))));
 const handRows=profile(handPts,steps(handPts));
 const handR=loft(handRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1],0.004)));
 add('hand_R','leather',1,handR);
 add('hand_L','leather',1,mirrored(handR));
 const thumbR={verts:[[0.378,0.925,0.030],[0.374,0.875,0.052],[0.400,0.865,0.062],[0.408,0.918,0.040]],faces:[0,1,2,0,2,3,0,3,1,1,3,2]};
 add('hand_R','leather',0.86,thumbR);
 add('hand_L','leather',0.86,mirrored(thumbR));

 // Legs: fitted trousers, boot with forward toe.
 const legRows=profile(legPts,steps(legPts));
 const upperLegR=loft(legRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1])));
 add('leg_upper_R','dark',1,upperLegR);
 add('leg_upper_L','dark',1,mirrored(upperLegR));
 const lowerRows=profile(lowerLegPts,steps(lowerLegPts));
 const lowerLegR=loft(lowerRows.map(r=>ringAt([r[0],r[2],r[3]],limbN,r[1])));
 add('leg_lower_R','dark',0.94,lowerLegR);
 add('leg_lower_L','dark',0.94,mirrored(lowerLegR));
 const bootRows=profile(bootPts,steps(bootPts));
 const bootR=loft(bootRows.map(r=>ring(r[0],r[2],r[3],limbN,r[1],r[4])));
 add('boot_R','leather',0.92,bootR);
 add('boot_L','leather',0.92,mirrored(bootR));

 // Coat: back panel and swinging tails. The chest is the authored leather jerkin,
 // so the old full-front coat panels are gone (they hid the harness).
 const coatBack=[[.196,1.35],[-.196,1.35],[-.206,1.02],[-.148,.78],[.148,.78],[.206,1.02]];
 if(!q.lite)add('collar','dark',.82,poly(coatBack,0.020,{z:-.138,rotY:0}));

 const tailR=[[.028,.95],[.198,.94],[.232,.62],[.160,.38],[.050,.44]];
 add('coat_R','cloth',1,poly(tailR,0.018,{z:-.176,rotY:.10}));
 add('coat_L','cloth',1,poly(tailR.map(([x,y])=>[-x,y]),0.018,{z:-.176,rotY:-.10}));

 // High mantle collar behind the head.
 if(!q.lite){
  add('collar','dark',.72,poly([[.020,1.40],[.120,1.42],[.150,1.64],[.045,1.61]],0.016,{z:-.095,rotY:.18}));
  add('collar','dark',.72,poly([[-.020,1.40],[-.120,1.42],[-.150,1.64],[-.045,1.61]],0.016,{z:-.095,rotY:-.18}));
 }

 // Belt, sash and buckle.
 add('belt','leather',1,loft([ring(.918,.176,.126,S),ring(.962,.178,.129,S)]));
 if(!q.lite)add('belt','accent',.92,loft([ring(.848,.168,.121,S),ring(.916,.176,.126,S)]));
 add('buckle','metal',1,box(0,.940,.138,.052,.046,.020));
 add('buckle','trim',.9,box(0,.940,.150,.030,.026,.010));
 if(!q.lite)add('sash','accent',1,poly([[-.170,.905],[-.228,.900],[-.238,.590],[-.180,.556],[-.162,.644]],0.014,{z:.058,rotY:-.12}));
 // Compact keeps the skirt silhouette with a minimal four-panel ring (16 triangles).
 if(q.lite)for(const [a0,a1,tip] of [[.12,1.36,.700],[1.79,3.03,.660],[3.29,4.55,.706],[4.81,6.16,.676]])
  add('pelvis','accent',.94,band([[.952,1.02],[tip,1.20]].map(([y,k])=>arcAt([y,.176,.124],a0,a1,2,k))));

 // Shoulder guards, bracers, greaves, boot cuffs, knee plates.
 const pauldronR=loft([[1.318,.258,.098,.090],[1.392,.258,.104,.096],[1.462,.254,.080,.076]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)));
 add('pauldron_R','cloth',1.14,pauldronR);
 add('pauldron_L','cloth',1.14,mirrored(pauldronR));
 if(!q.lite){
  add('pauldron_R','metal',.92,loft([[1.304,.258,.101,.092],[1.326,.258,.106,.096]].map(([y,x,w,d])=>ring(y,w,d,limbN,x))));
  add('pauldron_L','metal',.92,mirrored(loft([[1.304,.258,.101,.092],[1.326,.258,.106,.096]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)))));
 }

 const bracerR=loft([[1.175,.362,.052,.054],[1.040,.392,.044,.046]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)));
 add('bracer_R','leather',1.18,bracerR);
 add('bracer_L','leather',1.18,mirrored(bracerR));
 if(!q.lite){
  add('bracer_R','metal',.98,loft([[1.062,.389,.047,.049],[1.082,.387,.048,.050]].map(([y,x,w,d])=>ring(y,w,d,limbN,x))));
  add('bracer_L','metal',.98,mirrored(loft([[1.062,.389,.047,.049],[1.082,.387,.048,.050]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)))));
 }

 const greaveR=loft([[0.44,.152,.052,.056],[0.30,.154,.048,.052],[0.225,.154,.045,.049]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)));
 add('greave_R','metal',.74,greaveR);
 add('greave_L','metal',.74,mirrored(greaveR));
 if(!q.lite){
  add('boot_R','trim',.9,loft([[0.205,.152,.057,.062],[0.252,.152,.060,.065]].map(([y,x,w,d])=>ring(y,w,d,limbN,x))));
  add('boot_L','trim',.9,mirrored(loft([[0.205,.152,.057,.062],[0.252,.152,.060,.065]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)))));
 }

 // ---- layered outfit: gameplay derives from the same authored pieces ----
 if(q.mid){
  const cs=Math.max(5,Math.round(S*.68)),tone=i=>[1.02,.96,.9][i%3];

  // Leather chest jerkin with a V opening, hugging the torso surface.
  const chestSpec=[[1.443,.56,2.58],[1.392,.50,2.64],[1.325,.42,2.72],[1.250,.37,2.77],[1.175,.34,2.80],[1.105,.36,2.78]];
  const chestRows=chestSpec.map(([y,a0,a1])=>{const [hw,hd]=torsoDims(y);return arcAt([y,hw,hd],a0,a1,cs,off);});
  add('torso','leather',1.2,band(chestRows));
  // Inner collar edge of the jerkin, slightly proud of the chest plate.
  if(q.detail)add('torso','leather',1.16,band(chestRows.slice(0,2).map((row,i)=>row.map(([x,y,z])=>[x,y+i*.004,z*1.012]))));

  // Crimson waist wrap under the jerkin.
  add('torso','accent',.88,loft([1.205,1.135,1.065].map(y=>{const [hw,hd]=torsoDims(y);return ringAt([y,hw,hd],S,0,0,off);}),{capTop:false,capBottom:false}));

  // Standing collar behind the head: open at the front so the jaw stays readable.
  const collarRows=[[1.442,.104,.092],[1.492,.112,.099],[1.534,.124,.110]].map(([y,hw,hd],i)=>arcAt([y,hw,hd],Math.PI*1.03,Math.PI*1.03+Math.PI*.94,Math.max(5,Math.round(S*.62)),1+i*.01));
  add('collar','dark',.8,band(collarRows));

  // Short ragged mantle over the shoulders.
  const ms=Math.max(4,Math.round(S*.55));
  const mantleRows=[[1.452,.210,.131],[1.382,.222,.141],[1.308,.234,.149],[1.238,.240,.153]]
   .map((r,i)=>arcAt(r,Math.PI*1.62,Math.PI*1.38+Math.PI*2,ms,1.02+i*.008).map(([x,,z],j)=>[x,i===3?1.238-(j%2?.042:0):r[0],z]));
  add('collar','accent',.82,band(mantleRows));

  // Ragged skirt: four panels with slits at the front, sides and back.
  const skirtSpec=[[0.12,1.36,.700,.98],[1.79,3.03,.660,.88],[3.29,4.55,.706,.93],[4.81,6.16,.676,.86]];
  for(const [a0,a1,tip,dark] of skirtSpec){
   const seg=Math.max(3,Math.round(S*.34));
   const rows=[[.952,1.02],[.884,1.10],[.800,1.18],[tip,1.26]];
   const panel=rows.map(([y,k],i)=>arcAt([y,.176,.124],a0,a1,seg,k).map(([x,,z],j)=>[x,i===rows.length-1?y-(j%2?.024:0):y,z]));
   add('pelvis','accent',dark,band(panel));
   add('pelvis','cloth',.82,band(panel.slice(2)));
  }
  if(q.detail){
   // Leather hip layer over the skirt top.
   const hip=[[.958,1.04],[.912,1.10],[.866,1.14]];
   add('pelvis','leather',.9,band(hip.map(([y,k])=>arcAt([y,.176,.124],0.06,6.22,Math.max(8,S),k).map(([x,,z],j)=>[x,y-(j%3===0?.006:0),z]))));
  }

  // Thigh straps with buckles.
  for(const [y,x,hw,hd] of [[.80,.115,.079,.085],[.715,.121,.077,.083]]){
   const strap=loft([ringAt([y,hw,hd],limbN,x),ringAt([y+.016,hw,hd],limbN,x)]);
   add('leg_upper_R','leather',1.1,strap);
   add('leg_upper_L','leather',1.1,mirrored(strap));
  }

  // Knee and shin plates.
  add('greave_R','metal',.82,poly([[.104,.552],[.216,.552],[.208,.458],[.112,.458]],.018,{z:.058,rotY:.04}));
  add('greave_L','metal',.82,mirrored(poly([[.104,.552],[.216,.552],[.208,.458],[.112,.458]],.018,{z:.058,rotY:.04})));
  add('greave_R','metal',.8,poly([[.118,.44],[.202,.44],[.198,.30],[.122,.30]],.012,{z:.064}));
  add('greave_L','metal',.8,mirrored(poly([[.118,.44],[.202,.44],[.198,.30],[.122,.30]],.012,{z:.064})));

  // Boot straps and toe caps.
  for(const y of [.168,.086]){
   add('boot_R','leather',1.02,loft([ringAt([y,.066,.098],limbN,.155,.020),ringAt([y+.018,.066,.098],limbN,.155,.020)]));
   add('boot_L','leather',1.02,mirrored(loft([ringAt([y,.066,.098],limbN,.155,.020),ringAt([y+.018,.066,.098],limbN,.155,.020)])));
  }
  add('boot_R','metal',.86,box(.156,.052,.120,.082,.048,.098));
  add('boot_L','metal',.86,box(-.156,.052,.120,.082,.048,.098));

  // Bracer straps and glove guards.
  for(const y of [1.105,1.010]){
   add('bracer_R','leather',.92,loft([ringAt([y,.052,.054],limbN,.379),ringAt([y+.016,.052,.054],limbN,.379)]));
   add('bracer_L','leather',.92,mirrored(loft([ringAt([y,.052,.054],limbN,.379),ringAt([y+.016,.052,.054],limbN,.379)])));
  }
  add('hand_R','metal',.9,box(.433,.905,.050,.044,.052,.022));
  add('hand_L','metal',.9,box(-.433,.905,.050,.044,.052,.022));

  // Hanging pauldron plate and belt pouch.
  add('pauldron_R','leather',.94,loft([[1.318,.258,.108,.096],[1.284,.262,.098,.086]].map(([y,x,w,d])=>ring(y,w,d,limbN,x))));
  add('pauldron_L','leather',.94,mirrored(loft([[1.318,.258,.108,.096],[1.284,.262,.098,.086]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)))));
  add('belt','leather',.9,box(.170,.866,.050,.086,.104,.062,.26));
  add('belt','trim',1.0,box(.170,.908,.050,.028,.020,.058,.26));
 }

 // Master-only authored fastenings, trims and folds.
 if(q.detail){
  add('chest_strap','leather',1.15,ribbon([[-.176,1.385,.152],[-.066,1.30,.166],[.066,1.19,.160],[.166,1.085,.146]],.030,.012));
  add('chest_strap','leather',.95,ribbon([[.176,1.385,.152],[.062,1.29,.168],[.010,1.160,.158]],.024,.010));
  add('chest_strap','trim',1.12,ribbon([[-.150,1.352,.158],[-.070,1.286,.172],[.010,1.210,.172],[.098,1.128,.162]],.010,.008));
  add('buckle','metal',1.1,box(-.018,1.245,.166,.042,.034,.014));
  add('buckle','metal',1.0,box(.104,1.140,.160,.032,.026,.012));
  add('clasp','metal',1.2,box(0,1.468,-.062,.062,.026,.026));
  add('clasp','metal',1.05,box(0,1.240,.182,.026,.026,.012));
  add('collar','trim',1.1,ribbon([[-.140,1.622,-.098],[-.070,1.642,-.104],[0,1.646,-.106],[.070,1.642,-.104],[.140,1.622,-.098]],.014,.010));
  add('hand_R','metal',1.15,box(.432,.895,.062,.036,.030,.012));
  add('hand_L','metal',1.15,box(-.432,.895,.062,.036,.030,.012));
  add('greave_R','trim',1.1,box(.152,.36,.062,.030,.090,.012));
  add('greave_L','trim',1.1,box(-.152,.36,.062,.030,.090,.012));
  add('belt','metal',1.1,box(.132,.940,.132,.026,.022,.012));
  add('belt','metal',1.1,box(-.132,.940,.132,.026,.022,.012));
  add('belt','leather',.94,box(-.158,.872,.046,.062,.078,.050,-.30));
  add('belt','leather',1.06,poly([[-.060,.918],[-.022,.918],[-.034,.800],[-.066,.812]],.014,{z:.148}));
  add('pauldron_R','metal',1.0,loft([[1.452,.250,.080,.076],[1.464,.247,.074,.070]].map(([y,x,w,d])=>ring(y,w,d,limbN,x))));
  add('pauldron_L','metal',1.0,mirrored(loft([[1.452,.250,.080,.076],[1.464,.247,.074,.070]].map(([y,x,w,d])=>ring(y,w,d,limbN,x)))));
  add('bracer_R','trim',1.1,box(.372,1.140,.040,.026,.060,.012));
  add('bracer_L','trim',1.1,box(-.372,1.140,.040,.026,.060,.012));
  add('boot_R','leather',1.0,box(.156,.075,.168,.076,.030,.060));
  add('boot_L','leather',1.0,box(-.156,.075,.168,.076,.030,.060));
  add('sash','accent',1.08,poly([[-.226,.590],[-.238,.556],[-.196,.470],[-.176,.520]],0.012,{z:.060,rotY:-.12}));
 } else if(q.mid){
  add('chest_strap','leather',1.15,ribbon([[-.200,1.380,.164],[.000,1.240,.176],[.185,1.080,.152]],.030,.012));
  add('buckle','metal',1.1,box(-.018,1.245,.166,.042,.034,.014));
  add('buckle','metal',1.0,box(.104,1.140,.160,.032,.026,.012));
 }
 return parts;
}

const tiers={
 compact:{sides:6,dense:1,detail:false,mid:false,lite:true},
 gameplay:{sides:10,dense:1.35,detail:false,mid:true,lite:false},
 master:{sides:16,dense:1.9,detail:true,mid:true,lite:false}
};
const kits={};
for(const [level,q] of Object.entries(tiers))kits[level]=build(q);
const count=k=>k.reduce((n,p)=>n+p.faces.length/3,0);
const bodyOnly={};for(const [level,parts] of Object.entries(kits))bodyOnly[level]=count(parts);

const out=`/* Protagonist asset — generated by tools/build-protagonist.cjs. Do not edit by hand.
   Indexed faceted geometry in the shared bind pose and rig pivots. No runtime tessellation.
   Authored detail grows per LOD; the compact kit keeps the legacy compatibility gate. */
(function(root){
'use strict';
const kits=${JSON.stringify(kits)};
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o)};
root.ProjectGameProtagonist=freeze({kits,triangles(level){return (kits[level]||[]).reduce((n,p)=>n+p.faces.length/3,0)}});
})(globalThis);
`;
fs.writeFileSync(path.join(__dirname,'../art/protagonist.js'),out);
console.log('protagonist parts/triangles per level:',Object.fromEntries(Object.entries(bodyOnly).map(([k,v])=>[k,`${kits[k].length} parts, ${v} tris`])));
console.log('budget check: compact<1800',bodyOnly.compact<1800,'| gameplay<=12000',bodyOnly.gameplay<=12000,'| master<=50000',bodyOnly.master<=50000);
