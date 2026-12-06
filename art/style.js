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
root.ProjectGameArt=Object.freeze({version:1,weapons,abilities,colors,weapon,ability,assertCoverage});
})(globalThis);
