# Character verification — pre-produzione, revisione finale del candidato

## Risultato verificato
Runtime: commit `0af905a5e713504cd7a6e8d96a1923cccf5deef0`. 
- [Art contract](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47592746263): **success**, 13 test, 0 failure; eseguito `node --test tests/art-contract.test.cjs`. Mantenute le asserzioni di geometria, limiti, socket, fallback e copertura. L'aspettativa sul glow iniziale è stata aggiornata al nuovo requisito esplicito, non allentata; test aggiunti per off/opt-in, asset condivisi, materiali e modularità.
- [Character visual evidence](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47592746164): **success**, Chrome headless reale con SwiftShader, viewport mobile landscape 852×393, 24 screenshot candidato + 24 baseline (merge-base con main), salvati nell'artifact `character-visual-evidence`. Entrambe le esecuzioni hanno emesso CHARACTER_BROWSER_PASS; nessun errore JS non gestito.
- Verifiche aggiuntive in ambiente JS isolato: 90 combinazioni corpo/volto/build/capelli, 630 combinazioni fasi/armi/cosmetici nei test contrattuali; 540 combinazioni corpo/build/volto/hair/skin con dettagli fissi (Aperti, Arcuate, Corta) e analisi separata dei massimi head/body sul catalogo completo. Massimo finale 1772 triangoli per corpo senza arma; limite preesistente <1800 rispettato. Non è un benchmark GPU. Le armi aggiungono triangoli al totale.
- Creator: selezione, rotazione e gesto touch, reset, casuale, persistenza anche in fallback; gameplay farm Canvas e duel WebGL; mesh/pose/socket condivisi e simulazione non modificata.

## Evidenze realmente acquisite
Scaricare [artifact del run](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47592746164#artifacts); i file JPEG alla radice sono il candidato, quelli in baseline/ sono il confronto precedente, generati con lo stesso harness.
| File | Contenuto |
|---|---|
| 01-body-webgl, 02-face-webgl, 03-hair-webgl, 04-details-webgl, 05-skin-webgl | Creator reale: corpo, volto, hair, dettagli, skin |
| 06-hair-forced-canvas, 07-armory-forced-canvas, 08-farm-forced-canvas | Creator e armeria / gameplay in fallback |
| 09-duel-webgl | Duel reale, entrambe le squadre |
| 10-weapon-phase-grid-webgl | Tre armi: idle, move, sprint, windup, strike, recovery, hit |
| 11-male-front, 12-male-three-quarter, 13-male-profile, 14-male-back | Corpo maschile completo, quattro angoli |
| 15-male-face, 17-female-face | Close-up frontale e 3/4 |
| 16-female-full | Corpo femminile snello, treccia, vanguard |
| 18-muscular-long-hair-sword | Muscoloso, capelli lunghi, shade, spadone |
| 19-athletic-bow | Femminile medio, raccolti, aurora, arco |
| 20-combat-strike | Strike del renderer reale |
| 21-forced-canvas | Windup arciere, Canvas |
| 22-glow-opt-in | Glow esplicito |
| 23-hub-hero-forced-canvas | Hub effettivo in landscape |
| 24-hero-presentation | Posa hero da renderer reale |

## Iterazioni e confronto
Prima revisione: head/body indicizzati, ciocche, lame e shading; confronto run 47591605438 (44 schermate) ha evidenziato clipping di greave, sopracciglia, fascia e vecchie primitive. Seconda revisione: arti e accessori dedicati, pannelli e rig; il primo candidato di questa fase superava 1800 triangoli (1993 in controllo isolato), non pubblicato. Ottimizzazione e run 47592442130 (44 schermate) hanno eliminato le grandi intersezioni delle gambe ma lasciato alcune sovrapposizioni di volto/torso. Terza revisione: proiezione delle finiture sulle singole facce della mesh, collar e polsini rimodellati, occhi più definiti e glow opzionale, posa hero documentata. Run finale 47592746164 (48 schermate).

Valutazione visiva: rispetto alla baseline, migliorano lame, calzature, silhouette, presenza del viso, ciocche, leggibilità delle fasce e distinzione A/B. Le immagini frontali, 3/4, retro, profilo, close-up, spadone, arco, strike, glow, hero, hub, duel e griglia fasi sono state ispezionate. Il riferimento del founder resta sensibilmente superiore per modellazione anatomica, dinamismo della posa, espressività, stratificazione e profondità. Alcune intersezioni minori e discontinuità di giunti restano possibili; il retro del vestito è ancora semplice. Nel Canvas sono visibili artefatti d'ordinamento dei poligoni sovrapposti, soprattutto al collo e alle braccia. In WebGL le principali intersezioni osservate nella prima iterazione risultano ridotte. Le varianti si distinguono ma non hanno ancora la qualità di una produzione artistica completa.

## Accettazione residua
**Incremento tecnico verificato, accettazione artistica finale NON raggiunta.** Le verifiche disponibili non coprono l'intero spazio di pose/intersezioni, non sono un playtest umano di equilibrio e non certificano la resa/performance su GPU e device fisici. Il modello non è un asset scolpito/retopologizzato da DCC e il rig non è a pesi. Serve un kit di asset a topologia artistica, rig/skinning condiviso e verifica di fitting per ogni build/skin, oltre a una preview con ombre più sofisticate. La review è pubblicabile su main soltanto come pre-produzione a norma AGENTS.md; non è il rilascio artistico finale. Nessun test fallito va aggirato.
