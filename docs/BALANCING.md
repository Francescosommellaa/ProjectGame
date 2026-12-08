# Balancing

**Stato: movimento, stamina, armi da fuoco, mappa Emberhold, round competitivo, bomba ed economia.**
Il multiplayer online non esiste. I valori sono centralizzati in `src/core/config.ts` e
`src/sim/weapons.ts`; la mappa è dato in `src/sim/map.ts`. Le misure di corsia vengono dalla griglia di
navigazione, non da playtest umani.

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

Modello "fusione": l'intenzione diventa moto nello stesso step fisico. Non c'è deriva tra stick e
corpo, e una superficie non combatte mai il giocatore. I valori sotto sono centralizzati in
`MOVEMENT` (`src/core/config.ts`).

| Parametro | Valore | Nota |
| --- | --- | --- |
| Velocità di corsa | 5,1 m/s | riferimento Brawl Stars, da misurare in gioco |
| Velocità di sprint | 8,0 m/s | raffica, non modalità continua |
| Accelerazione | 90 m/s² | ~60 ms a velocità piena: intento e corpo coincidono |
| Decelerazione | 145 m/s² | stop in ~35 ms |
| Contro-accelerazione | 210 m/s² | inversione di 180° in ~50 ms |
| Virata senza mira | 15 rad/s | il corpo segue la corsa quando non c'è mira manuale |
| Flusso sulle superfici | 1,0 | la componente bloccata viene rimossa, quella tangente resta a velocità piena |
| Soglia di contatto frontale | 0,18 | sotto questa quota tangente il muro ferma, non devia |
| Raggio attore | 0,34 m | hitbox di movimento |
| Mappa di gioco | Emberhold 60 × 46 m | griglia 2 m, piano 56 × 42 m |

Il flusso non sceglie una direzione: rimuove solo la parte del vettore del giocatore che spinge nel
muro. Su uno spigolo convesso il contatto usa la faccia che il moto sta sfiorando, non la normale
diagonale, così il corpo gira intorno allo spigolo invece di incastrarsi.

## 3. Passo (implementato)

Il passo è il secondo verbo del movimento: una spinta breve e sterzabile che ogni attore possiede.
Non è un'abilità di combattimento (nessun danno, nessuna invulnerabilità, nessuna selezione del
bersaglio). Tocco = passo, tenuta = scatto: un solo controllo, due intenzioni.

| Parametro | Valore |
| --- | --- |
| Durata | 0,17 s |
| Velocità | 12,4 m/s |
| Sterzata durante il passo | 9 rad/s |
| Accelerazione | 380 m/s² |
| Costo | 18 stamina |
| Cooldown | 0,52 s |
| Stamina minima per partire | 18 |
| Buffer d'input | 0,18 s |

Regole: disponibile da fermo (verso il facing) e in corsa (verso lo stick); sterzabile durante la
durata; rifiutato in `windup` e `active`, consentito in `recovery` come annullamento della finestra
di punizione. Il passo annulla uno sprint in corso ma non aggiunge il cooldown di riposo dello
sprint: tenendo premuto si passa dal passo alla raffica senza stacco.

Le sentinelle del drill usano lo stesso passo attraverso lo stesso gate: lo spendono per entrare in
portata da fuori e per uscire dalla propria banda di ritirata. Costo, cooldown e rifiuto in
carica/colpo sono quelli del giocatore, non una variante per bot.

Verificato da `tests/movement.test.ts` (risposta, inversione, stop, throttle analogico, flusso su
muro e spigolo, nessun guadagno di velocità, passo, cooldown, gate di stamina, finestra di attacco,
passo dei bot in ingaggio e ritirata, layout dei due stick, determinismo). Suite completa: 67 test
verdi su 6 file.

## 3.1 Movimento in attacco, copertura e pressione dei bot (implementato, playtest 7 dic)

Il fondatore ha giocato la build e ha riportato: attaccare quasi ferma il personaggio, i bot sono
velocissimi e reagiscono all'istante, non c'è via di fuga, i muri non parano i colpi. Le cause erano
numeriche, non di sensazione:

| Problema | Causa misurata | Correzione |
| --- | --- | --- |
| Attacco che radica | mobilità 0,45 / 0,2 / 0,55 | 0,85 / 0,78 / 0,95: l'arco impegna il colpo, non i piedi |
| Nessuna fuga | attacco lento + bot a 0,9 di throttle e inseguimento continuo | bot a 0,82 (~4,2 m/s contro 5,1) e memoria limitata |
| Bot onniscienti | targeting su tutta la lista, senza linea di vista né raggio | `DRILL.sight` 9 m + `hasLineOfSight`, memoria 1,3 s |
| Reazione istantanea | mira riscritta ogni frame e commit sulla posizione viva | `DRILL.reaction` 0,45 s, mira a cadenza `DRILL.track` 0,18 s, `think` 1,05–1,55 s |
| Muri che non parano | il test dell'arco ignorava gli ostacoli | copertura ≥ `ATTACK.coverHeight` (1,2 m) ferma il colpo; le casse basse no |

Copertura: la stessa linea di vista decide percezione dei bot e colpo, quindi un muro è protezione e
informazione insieme. Il peek funziona: si esce, si colpisce, si rientra.

> Questa tabella è il registro storico del 7 dicembre, misurato sul modello a fendente. Gli invarianti
> (attacco che non radica, copertura reale, bot non onniscienti) valgono ancora; i numeri di mobilità
> sono oggi per arma e il colpo è hitscan con cono di mira.

Misure headless del 7 dic, modello a fendente (simulazione, non playtest umano):

- Duello 1v1 contro una sentinella, 12 s: 6 fendenti, 93% a segno su un bersaglio fermo, 83% su uno
  che strafea. I bot colpiscono ancora; non sono passivi.
- Drill completo, giocatore fermo: primo fendente a 1,28 s, primo colpo subito a 1,55 s, una morte
  in 20 s (con l'attacco che radicava il tempo di vita era di pochi secondi).
- Drill completo, giocatore dietro il muro ovest: zero colpi subiti in 20 s.

Calibrazione aperta: se in pollice i bot risultano troppo passivi si alza `sight` o `botThrottle`,
non la mira istantanea; se un colpo sembra troppo gratuito si abbassa la mobilità dell'arma
(`moveSpeedMult`), non la velocità di corsa. La sensazione reale con due pollici resta da verificare
su hardware.

## 4. Stamina (implementato)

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

## 4. Attacco a distanza (implementato)

Ogni arma dichiara le proprie fasi; i valori sotto sono i default di configurazione (`ATTACK`), che
le armi specializzano.

| Parametro | Valore |
| --- | --- |
| Carica | 0,28 s (per arma) |
| Finestra attiva | 0,10 s (per arma) |
| Recupero | 0,36 s (per arma) |
| Cooldown | 0,12 s (per arma) |
| Buffer input | 0,20 s |
| Portata | per arma, 4,5–22 m |
| Cono | per arma, halfAngle 0,009–0,16 rad |
| Danno | per arma, 12–70, con falloff a distanza |
| Mobilità in carica/colpo/recupero | per arma (`moveSpeedMult`), ~0,82–1,0 |
| Knockback | per arma, con decadimento |

Il modello a fendente in mischia è stato ritirato con l'identità da shooter tattico. Le statistiche
dell'armeria (danno, portata, cadenza, mobilità, munizioni, ricarica) sono le stesse che la
simulazione usa; `tests/weapons.test.ts` verifica che coincidano. La cadenza pubblicata è il **ciclo
completo** di fuoco, non il solo cooldown.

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
| Portata di arresto bot | 92% della portata dell'arma |
| Reazione bot | 0,32 s + spread |
| Cadenza decisionale | 0,55 s + spread |
| Rotazione bot | ritardo 7 s, trigger 2 nemici visibili |
| Respawn prova mappa (solo drill) | 3 s |

Corsia B più lunga e rotazione B più corta: B è leggermente difensiva, A leggermente offensiva.
Lo scarto è asserito nei test (< 20% attaccanti, < 25% difensori), non solo dichiarato.

## 5bis. Roster armi (firearms)

| Arma | Classe | Danno | Portata | Cono | Cadenza | Munizioni | Falloff |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Guardiana | Pistola | 20 | 8.0 | 0.04° | 0.28 s | 10 | 0.55 |
| Vipera | Pistola | 15 | 6.5 | 0.07° | 0.24 s | 12 | 0.40 |
| Mangusta | Pistola | 24 | 7.5 | 0.045° | 0.40 s | 6 | 0.65 |
| Fiamma | SMG | 12 | 5.5 | 0.10° | 0.11 s | 26 | 0.30 |
| Tempesta | SMG | 14 | 6.2 | 0.075° | 0.13 s | 22 | 0.40 |
| Pompa | Shotgun | 18 | 4.5 | 0.16° | 0.65 s | 8 | 0.20 |
| Venti | Fucile | 22 | 9.5 | 0.04° | 0.42 s | 14 | 0.50 |
| Lunare | Tiratore | 28 | 11.0 | 0.03° | 0.50 s | 10 | 0.65 |
| Boia | Fucile | 36 | 9.0 | 0.045° | 0.60 s | 8 | 0.55 |
| Gheppio | Cecchino | 42 | 17.0 | 0.012° | 0.95 s | 5 | 0.88 |
| Falco | Cecchino | 50 | 18.5 | 0.014° | 0.85 s | 6 | 0.85 |
| Ciclone | Cecchino | 70 | 22.0 | 0.009° | 1.25 s | 3 | 0.92 |

Il danno scala con la distanza (falloff). Il cono d'aim (halfAngle) definisce la dispersione.
Lo shotgun risolve per-pellet (5 proiettili, spread 0.22). Il ciclo reale tra due colpi è
`windup + active + recovery + cooldown`; la cadenza mostrata in armeria e negozio è questo valore, non
il cooldown da solo. La mobilità dell'arma (`moveSpeedMult`) è applicata alla locomozione del
giocatore e dei bot.

## 6. Cosa non è stato misurato

- FPS su dispositivi fisici: nessun dato. Il debug HUD misura il frame locale, non un telefono.
- Sensazione del joystick con pollici reali: richiede playtest.
- Tempi di rotazione percepiti da giocatori umani: la griglia dà 24 m, ma non c'è playtest.
- Bilanciamento tra classi: 12 armi da fuoco (hitscan) in 6 classi (pistola, SMG, shotgun, fucile,
  tiratore, cecchino). Roster e statistiche in `src/sim/weapons.ts`.
- Qualità delle decisioni dei bot fuori dalla prova 4v4: nessun dato oltre i test headless.
- Round, artefatto e cambio lato: implementati e coperti da test, ma senza playtest umano sui tempi
  (120 s di round, 50 s di fusibile, 10 s di acquisti).
- Economia: i numeri sono quelli del regolamento, non il risultato di una simulazione economica. Non
  esiste ancora una misura di quanto spesso una squadra possa "forzare" senza soldi.
- Abilità: nessun dato, perché nessuna è simulata.
- Passo: durata, costo 18, cooldown 0,52 s e sterzata 9 rad/s sono tarati a ragionamento e verificati
  solo headless. La curva reale va provata con un pollice vero prima di dichiararla definitiva.

Questi punti restano aperti e non vanno presentati come risolti.

## 7. Round, bomba ed economia (implementati)

Tutti in `src/core/config.ts` (`PVP`, `ECONOMY`) e `src/sim/pvp.ts`. I test verificano i valori, non le
sensazioni: il playtest dei tempi resta da fare.

| Parametro | Valore |
| --- | --- |
| Durata round | 120 s |
| Acquisti | 10 s |
| Piantagione / disinnesco | 4,0 s / 5,0 s |
| Raggio di disinnesco / raccolta | 2,5 m / 1,2 m |
| Fusibile | 50 s |
| Freeze fine round / cambio lato / fine partita | 3 s / 2,5 s / 6 s |
| Round per vincere | 7 |
| Cambio lato | dopo 6 round complessivi; economia e loadout azzerati |
| Regolamentari massimi | 12 round (6-6 compreso) |
| Overtime | cambio lato a ogni round; vince chi ha +2 |
| Economia all'ingresso in overtime | entrambe le squadre a 800 |
| Denaro iniziale / tetto | 800 / 9.000 |
| Vittoria round / sconfitta | 3.000 / 1.400 + 500 per sconfitta consecutiva (max 3.400) |
| Eliminazione / piantagione / disinnesco | 300 / 300 / 300 |
| Abilità massime | 3 (nessuna in vendita finché non simulata) |

Scelte che evitano exploit noti: il credito di eliminazione va solo a chi mette KO e una volta sola per
bersaglio; lo scudo non è impilabile; il denaro non si perde mai; chi resta vivo mantiene l'arma, chi
muore la perde; l'acquisto è chiuso fuori dalla preparazione. Un test dedicato verifica che vendere e
ricomprare non generi denaro e che una ricarica in corso non sopravviva al cambio d'arma.
