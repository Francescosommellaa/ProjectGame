/* Modular character geometry. All modules emit neutral rig-space triangles.
   To extend an asset, register a named builder and its catalog entry in style.js.
   No renderer, weapon or simulation changes are necessary. */
(function(root){
'use strict';
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
const shade=(c,f)=>c.map(v=>Math.max(0,Math.min(1,v*f)));
const faces={
 A:{rings:[[1.525,.055,.068,.012],[1.58,.115,.112,.005],[1.69,.162,.15,0],[1.77,.148,.145,-.008],[1.86,.12,.125,-.017],[1.89,.045,.06,-.025]],nose:.184},
 B:{rings:[[1.54,.043,.066,.015],[1.595,.094,.112,.014],[1.68,.145,.143,.005],[1.76,.153,.143,-.004],[1.86,.118,.123,-.017],[1.89,.045,.06,-.025]],nose:.171},
 C:{rings:[[1.52,.075,.075,.008],[1.59,.138,.119,.001],[1.68,.17,.155,-.005],[1.77,.16,.149,-.009],[1.85,.126,.127,-.017],[1.89,.05,.06,-.025]],nose:.198}
};
// Sample the actual faceted cross-section (not a sphere approximation). This
// makes facial decals follow all three face meshes, including narrower jaws.
function surface(rings,x,y){
 let a=rings[0],b=rings[rings.length-1];for(let i=1;i<rings.length;i++)if(y<=rings[i][0]){a=rings[i-1];b=rings[i];break;}
 const t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))),w=a[1]+(b[1]-a[1])*t,d=a[2]+(b[2]-a[2])*t,z=a[3]+(b[3]-a[3])*t;
 const u=Math.min(.999,Math.abs(x)/w);let p=[1,0];for(let k=1;k<=3;k++){const q=[Math.cos(k*Math.PI/6),Math.sin(k*Math.PI/6)];if(u>=q[0])return z+d*(p[1]+(q[1]-p[1])*(p[0]-u)/(p[0]-q[0]));p=q;}return z+d;
}
const eyes={
 Affilati:[[.035,1.694],[.105,1.704],[.110,1.720],[.039,1.713]],
 Mandorla:[[.032,1.704],[.052,1.720],[.085,1.724],[.110,1.710],[.090,1.694],[.054,1.690]],
 Aperti:[[.035,1.697],[.047,1.724],[.079,1.731],[.105,1.717],[.104,1.696],[.060,1.687]]
};
const brows={
 Decise:[[.023,1.737],[.116,1.756],[.121,1.769],[.026,1.750]],
 Dritte:[[.024,1.746],[.119,1.746],[.119,1.758],[.025,1.758]],
 Arcuate:[[.024,1.740],[.063,1.763],[.092,1.767],[.119,1.753],[.117,1.744],[.091,1.755],[.061,1.751],[.025,1.732]]
};
const hairStyles={
 Corti(g,h,l){
  g.loft('hair',h,[[1.76,0,-.035,.166,.13],[1.86,0,-.029,.174,.151],[1.93,0,-.033,.125,.11],[1.955,0,-.047,.042,.06]],10);
  g.wedge('hair',l,[[-.14,1.86,.052],[-.035,1.925,.11],[.09,1.89,.113],[.02,1.84,.151]],[-.047,1.975,-.015]);
  g.wedge('hair',h,[[-.145,1.86,.085],[-.073,1.91,.132],[-.045,1.84,.153]],[-.143,1.62,.075]);
  g.wedge('hair',l,[[.025,1.912,.104],[.105,1.875,.099],[.13,1.81,.12]],[.126,1.675,.127]);
  g.wedge('hair',h,[[.11,1.87,.04],[.17,1.80,.04],[.15,1.80,-.08]],[.13,1.62,.08]);
 },
 Lunghi(g,h,l){hairStyles.Corti(g,h,l);for(const s of [-1,1])g.wedge('hair',s===1?h:l,[[s*.12,1.83,-.06],[s*.173,1.78,-.03],[s*.12,1.77,-.155]],[s*.12,1.49,-.13]);g.wedge('hair',h,[[-.10,1.8,-.13],[.10,1.8,-.13],[0,1.85,-.20]],[.015,1.46,-.18]);},
 Rasati(g,h){g.loft('hair',h,[[1.79,0,-.018,.148,.123],[1.86,0,-.021,.128,.126],[1.902,0,-.021,.066,.087]],12);},
 Raccolti(g,h,l){
  g.loft('hair',h,[[1.77,0,-.04,.158,.121],[1.86,0,-.035,.173,.147],[1.93,0,-.06,.112,.109]],10);
  for(const s of [-1,1])g.wedge('hair',l,[[s*.15,1.82,.05],[s*.035,1.92,.1],[s*.08,1.94,-.07]],[s*.065,1.88,-.16]);
  g.loft('hair',h,[[1.79,0,-.16,.045,.045],[1.86,0,-.18,.095,.075],[1.94,0,-.17,.085,.068],[1.975,0,-.15,.045,.045]],8);
  g.loft('hair',rgb('a98b63'),[[1.83,0,-.15,.055,.047],[1.85,0,-.15,.058,.049]],8);
 },
 Treccia(g,h,l){
  g.loft('hair',h,[[1.77,0,-.04,.158,.12],[1.85,0,-.035,.173,.15],[1.92,0,-.03,.115,.11]],10);
  g.wedge('hair',l,[[-.14,1.86,.06],[.01,1.94,.09],[.10,1.85,.14]],[-.10,1.75,.14]);
  for(let i=0;i<5;i++){const y=1.79-i*.065,x=(i%2?.025:-.025),z=-.18-(i*.006);g.loft('hair',i%2?h:l,[[y-.048,x,z,.025,.025],[y,x,z,.060-i*.005,.052-i*.003],[y+.044,x,z,.024,.024]],6);}
  g.loft('hair',rgb('a98b63'),[[1.48,0,-.203,.034,.03],[1.51,0,-.203,.035,.031]],6);
 }
};
const beardStyles={
 Nessuna(){},
 Corta(g,put,h){for(const s of [-1,1])put('beard',shade(h,.82),[[s*.015,1.548],[s*.072,1.572],[s*.105,1.612],[s*.073,1.606],[s*.040,1.578]],.008);put('beard',h,[[-.054,1.57],[0,1.535],[.054,1.57],[.040,1.588],[-.040,1.588]],.012);},
 Pizzetto(g,put,h){put('beard',h,[[-.033,1.59],[.033,1.59],[.035,1.553],[0,1.531],[-.035,1.553]],.014);for(const s of [-1,1])put('beard',shade(h,.9),[[s*.006,1.627],[s*.049,1.621],[s*.04,1.612],[s*.008,1.617]],.009);}
};
function head(g,look,options){
 const f=faces[look.face],skin=look.tone,h=rgb(options.hairColor[look.hairColor]),l=shade(h,1.35),rings=f.rings;
 g.loft('head',skin,rings.map(([y,w,d,z])=>[y,0,z,w,d]),12);
 const put=(name,color,points,offset=.004,emissive=false)=>g.patch(name,color,points.map(([x,y])=>[x,y,surface(rings,x,y)+offset]),emissive);
 for(const s of [-1,1]){
  const ear=s*(rings[2][1]+.005);g.loft('ear',shade(skin,.86),[[1.62,ear,-.01,.018,.022],[1.69,ear,-.01,.024,.030],[1.73,ear,-.01,.018,.021]],6);
  put('cheek',shade(skin,.89),[[s*.036,1.648],[s*.12,1.66],[s*.091,1.602],[s*.042,1.58]],.003);
  const pts=eyes[look.eyes].map(([x,y])=>[x*s,y]);const mid=[s*.073,1.706];
  put('eye_socket',rgb('392b34'),pts.map(([x,y])=>[mid[0]+(x-mid[0])*1.14,mid[1]+(y-mid[1])*1.24]),.007);
  put('eye',rgb('aeb4ac'),pts,.012);
  const iris=rgb(options.eyeColor[look.eyeColor]),cx=s*.072;
  if(look.eyeGlow==='Lieve')put('eye',shade(iris,1.12),pts.map(([x,y])=>[cx+(x-cx)*.83,1.706+(y-1.706)*.85]),.017,true);
  else {put('eye',iris,[[cx-.016,1.697],[cx-.013,1.717],[cx+.013,1.717],[cx+.016,1.697]],.018);put('eye',rgb('282733'),[[cx-.006,1.699],[cx-.005,1.716],[cx+.005,1.716],[cx+.006,1.699]],.021);}
  put('brow',h,brows[look.brows].map(([x,y])=>[s*x,y]),.009);
 }
 const noseBase=[[-.031,1.665],[0,1.744],[.031,1.665],[0,1.646]].map(([x,y])=>[x,y,surface(rings,x,y)+.004]);
 g.wedge('nose',shade(skin,1.035),noseBase,[0,1.666,f.nose]);
 put('mouth',shade(skin,.58),[[-.042,1.604],[.043,1.604],[.029,1.614],[-.025,1.611]],.006);
 beardStyles[look.beard](g,put,h);
 hairStyles[look.hair](g,h,l);
}
// All outfits share the same clearance around joints. Distinct closures and
// panels live on the torso, not on the weapon socket or head.
const cuts={
 wrap(g,p,d){for(const s of [-1,1])g.patch('outfit_panel',s===1?p.accent:p.cloth,[[s*.03,1.36,d+.025],[s*.15,1.28,d+.005],[s*.085,1.03,d+.005],[s*.015,1.07,d+.012]]);},
 vest(g,p,d){for(const s of [-1,1])g.patch('outfit_panel',p.leather,[[s*.06,1.38,d+.02],[s*.145,1.35,d+.006],[s*.105,1.04,d+.004],[s*.05,1.04,d+.01]]);for(let y of [1.12,1.23,1.33])g.patch('outfit_closure',p.trim,[[-.022,y,d+.023],[.022,y,d+.023],[.022,y+.014,d+.023],[-.022,y+.014,d+.023]]);}
};
const accessories={
 pin(g,p,d){g.wedge('accessory',p.trim,[[.08,1.34,d+.017],[.12,1.38,d+.017],[.16,1.34,d+.017],[.12,1.30,d+.017]],[.12,1.34,d+.035]);},
 clasp(g,p,d){g.patch('accessory',p.metal,[[-.046,1.39,d+.019],[.046,1.39,d+.019],[.037,1.43,d+.019],[-.037,1.43,d+.019]]);},
 stud(g,p,d){for(const x of [-.09,.09])g.wedge('accessory',p.trim,[[x-.016,1.39,d+.013],[x+.016,1.39,d+.013],[x,1.415,d+.013]],[x,1.402,d+.025]);}
};
function outfit(g,look,options,depth){const spec=options.skins[look.skin],p=Object.fromEntries(['cloth','leather','metal','trim','accent'].map(k=>[k,rgb(spec[k])]));cuts[spec.cut](g,p,depth);accessories[spec.accessory](g,p,depth);}
root.ProjectGameCharacterParts=Object.freeze({head,outfit,coverage(){return {faces:Object.keys(faces),hair:Object.keys(hairStyles),eyes:Object.keys(eyes),brows:Object.keys(brows),beard:Object.keys(beardStyles),cuts:Object.keys(cuts),accessories:Object.keys(accessories)};}});
})(globalThis);
