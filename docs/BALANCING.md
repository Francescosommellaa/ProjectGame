# Balancing

**Stato: movimento, stamina, fendente, mappa Emberhold e prova bot 4v4.** Bomba/artefatto e round non
esistono. I valori sono centralizzati in `src/core/config.ts`; la mappa è dato in `src/sim/map.ts`.
Le misure di corsia vengono dalla griglia di navigazione, non da playtest umani.

## 1. Metodo

1. Ogni numero regolabile vive in un unico modulo dati, mai nel sistema che lo usa.
2. Nessun bilanciamento "a sensazione": si misura con simulazioni headless ripetibili
   (in I2: duelli bot contro bot, 1.000+ per matchup) e con playtest umani.
3. Criteri di accettazione:
   - Nessun matchup oltre il 60/40 a pari abilità.
   - Mirror match deterministico solo nell'input, non nell'esito: due bot identici non devono
     produrre sempre lo stesso vincitore.
   - Il tempo medio di eliminazione resta in una banda dichiarata.
4. Le correzioni si registrano qui con la data e il motivo. I test che verificano un invariante di
   bilanciamento non si indeboliscono per farli passare.

## 2. Movimento (implementato)

| Parametro | Valore | Nota |
| --- | --- | --- |
| Velocità di corsa | 5,1 m/s | riferimento Brawl Stars, da misurare in gioco |
| Velocità di sprint | 8,0 m/s | raffica, non modalità continua |
| Accelerazione | 34 m/s² | risposta immediata senza scatti istantanei |
| Decelerazione | 44 m/s² | stop leggibile |
| Contro-accelerazione | 52 m/s² | cambio direzione reattivo |
| Raggio attore | 0,34 m | hitbox di movimento |
| Mappa di gioco | Emberhold 60 × 46 m | griglia 2 m, piano 56 × 42 m |

## 3. Stamina (implementato)

| Parametro | Valore |
| --- | --- |
| Massimo | 100 |
| Durata raffica | 0,62 s |
| Costo iniziale | 9 |
| Drain | 26 / s |
| Rigenerazione da fermo | 24 / s |
| Rigenerazione in movimento | 13 / s |
| Ritardo rigenerazione | 0,45 s |
| Cooldown tra raffiche | 0,22 s |
| Soglia minima per partire | 20 |
| Avviso HUD | sotto 25 |

Verificato: nessun valore negativo, rigenerazione anche in movimento, impossibile partire senza
stamina o da fermo, raffica limitata nel tempo.

## 4. Fendente (implementato)

| Parametro | Valore |
| --- | --- |
| Carica | 0,28 s |
| Finestra attiva | 0,10 s |
| Recupero | 0,36 s |
| Cooldown | 0,12 s |
| Buffer input | 0,20 s |
| Portata | 2,35 m |
| Arco | 120° totali |
| Danno | 18 |
| Mobilità in carica/colpo/recupero | 45% / 20% / 55% |

Il fendente è l'unico attacco; non ci sono classi, proiettili o knockback. Il target di un colpo
pesante resta una proposta di `COMBAT_SYSTEM.md`, non un sistema implementato.

## 4b. Mappa e skirmish (implementati)

| Voce | Valore |
| --- | --- |
| Corsia attaccanti → A / B | 30 m / 35 m |
| Rotazione difensori A / B | 26 m / 22 m |
| Rotazione A ↔ B | 24 m |
| Ingressi A / B | 4 / 3 |
| Celle di navigazione / orfane | 1.337 / 0 |
| Prossimità cespuglio | 2,1 m |
| Reveal attacco / danno | 0,85 s / 1,3 s |
| Ingaggio bot | 13 m |
| Portata di arresto bot | 92% della portata fendente |
| Reazione bot | 0,32 s + spread |
| Cadenza decisionale | 0,55 s + spread |
| Rotazione bot | ritardo 7 s, trigger 2 nemici visibili |
| Respawn prova mappa | 3 s |

Corsia B più lunga e rotazione B più corta: B è leggermente difensiva, A leggermente offensiva.
Lo scarto è asserito nei test (< 20% attaccanti, < 25% difensori), non solo dichiarato.

## 5. Cosa non è stato misurato

- FPS su dispositivi fisici: nessun dato. Il debug HUD misura il frame locale, non un telefono.
- Sensazione del joystick con pollici reali: richiede playtest.
- Tempi di rotazione percepiti da giocatori umani: la griglia dà 24 m, ma non c'è playtest.
- Bilanciamento tra classi: non esistono classi; c'è un solo fendente.
- Qualità delle decisioni dei bot fuori dalla prova 4v4: nessun dato oltre i test headless.
- Round, artefatto e cambio lato: non implementati, quindi non misurabili.

Questi punti restano aperti e non vanno presentati come risolti.
