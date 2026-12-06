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
  ranger:{cloth:'352531',leather:'493038',metal:'788c97',trim:'b38d62',accent:'8d303e',cut:'wrap',accessory:'pin'},
  vanguard:{cloth:'38333a',leather:'5b4032',metal:'8a969e',trim:'c2a073',accent:'a36a40',cut:'vest',accessory:'clasp'},
  shade:{cloth:'252536',leather:'393047',metal:'768598',trim:'9d8bb7',accent:'635078',cut:'wrap',accessory:'stud'},
  aurora:{cloth:'273943',leather:'354852',metal:'9aaeb5',trim:'b9c9c6',accent:'4b818e',cut:'vest',accessory:'clasp'},
  eclipse:{cloth:'302437',leather:'463047',metal:'8e809f',trim:'b694b4',accent:'84485e',cut:'wrap',accessory:'stud'},
  verdant:{cloth:'29382e',leather:'433d32',metal:'7a8b81',trim:'a9aa70',accent:'64744b',cut:'vest',accessory:'pin'}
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
const detail=freeze({master:{bodyTriangles:50000,weaponTriangles:4000},gameplay:{bodyTriangles:12000,weaponTriangles:2000},compact:{bodyTriangles:1799,weaponTriangles:2000},performance:{targetFps:60,highRefreshFps:120,portraitFps:30,slowMs:20,recoverMs:15,slowFrames:24,recoverFrames:120,smallActorPx:32}});
root.ProjectGameArt=Object.freeze({version:4,detail,weapons,abilities,colors,weapon,ability,assertCoverage,character,appearance,toneHex,customizationOptions,customization,completeAppearance,creationState,randomCreation});
})(globalThis);
