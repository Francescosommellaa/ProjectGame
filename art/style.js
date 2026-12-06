/* Canonical presentation contract. No gameplay stats here. */
(function(root){
'use strict';
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
const weapons=freeze({
 dagger:{name:'Pugnali',desc:'Rapidi, combattimento ravvicinato',level:1,mesh:'dagger',pose:'dual',hands:['R','L'],fallback:'blade',length:16},
 sword:{name:'Spadone',desc:'Colpi pesanti e controllo dello spazio',level:3,mesh:'sword',pose:'heavy',hands:['R'],fallback:'blade',length:26},
 bow:{name:'Arco',desc:'Attacchi a distanza',level:5,mesh:'bow',pose:'ranged',hands:['L'],fallback:'bow',length:0}
});
const abilities=freeze({
 guardian:{name:'Cura',level:1,desc:'Recupera salute',effect:'heal'},
 swift:{name:'Accelerazione',level:8,desc:'Aumenta temporaneamente la velocità',effect:'speed'},
 venom:{name:'Lama tossica',level:15,desc:'Applica danni nel tempo',effect:'poison'}
});
const colors=freeze({ally:'201,240,255',enemy:'255,102,77',allyRing:'#d7f4ff',enemyRing:'#ffd2aa',heal:'#aff5b0',speed:'#aff5b0',poison:'#d9b4f7',poisonStatus:'#d7b3ed',immune:'#ffffff',dash:'#d9f4f64d',steel:'#82989e',bladeLight:'#edf3de',gold:'#d6b471',grip:'#564638',wood:'#c4a06a',bowString:'#f0e2ba'});
function requireEntry(table,id,kind){if(!Object.hasOwn(table,id))throw Error('Missing '+kind+' art contract: '+id);return table[id];}
function weapon(id){return requireEntry(weapons,id,'weapon');}
function ability(id){return requireEntry(abilities,id,'ability');}
function assertCoverage(gameWeapons,gameAbilities){for(const [kind,game,art] of [['weapon',gameWeapons,weapons],['ability',gameAbilities,abilities]]){for(const id of Object.keys(game))requireEntry(art,id,kind);for(const id of Object.keys(art))if(!Object.hasOwn(game,id))throw Error('Missing gameplay '+kind+': '+id);}}
const character=freeze({body:['A','B'],face:['A','B','C'],build:['Snella','Media','Muscolosa'],hair:['Corti','Lunghi','Rasati','Raccolti','Treccia'],tones:['#efd0ae','#dca77c','#c18c66','#a97555','#80513d','#57382e'],defaults:{body:'A',face:'A',build:'Media',hair:'Corti',tone:'#c18c66'}});
function rgb(value,fallback='#c18c66'){if(Array.isArray(value)&&value.length===3&&value.every(Number.isFinite))return value.map(v=>Math.max(0,Math.min(1,v)));const hex=typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:fallback;return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function toneHex(value){const c=rgb(value),dist=t=>rgb(t).reduce((sum,v,i)=>sum+(v-c[i])**2,0);return character.tones.reduce((best,t)=>dist(t)<dist(best)?t:best,character.defaults.tone);}
function appearance(raw={},ally=true){raw=raw||{};const look={};for(const k of ['body','face','build','hair'])look[k]=character[k].includes(raw[k])?raw[k]:character.defaults[k];return {...look,tone:rgb(toneHex(raw.tone)),tint:rgb(raw.tint,ally?'#8d3942':'#99584d'),weaponTint:rgb(raw.weaponTint,'#a2acb1')};}
// Extended cosmetic data is separate from the legacy appearance API; neither
// contains simulation parameters. Existing saves preserve their original IDs.
const customizationOptions=freeze({
 hairColor:{Nero:'24232e',Castano:'51362f',Ramato:'884632',Argento:'a5a9b5',Biondo:'a58a56'},
 eyes:['Affilati','Mandorla','Aperti'],
 eyeColor:{Ciano:'8fe5ef',Ambra:'d9aa62',Verde:'83ba9e',Viola:'b6a1e2',Grigio:'aeb7c4'},
 eyeGlow:['Spento','Lieve'],brows:['Decise','Dritte','Arcuate'],beard:['Nessuna','Corta','Pizzetto'],
 skins:{
  neutral:{cloth:'66655f',leather:'413d39',metal:'858681',trim:'a29a85',accent:'66655f',cut:'vest',accessory:'clasp'},
  ranger:{cloth:'352531',leather:'493038',metal:'788c97',trim:'b38d62',accent:'8d303e',cut:'wrap',accessory:'pin'},
  vanguard:{cloth:'38333a',leather:'5b4032',metal:'8a969e',trim:'c2a073',accent:'a36a40',cut:'vest',accessory:'clasp'},
  shade:{cloth:'252536',leather:'393047',metal:'768598',trim:'9d8bb7',accent:'635078',cut:'wrap',accessory:'stud'},
  aurora:{cloth:'273943',leather:'354852',metal:'9aaeb5',trim:'b9c9c6',accent:'4b818e',cut:'vest',accessory:'clasp'},
  eclipse:{cloth:'302437',leather:'463047',metal:'8e809f',trim:'b694b4',accent:'84485e',cut:'wrap',accessory:'stud'},
  verdant:{cloth:'29382e',leather:'433d32',metal:'7a8b81',trim:'a9aa70',accent:'64744b',cut:'vest',accessory:'pin'},
  // Protagonist: the approved reference palette (deep crimson cloth, ochre leather
  // harness, warm steel, gold trim). Cosmetic only; no gameplay parameter reads this entry.
  protagonist:{cloth:'47242b',leather:'9a5c33',metal:'a3b0ba',trim:'d8b478',accent:'9d3040',cut:'wrap',accessory:'clasp'}
 },
 defaults:{hairColor:'Nero',eyes:'Affilati',eyeColor:'Ciano',eyeGlow:'Spento',brows:'Decise',beard:'Nessuna',skin:'ranger'}
});
const choiceKeys=['hairColor','eyes','eyeColor','eyeGlow','brows','beard','skin'];
function customization(raw={}){raw=raw||{};const result={};for(const k of choiceKeys){const options=k==='skin'?customizationOptions.skins:customizationOptions[k];result[k]=(Array.isArray(options)?options.includes(raw[k]):Object.hasOwn(options,raw[k]))?raw[k]:customizationOptions.defaults[k];}return result;}
function completeAppearance(raw,ally){return {...appearance(raw,ally),...customization(raw)};}
function creationState(raw={}){const base=appearance(raw),extra=customization(raw);return {body:base.body,build:base.build,face:base.face,hair:base.hair,tone:toneHex(base.tone),hairColor:extra.hairColor,eyes:extra.eyes,eyeColor:extra.eyeColor,eyeGlow:extra.eyeGlow,brows:extra.brows,beard:extra.beard};}
function randomCreation(random=Math.random){const pick=xs=>xs[Math.min(xs.length-1,Math.max(0,Math.floor(random()*xs.length)))];const c=character,o=customizationOptions;return creationState({body:pick(c.body),build:pick(c.build),face:pick(c.face),hair:pick(c.hair),tone:pick(c.tones),hairColor:pick(Object.keys(o.hairColor)),eyes:pick(o.eyes),eyeColor:pick(Object.keys(o.eyeColor)),eyeGlow:o.defaults.eyeGlow,brows:pick(o.brows),beard:pick(o.beard)});}
// Context-specific art budgets are ceilings, not polygon-count targets.
// Compact preserves the original compatibility gate; higher levels require measured frame performance.
const detail=freeze({master:{bodyTriangles:50000,weaponTriangles:4000},gameplay:{bodyTriangles:12000,weaponTriangles:2000},compact:{bodyTriangles:1799,weaponTriangles:2000},performance:{targetFps:60,highRefreshFps:120,portraitFps:30,slowMs:20,recoverMs:15,slowFrames:24,recoverFrames:120,smallActorPx:16}});

// Stable IDs; code is the existing packed-normal channel, not an asset-specific shader.
// All numbers are authored once; the GPU shader and Canvas evaluator use this catalog.
const materials=freeze(Object.fromEntries([
 // id, code, baseColor, roughness, metalness, specular, ambient, directional, rim, anisotropy, normalMode, emissiveColor, emissiveIntensity
 ['emissive',0,'#8fe5ef',1,0,0,0,0,0,0,'flat','#ffffff',.24],
 ['foliage',1,'#78935c',.94,0,.015,.68,.33,.02,0,'flat','#000000',0],
 ['skin',2,'#c18c66',.76,0,.065,.51,.51,.045,0,'flat','#000000',0],
 ['cloth',3,'#493039',.94,0,.018,.49,.59,.055,0,'flat','#000000',0],
 ['leather',4,'#634438',.58,0,.21,.45,.60,.09,0,'flat','#000000',0],
 ['metal',5,'#9babb4',.29,.78,.62,.34,.69,.19,0,'flat','#000000',0],
 ['hair',6,'#302d39',.55,0,.18,.43,.58,.11,.62,'flat','#000000',0],
 ['eye',7,'#c4c6bf',.46,0,.15,.57,.42,.04,0,'smooth','#000000',0],
 ['wood',8,'#976e47',.86,0,.035,.56,.47,.03,0,'flat','#000000',0],
 ['stone',9,'#89938f',.97,0,.012,.55,.49,.025,0,'flat','#000000',0],
 ['weaponGlow',10,'#75c0c6',.35,.35,.23,.47,.48,.10,0,'flat','#a7e8e8',.16],
 ['water',11,'#579c9a',.43,.05,.22,.59,.38,.07,0,'flat','#000000',0],
 ['earth',12,'#b8a477',1,0,.008,.68,.30,.015,0,'flat','#000000',0],
].map(([id,code,baseColor,roughness,metalness,specular,ambient,directional,highlight,anisotropy,normalShading,emissiveColor,emissiveIntensity])=>[id,{id,code,baseColor:rgb(baseColor),roughness,metalness,specular,ambient,directional,highlight,anisotropy,normalShading,emissiveColor:rgb(emissiveColor),emissiveIntensity}])));

const byCode=Object.freeze(Object.fromEntries(Object.values(materials).map(m=>[m.code,m])));
function material(id){const m=typeof id==='number'?byCode[id]:Object.hasOwn(materials,id)?materials[id]:null;if(!m)throw Error('Unregistered material: '+id);return m;}
const lights=freeze({
 presentation:{key:[-.58,.85,.66],fill:[.84,.38,-.54],keyColor:[1,.87,.72],fillColor:[.48,.78,1],intensity:1.13,fillIntensity:.29,ambient:.76,reflection:.36},
 standard:{key:[-.65,.85,.75],fill:[.7,.35,-.65],keyColor:[1,.92,.82],fillColor:[.72,.88,1],intensity:1,fillIntensity:.16,ambient:1,reflection:.07},
 warm:{key:[-.85,.65,.45],fill:[.75,.4,-.5],keyColor:[1,.81,.61],fillColor:[.65,.78,1],intensity:1.04,fillIntensity:.16,ambient:.91,reflection:.19},
 cool:{key:[.7,.73,.5],fill:[-.7,.45,-.5],keyColor:[.69,.85,1],fillColor:[.95,.68,.56],intensity:.89,fillIntensity:.23,ambient:.88,reflection:.19}
});
const matClamp=x=>Math.max(0,Math.min(1,x)),matUnit=v=>{const l=Math.hypot(...v);return l>1e-8?v.map(x=>x/l):[0,1,0];},matDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function lighting(name='standard'){return requireEntry(lights,name,'lighting preset');}
function lightingFor(view){return lighting(view.lighting||(view.portrait?'presentation':'standard'));}
function materialInstance(id,tint=null){const m=material(id);return {materialId:m.id,baseColor:tint===null?m.baseColor:rgb(tint,'#ffffff')};}
function shading(view=[0,.32,Math.sqrt(1-.32*.32)],light=lights.standard){
 const k=matUnit(light.key),f=matUnit(light.fill),v=matUnit(view),h=matUnit(k.map((x,j)=>x+v[j])),reflectionAxis=matUnit([-.24,.38,1]);
 return function(id,color,normal){
 const m=material(id),c=color??m.baseColor;
 if(m.code===0)return c.map((x,j)=>matClamp(x*(1+m.emissiveColor[j]*m.emissiveIntensity)));
 const n=matUnit(normal);
 const kd=Math.max(0,matDot(n,k)),fd=Math.max(0,matDot(n,f)),ndh=Math.max(0,matDot(n,h)),nv=Math.max(0,matDot(n,v));
 const power=4+44*(1-m.roughness)**2,dir=(1-m.anisotropy)+m.anisotropy*(1-Math.abs(n[1]))**2;
 const shine=Math.pow(ndh,power)*m.specular*kd*dir*light.intensity;
 const rim=(1-nv)**3*fd*m.highlight;
 // A stylized broad studio reflection for metal only: not an emissive or combat effect.
 const reflection=light.reflection*m.metalness*(.16+.84*Math.max(0,matDot(n,reflectionAxis))**5);
 return c.map((x,j)=>matClamp(x*(m.ambient*light.ambient+m.directional*kd*light.intensity*light.keyColor[j]+fd*light.fillIntensity*light.fillColor[j])+(1-m.metalness+m.metalness*x)*shine*light.keyColor[j]+rim*light.fillColor[j]+reflection*(.42+.58*x)*light.fillColor[j]+m.emissiveColor[j]*m.emissiveIntensity));
 };
}
function shadeMaterial(id,color,normal,view,light){return shading(view,light)(id,color,normal);}
// Generate the GPU branches from the same material definitions. One vertex shader, 9-float stride.
function materialGLSL(){
 const f=n=>Number(n).toFixed(6),v=a=>'vec3('+a.map(f).join(',')+')';
 const cases=Object.values(materials).filter(m=>m.code!==0).sort((a,b)=>a.code-b.code).map(m=>
 'if(code<'+f(m.code+.5)+'){ambient='+f(m.ambient)+';directional='+f(m.directional)+';specular='+f(m.specular)+';power='+f(4+44*(1-m.roughness)**2)+';metalness='+f(m.metalness)+';rimStrength='+f(m.highlight)+';anisotropy='+f(m.anisotropy)+';emission='+v(m.emissiveColor.map(x=>x*m.emissiveIntensity))+';}'
 ).join('else ');
 const glow=materials.emissive;
 return 'uniform vec3 uKey;uniform vec3 uFill;uniform vec3 uKeyColor;uniform vec3 uFillColor;uniform vec3 uLight;uniform float uReflection;vec3 materialShade(vec3 c,vec3 encodedNormal,vec3 view){float code=length(encodedNormal);if(code<.1)return clamp(c*(vec3(1.)+'+v(glow.emissiveColor.map(x=>x*glow.emissiveIntensity))+'),0.,1.);vec3 n=normalize(encodedNormal);vec3 k=uKey;vec3 f=uFill;vec3 h=normalize(k+view);float ambient=0.,directional=0.,specular=0.,power=4.,metalness=0.,rimStrength=0.,anisotropy=0.;vec3 emission=vec3(0.);'+cases+'float kd=max(0.,dot(n,k));float fd=max(0.,dot(n,f));float ndh=max(0.,dot(n,h));float nv=max(0.,dot(n,view));float dir=mix(1.,pow(1.-abs(n.y),2.),anisotropy);float shine=pow(ndh,power)*specular*kd*dir*uLight.x;float rim=pow(1.-nv,3.)*fd*rimStrength;float reflection=uReflection*metalness*(.16+.84*pow(max(0.,dot(n,normalize(vec3(-.24,.38,1.)))),5.));return clamp(c*(ambient*uLight.z+directional*kd*uLight.x*uKeyColor+fd*uLight.y*uFillColor)+mix(vec3(1.),c,metalness)*shine*uKeyColor+rim*uFillColor+reflection*(vec3(.42)+.58*c)*uFillColor+emission,0.,1.);}';
}
const legacyMaterialMap=freeze({
 armor_knight:{buckle:'metal',belt:'leather',chest_ridge:'metal',cuirass:'metal',bracer_R:'metal',pauldron_R:'metal',greave_R:'metal',boot_R:'leather',bracer_L:'metal',pauldron_L:'metal',greave_L:'metal',boot_L:'leather'},
 bow:{bowstring:'cloth',bow_segment_3:'wood',bow_segment_2:'wood',bow_segment_1:'wood',bow_segment_0:'wood'},
 character_base:{hair:'hair',head:'skin',neck:'skin',torso:'cloth',hand_R:'skin',arm_R:'skin',leg_R:'cloth',hand_L:'skin',arm_L:'skin',leg_L:'cloth'},
 dagger:{pommel:'metal',grip:'leather',guard:'metal',blade:'metal'},sword:{pommel:'metal',grip:'leather',guard:'metal',blade:'metal'},
 grass:{blade_2:'foliage',blade_1:'foliage',blade_0:'foliage'},rock:{moss:'foliage',stone:'stone'},
 shield:{shield_crest:'metal',shield_face:'wood',shield_border:'metal'},
 tree:{canopy_3:'foliage',canopy_2:'foliage',canopy_1:'foliage',canopy_0:'foliage',branch_R:'wood',branch_L:'wood',trunk:'wood'}
});
function packedMaterial(asset,part){return material(requireEntry(requireEntry(legacyMaterialMap,asset,'packed asset materials'),part,'packed part material'));}
function characterMaterial(name,id,emissive=false){if(emissive){if(id!==null&&id!==undefined)material(id);return material('emissive');}if(id!==null&&id!==undefined)return material(id);if(/^(head|nose|ear|neck|mouth|cheek)$/.test(name))return material('skin');throw Error('Explicit material required for character part: '+name);}
function weaponTint(id,color,tint){const m=material(id);return tint&&(m.id==='metal')?color.map((x,i)=>x*.58+tint[i]*.42):color;}
const cssCache=new Map();
function materialCSS(id,tint,normal=[0,1,0],light='standard'){const key=JSON.stringify([id,tint,normal,light]);if(cssCache.has(key))return cssCache.get(key);const m=material(id),c=shadeMaterial(id,tint?rgb(tint,'#ffffff'):m.baseColor,normal,[0,.88,.47497368],lighting(light));const result='rgb('+c.map(x=>Math.round(x*255)).join(',')+')';if(cssCache.size>1024)cssCache.clear();cssCache.set(key,result);return result;}
const materialSystem=Object.freeze({materials,material,materialInstance,lighting,lightingFor,lights,shade:shadeMaterial,shading,glsl:materialGLSL,packedMaterial,characterMaterial,weaponTint,css:materialCSS});

root.ProjectGameArt=Object.freeze({version:5,detail,materialSystem,weapons,abilities,colors,weapon,ability,assertCoverage,character,appearance,toneHex,customizationOptions,customization,completeAppearance,creationState,randomCreation});
})(globalThis);
