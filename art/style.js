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
const character=freeze({body:['A','B'],face:['A','B','C'],build:['Snella','Media','Muscolosa'],hair:['Corti','Lunghi','Rasati'],tones:['#efd0ae','#dca77c','#c18c66','#a97555','#80513d','#57382e'],defaults:{body:'A',face:'A',build:'Media',hair:'Corti',tone:'#c18c66'}});
function rgb(value,fallback='#c18c66'){if(Array.isArray(value)&&value.length===3&&value.every(Number.isFinite))return value.map(v=>Math.max(0,Math.min(1,v)));const hex=typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:fallback;return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function toneHex(value){const c=rgb(value),dist=t=>rgb(t).reduce((sum,v,i)=>sum+(v-c[i])**2,0);return character.tones.reduce((best,t)=>dist(t)<dist(best)?t:best,character.defaults.tone);}
function appearance(raw={},ally=true){raw=raw||{};const look={};for(const k of ['body','face','build','hair'])look[k]=character[k].includes(raw[k])?raw[k]:character.defaults[k];return {...look,tone:rgb(toneHex(raw.tone)),tint:rgb(raw.tint,ally?'#8d3942':'#99584d'),weaponTint:rgb(raw.weaponTint,'#a2acb1')};}
root.ProjectGameArt=Object.freeze({version:2,weapons,abilities,colors,weapon,ability,assertCoverage,character,appearance,toneHex});
})(globalThis);
