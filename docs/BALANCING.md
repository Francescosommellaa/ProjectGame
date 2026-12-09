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
| Carica | per arma, 0,05–0,72 s |
| Finestra attiva | per arma, 0,03–0,08 s |
| Recupero | per arma, 0,06–0,42 s |
| Cooldown | per arma, 0,04–0,40 s |
| Buffer input | 0,20 s |
| Banda ottimale (danno pieno) | 35% della portata (`ATTACK.optimalRangeShare`) |
| Falloff dopo la banda | fino a `damageFalloff`, quadratico |
| Portata | per arma, 5,5–22 m |
| Cono | per arma, halfAngle 0,009–0,16 rad |
| Danno | per arma, 20–130, con falloff a distanza |
| Mobilità in carica/colpo/recupero | per arma (`moveSpeedMult`), 0,82–1,06 |
| Knockback | per arma, con decadimento |
| Raggio del corpo per lo spread | 0,45 m (`ATTACK.bodyRadius`) |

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

## 5bis. Roster armi (firearms, 8 dic 2026)

| Arma | Classe | Danno | Portata | Cono | Ciclo | Munizioni | Falloff | Colpi @100 | Movimento |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Guardiana | Pistola | 26 | 8,0 | 0,040 | 0,30 s | 12 | 0,55 | 4 | 1,03 |
| Vipera | Pistola | 25 | 6,5 | 0,070 | 0,26 s | 14 | 0,40 | 4 | 1,06 |
| Mangusta | Pistola | 34 | 7,5 | 0,045 | 0,40 s | 7 | 0,65 | 3 | 0,95 |
| Fiamma | SMG | 20 | 6,0 | 0,100 | 0,20 s | 30 | 0,30 | 5 | 1,00 |
| Tempesta | SMG | 25 | 6,8 | 0,075 | 0,18 s | 26 | 0,40 | 4 | 0,97 |
| Pompa | Shotgun | 110 (5×22) | 5,5 | 0,160 | 0,85 s | 6 | 0,50 | 1 | 0,92 |
| Venti | Fucile | 52 | 9,5 | 0,040 | 0,42 s | 16 | 0,55 | 2 | 0,94 |
| Lunare | Fucile | 44 | 11,0 | 0,030 | 0,44 s | 12 | 0,65 | 3 | 0,91 |
| Boia | Tiratore | 62 | 12,0 | 0,025 | 0,62 s | 8 | 0,70 | 2 | 0,86 |
| Gheppio | Cecchino | 63 | 17,0 | 0,012 | 0,75 s | 6 | 0,92 | 2 | 0,90 |
| Falco | Cecchino | 100 | 18,5 | 0,011 | 1,15 s | 5 | 0,90 | 1 | 0,89 |
| Ciclone | Cecchino | 130 | 22,0 | 0,009 | 1,44 s | 4 | 0,95 | 1 | 0,82 |

Il danno resta pieno fino al 35% della portata e poi scende fino a `damageFalloff` alla portata
massima. Il cono d'aim (halfAngle) decide se il bersaglio è colpito; lo shotgun risolve per pallini
(5 proiettili, spread 0,22) contati contro il raggio del corpo (0,45 m), quindi a bruciapelo entra
tutto il carico e a distanza entrano solo i pallini che coprono ancora la sagoma. Il ciclo reale tra
due colpi è `windup + active + recovery + cooldown`; è il valore pubblicato da armeria e negozio.
La mobilità dell'arma (`moveSpeedMult`) è applicata alla locomozione di giocatore e bot.

## 5ter. Time to Kill — prima / dopo (8 dic 2026)

Obiettivi iniziali, avversario senza scudo, distanza ottimale: pistole 3–4 colpi e 0,7–1,3 s;
SMG 4–5 e 0,5–0,9 s; shotgun 1–2 e 0–0,9 s; fucili 2–3 e 0,4–0,9 s; tiratore 2 e 0,6–1,0 s;
cecchini 1–2 e 0–1,2 s. La colonna TTK è dal **primo colpo**; `input` aggiunge la carica, cioè il
tempo dal primo input offensivo all'eliminazione. Prima = dati precedenti (danno e ciclo vecchi)
applicati allo stesso modello.

| Arma | Danno prima → dopo | Colpi prima → dopo | Ciclo prima → dopo | TTK prima → dopo | Input dopo |
| --- | --- | --- | --- | --- | --- |
| Guardiana | 20 → 26 | 5 → 4 | 0,64 → 0,30 s | 2,56 → 0,90 s | 1,00 s |
| Vipera | 15 → 25 | 7 → 4 | 0,56 → 0,26 s | 3,36 → 0,78 s | 0,87 s |
| Mangusta | 24 → 34 | 5 → 3 | 0,95 → 0,40 s | 3,80 → 0,80 s | 1,00 s |
| Fiamma | 12 → 20 | 9 → 5 | 0,35 → 0,20 s | 2,80 → 0,80 s | 0,86 s |
| Tempesta | 14 → 25 | 8 → 4 | 0,41 → 0,18 s | 2,87 → 0,54 s | 0,59 s |
| Pompa | 18 → 110 | 2 → 1 | 1,24 → 0,85 s | 1,24 → 0 s | 0,16 s |
| Venti | 22 → 52 | 5 → 2 | 0,95 → 0,42 s | 3,80 → 0,42 s | 0,56 s |
| Lunare | 28 → 44 | 4 → 3 | 1,11 → 0,44 s | 3,33 → 0,88 s | 1,03 s |
| Boia | 36 → 62 | 3 → 2 | 1,33 → 0,62 s | 2,66 → 0,62 s | 0,88 s |
| Gheppio | 42 → 63 | 3 → 2 | 1,98 → 0,75 s | 3,96 → 0,75 s | 1,05 s |
| Falco | 50 → 100 | 2 → 1 | 1,77 → 1,15 s | 1,77 → 0 s | 0,55 s |
| Ciclone | 70 → 130 | 2 → 1 | 2,57 → 1,44 s | 2,57 → 0 s | 0,72 s |

Un colpo letale resta solo su armi che lo pagano con prezzo (Falco 1.500, Ciclone 2.500), carica
lenta (0,55–0,72 s), portata estrema e cono strettissimo; la Pompa lo ottiene solo a bruciapelo, dove
il cono e la ricarica da 2,2 s la puniscono appena manca il bersaglio.

**Scudi.** Scudo leggero 15 punti, pesante 25 (prima 50/100). Con il nuovo TTK uno scudo da 50–100
punti raddoppiava ogni scontro. Verifica automatica: uno scudo pesante costa al massimo due colpi e
1,25 s in più, e nessuna arma supera 1,25 s dal primo colpo (`tests/balance.test.ts`).

**Metodo.** `src/sim/ttk.ts` calcola colpi e due orologi dai dati pubblicati; `tests/balance.test.ts`
riproduce un ingaggio reale con `stepCombatant` + `resolveSwings` per tutte e 12 le armi e confronta
simulazione e tabella, con e senza scudo pesante, a 2 m. Lo stesso test verifica che la cadenza
dell'armeria coincida con il ciclo eseguito.

## 6. Cosa non è stato misurato

- FPS su dispositivi fisici: nessun dato. Il debug HUD misura il frame locale, non un telefono.
- Sensazione del joystick con pollici reali: richiede playtest.
- Tempi di rotazione percepiti da giocatori umani: la griglia dà 24 m, ma non c'è playtest.
- Bilanciamento tra classi: 12 armi da fuoco (hitscan) in 6 classi (pistola, SMG, shotgun, fucile,
  tiratore, cecchino). Roster e statistiche in `src/sim/weapons.ts`; TTK misurato in
  `tests/balance.test.ts`.
- Qualità delle decisioni dei bot fuori dalla prova 4v4: nessun dato oltre i test headless.
- Round, carta e cambio lato: implementati e coperti da test, ma senza playtest umano sui tempi
  (90 s di round, 40 s di fusibile, 10 s di acquisti, 3 s di inserimento).
- Feedback del talismano: le bande sonore e luminose sono sincronizzate per costruzione (stessa
  funzione `bombFeedback`), ma intensità e volume non sono stati ascoltati su un telefono vero.
- Economia: gli scenari headless coprono 5-0, 5-3, rimonta da 0-3, quattro sconfitte, overtime,
  force buy riuscito e fallito, conservazione dell'equipaggiamento e acquisti coordinati dei bot
  (`tests/economy.test.ts`). Manca il playtest umano: la sensazione di "poter forzare" con pochi
  crediti non è stata giocata da persone.
- Abilità: nessun dato, perché nessuna è simulata.
- Passo: durata, costo 18, cooldown 0,52 s e sterzata 9 rad/s sono tarati a ragionamento e verificati
  solo headless. La curva reale va provata con un pollice vero prima di dichiararla definitiva.

Questi punti restano aperti e non vanno presentati come risolti.

## 7. Round, bomba ed economia (implementati)

Tutti in `src/core/config.ts` (`PVP`, `ECONOMY`) e `src/sim/pvp.ts`. I test verificano i valori, non le
sensazioni: il playtest dei tempi resta da fare.

| Parametro | Valore |
| --- | --- |
| Durata round | 90 s |
| Acquisti | 10 s |
| Piantagione / disinnesco | 3,0 s / 5,0 s, automatici |
| Inserimento carta nel talismano | 0,5 s |
| Raggio di disinnesco / raccolta | 2,5 m / 2,0 m |
| Fusibile | 40 s |
| Scudo leggero / pesante | +15 / +25 punti vita |
| Freeze fine round / cambio lato / fine partita | 3 s / 2,5 s / nessun ritorno automatico |
| Round per vincere | 5 |
| Cambio lato | dopo 4 round complessivi; economia e loadout azzerati |
| Regolamentari massimi | 8 round (4-4 compreso) |
| Overtime | cambio lato a ogni round; vince chi ha +2 |
| Economia overtime | 4.500 crediti e loadout pulito a ogni round |
| Denaro iniziale / tetto | 800 / 7.000 |
| Vittoria round / sconfitta | 3.000 / 2.400 alla prima, 2.900 dalla seconda |
| Eliminazione / piantagione / disinnesco | 200 / 300 a ogni attaccante / 0 |
| Ridotta sopravvissuti senza obiettivo | 1.000 al posto del bonus sconfitta |
| Abilità massime | 3 (nessuna in vendita finché non simulata) |

Scelte che evitano exploit noti: il credito di eliminazione va solo a chi mette KO e una volta sola per
bersaglio; la piantagione paga una volta l'intera roster attaccante; il disinnesco non ha un bonus
separato; lo scudo non è impilabile e si rimborsa solo per i punti ancora integri; il denaro non si
perde mai; chi resta vivo mantiene arma, scudo residuo e abilità non usate, chi muore perde arma e
scudo ma non crediti e abilità; un'arma tenuta va venduta prima di comprarne un'altra; l'acquisto è
chiuso fuori dalla preparazione. I test verificano che vendere e ricomprare non generi denaro, che una
ricarica in corso non sopravviva al cambio d'arma e che nessuna transazione si ripeta.

### Simulazioni economiche (9 dicembre 2026)

Headless, con la stessa simulazione del gioco (`tests/economy.test.ts`):

| Scenario | Esito misurato |
| --- | --- |
| Pistol round perso, force buy | 3.200 crediti; Venti + scudo leggero = 2.200, restano 1.000 |
| Force buy fallito | 1.000 + 2.900 = 3.900: il full buy (Lunare + pesante, 3.300) resta possibile |
| Eco al secondo round, sconfitta | 3.200 + 2.900 = 6.100: full buy al terzo round |
| Quattro sconfitte | 3.200 → 6.100 → tetto 7.000 → 7.000; al cambio lato si riparte da 800 |
| 5-0, 5-3, rimonta 0-3 → 5-3 | partite complete concluse dalla simulazione |
| Overtime 4-4 → 6-4 / 7-5 | 4.500 a ogni round, cambio lato a ogni round |
| Bot dopo il pistol round | tutta la roster passa a Venti + scudo leggero nello stesso round |

Nessuna strategia è sistematicamente dominante con questi numeri: force buy e risparmio arrivano
entrambi al full buy, il tetto impedisce accumuli illimitati e una squadra che perde il pistol round
non resta senza opzioni. Resta un limite dichiarato: nessuna partita è stata giocata da umani, quindi
il ritmo reale delle decisioni economiche non è misurato.
