# Decisioni

Registro vincolante. Le decisioni nascono dal brief (`BRIEF.md`) o da approvazione esplicita del
founder; ogni voce è datata. Una decisione nuova non cancella una precedente: la sostituisce e la
vecchia resta leggibile con il motivo del cambio.

> Nota di lettura — 8 dicembre 2026: nelle decisioni D8–D10 «fendente» è il nome dell'attacco base
> dell'epoca. L'attacco è oggi un colpo d'arma da fuoco; gli invarianti di quelle decisioni (mira
> manuale, attacco che non radica, copertura reale, nessuna onniscienza dei bot) valgono ancora e sono
> applicati in `src/sim/combat.ts`.

## D1 — Ripartenza totale e archivio del prototipo · 6 dic 2026 · confermata

Il prototipo 0.5 (monolite Canvas 2D, `index.html`, `hub.js`, `art/*.js`) è stato rimosso dal ramo di
lavoro e congelato nel tag git `archive/prototype-0.5` (commit `ab3a471`). Il nuovo albero non
riutilizza quel codice.

Motivo: il brief richiede vero 3D, architettura modulare e server autoritativo; il prototipo era
un rasterizzatore software senza build system, senza server e senza account. Non era estendibile.

Conseguenza: la storia git conserva il prototipo; il prodotto riparte da zero.

## D2 — Mira manuale, nessuna assistenza · 6 dic 2026 · confermata

Il founder ha corretto la proposta iniziale: niente mira automatica di alcun tipo. Il giocatore
sceglie sempre la direzione. Sono ammessi solo aiuti ergonomici che non scelgono per lui (deadzone,
smorzamento del puntatore, dimensioni del joystick).

Conseguenza: l'input touch usa un trascinamento manuale sul lato destro; il desktop usa il mouse.
Nessuna magnetizzazione, nessun snap su bersaglio, nessuna selezione implicita.

Aggiornamento D8: il trascinamento del lato destro è sostituito dallo stick destro. La regola resta
intatta: lo stick sceglie una direzione, mai un bersaglio.

## D3 — Lingua e internazionalizzazione · confermata

UI italiana e inglese fin dall'inizio, codice e documenti tecnici in inglese, documenti di design in
italiano. L'i18n vero e proprio arriva con l'hub (Fase 4); fino ad allora le stringhe restano
centralizzate nei moduli UI, mai sparse nel motore.

## D4 — Hosting · confermata

Anteprima statica su Sites (nessun account aggiuntivo). Produzione su Vercel per il client e game
server Node persistente su Fly.io / Railway / Hetzner. Il server realtime richiede un account del
founder: senza credenziali la Fase 3 resta locale e dichiarata tale.

Vincolo tecnico accertato: Cloudflare Workers non esegue un game loop e i binding D1/R2 non sono
raggiungibili da un processo Node esterno. Architettura prevista: Worker = account, profilo,
classifiche; server di partita = simulazione autoritativa; sessione passata via ticket firmato.

## D5 — Personaggio: spazio dedicato, geometria reale · confermata

Il founder ha chiesto un personaggio "fatto bene con blend". Per questo `src/character/` è un
sottosistema con contratti propri:

- due basi anatomiche indipendenti (maschile e femminile), non una scala dell'altra;
- volti, mandibola, zigomi e sopracciglia come **blend shape** (morph target relativi);
- rig a 19 ossa con skinning pesato e tre clip di locomozione **mixate** per velocità;
- capelli come masse e ciocche geometriche, non texture.

Direzione artistica: la pipeline è parametrica e scultorea. Il livello scultoreo da Blender resta il
traguardo per gli asset finali; la pipeline è pronta a ingerire GLB scultorizzati senza riscrivere
il gioco (vedi `CHARACTER_SYSTEM.md`).

## D6 — Campi visivi identici, stage 16:9 · 6 dic 2026 · implementata

Ogni dispositivo vede lo stesso campo 16:9; le differenze di schermo cambiano la dimensione degli
elementi, non la porzione di mappa. Camera prospettica a fov e distanza fissi.

Implementazione: `src/core/viewport.ts`, test `tests/viewport.test.ts`.

## D7 — Il prototipo non è un tetto di qualità · 6 dic 2026

Le forme attuali non vanno difese come definitive. Ogni revisione artistica confronta con il
riferimento del founder; i limiti della pipeline parametrica sono dichiarati, non nascosti.

## D8 — Due stick configurabili, attacco in tenuta · 7 dic 2026 · implementata

Il founder ha chiesto due stick: sinistro movimento, destro mira e attacco, con la possibilità di
invertirli, renderli fissi e riposizionarli. È una deroga esplicita a `BRIEF.md` §8 ("Non introdurre
automaticamente un secondo joystick permanente"): lo stick destro è **dinamico per default**, quindi
non permanente; la modalità fissa è una scelta del giocatore, non un default imposto.

"Attacco automatico" significa che tenere premuto ripete il fendente appena il personaggio può
colpire. Non significa scegliere il bersaglio: la mira resta manuale (D2). Lo stick destro attiva
l'attacco perché nel gioco esiste solo il fendente; non è stata inventata un'abilità separata.

Lo stick di mira contribuisce solo fuori dalla deadzone: al centro non c'è direzione e non parte
nessun colpo. Così il primo fendente usa la direzione appena scelta, mai il facing precedente.

Conseguenze:

- `input/controls.ts`: dati puri del layout, mapping lato/ruolo, clamp e normalizzazione.
- `input/input.ts`: due stick multi-touch, pulsante e tastiera in tenuta, nessun auto-aim.
- `ui/settings.ts`: modalità dinamica/fissa, inversione, trascinamento delle basi, persistenza in
  `localStorage` (`projectgame.controls.v1`).
- `render/telegraph.ts`: arco di mira del giocatore visibile a riposo, con lo stesso linguaggio
  carica/colpo/recupero dei nemici durante il fendente.
- `sim/drill.ts`: il facing non cambia più durante una fase impegnata, anche se l'input continua ad
  arrivare ogni frame.

## D9 — Movimento: fusione intento-corpo, flusso e passo · 7 dic 2026 · implementata

Il founder ha chiesto la fluidità di Brawl Stars e, oltre l'imitazione, un movimento che faccia
sentire il giocatore un'unica cosa con il personaggio, eliminando le frustrazioni del riferimento.
Compatibile con i due stick di D8: gli stick scelgono direzione e mira, il movimento sotto di essi è
un solo corpo.

Decisione:

1. **Risposta immediata** — accelerazione 180 m/s² (~30 ms), frenata 260, inversione 360. La velocità
   esprime l'intenzione, non la insegue. Nessuna deriva tra stick e corpo. I numeri originali si
   leggevano come inerzia e facevano scivolare l'animazione; il corpo ora segue il pollice senza
   ritardo percettibile.
2. **Flusso sulle superfici** — quando un muro blocca, la componente che spinge nel muro viene
   rimossa e quella tangente resta a velocità piena. Su uno spigolo convesso il contatto usa la
   faccia sfiorata, non la normale diagonale. Il giocatore non resta mai incastrato; la direzione
   resta la sua, il sistema non ne sceglie una.
3. **Passo** — ogni attore possiede una spinta breve e sterzabile (0,15 s), da fermo o in corsa, con
   costo di stamina, cooldown e buffer. Annulla il recupero del fendente, è rifiutata in carica e nel
   colpo. Non è un'abilità: nessun danno, nessuna invulnerabilità. È il secondo verbo del movimento,
   e alza il tetto di abilità senza aggiungere statistiche.
4. **Un controllo per i verbi di traversata** — pressione = passo, tenuta = scatto: Shift su desktop,
   pulsante Passo sul touch. Gli stick restano quelli di D8 (muovi, mira), quindi la mano che mira non
   deve lasciare la mira per schivare. Il passo richiede stamina e cooldown, lo scatto richiede
   movimento: nessuna attivazione accidentale.
5. **Corpo leggibile** — lean laterale e pitch in avanti sono presentazione pura (`MOTION`), non
   modificano timing, collisioni o camera. Senza una mira attiva (stick di mira al centro, dito
   alzato) il corpo segue la corsa; l'ultima direzione di mira resta quella del colpo, non
   dell'orientamento.

Conseguenza: `src/sim/sim.ts` contiene il modello; i numeri vivono in `MOVEMENT`, `STEP`, `INPUT`,
`MOTION`; i contratti in `tests/movement.test.ts`. `INPUT` governa anche deadzone con isteresi e
curva expo dello stick di movimento, così mezza inclinazione cammina. Il drill mostra il verbo anche
in mano ai bot: le sentinelle spendono il passo in ingaggio e in ritirata attraverso lo stesso gate
(`canStepNow`), quindi costi, cooldown e regole di fase restano identici a quelli del giocatore. La
sensazione con un pollice reale non è ancora misurata: resta un punto di playtest dichiarato in
`BALANCING.md`.

## D10 — Il fendente non radica, i bot vedono come un umano, i muri parano · 7 dic 2026 · implementata

Il founder ha giocato la build e ha riportato quattro problemi concreti: attaccare quasi ferma il
personaggio e non lascia vie di fuga, i bot sono velocissimi e reagiscono all'istante (sanno sempre
dove sei), e i muri non fermano i colpi. Sono difetti di modello, non di pelle.

Decisione:

1. **L'arco impegna il colpo, non i piedi** — la mobilità in attacco passa da 0,45/0,2/0,55 a
   0,85/0,78/0,95. Attaccare resta un piccolo peso leggibile, ma non toglie il controllo: chi si
   trova in uno scambio può sempre disimpegnarsi. Il passo resta rifiutato in carica e nel colpo
   perché sposterebbe la telegrafia, non perché il corpo sia fermo.
2. **La copertura è reale** — il fendente controlla la linea di vista con gli stessi ostacoli della
   simulazione: muri e pilastri alti almeno 1,2 m fermano il colpo, le casse basse no. La stessa
   linea di vista governa la percezione dei bot, quindi il muro è protezione e informazione.
3. **I bot non sono onniscienti** — percepiscono entro 9 m e solo con linea di vista; ricordano
   l'ultima posizione nota per 1,3 s e poi tornano al loro posto. Niente inseguimento attraverso un
   muro, niente fendente attraverso la pietra.
4. **Il tempo di reazione è umano** — 0,45 s di battito alla prima acquisizione, mira aggiornata a
   cadenza 0,18 s invece che ogni frame, 1,05–1,55 s fra due fendenti. Il colpo parte con la mira di
   un istante prima: un sidestep è una schivata.
5. **I bot camminano più piano del giocatore** (0,82 di throttle, ~4,2 m/s contro 5,1): restare a
   contatto è una loro scelta e una tua decisione, non un destino. Il passo resta lo stesso verbo,
   agli stessi costi, e ora richiede un bersaglio visibile.

Conseguenze: `src/sim/sim.ts` espone `hasLineOfSight` (Liang–Barsky sugli stessi AABB della
collisione) e gli ostacoli portano l'altezza; `combat.ts` lo usa in `strikeReaches`; `drill.ts`
implementa percezione, memoria, reazione e mira a cadenza. I contratti nuovi sono in
`tests/combat.test.ts` e `tests/movement.test.ts`. Le misure headless e la calibrazione aperta sono
in `BALANCING.md` §3.1; la sensazione con due pollici resta da verificare su hardware.

## D11 — Emberhold, mappa 4v4 e prova bot · 7 dic 2026 · implementata

Il founder ha chiesto una mappa PvP strutturata come una mappa di CS2 e presentata con lo stile di
Brawl Stars, con cespugli per l'invisibilità e altre funzioni tecniche, da testare con i bot. La
bomba/artefatto è esplicitamente rimandata.

Decisione:

- La mappa è **dato di simulazione**, non scena decorativa: `src/sim/map.ts` compila griglia,
  collisioni, occlusori, siti, spawn, callout e griglia di navigazione da un'unica fonte. Il renderer
  legge gli stessi dati.
- Emberhold 60 × 46 m su griglia 2 m: attaccanti a sud, difensori a nord, A a ovest con A lunga/A
  short/A link, B a est con B tunnel/B finestra/B link, mid con santuario.
- I cespugli sono **visibilità**, non decorazione: occultano il corpo, si rivelano per prossimità,
  attacco o danno, e i bot non possono usare informazione che non hanno. La regola è applicata nel
  client della prova; l'autorità server resta il lavoro di I3.
- La presentazione predefinita diventa **PvP** (leggibilità competitiva); `?mode=pve` resta come
  anteprima spettacolare. I due profili condividono geometria, hitbox e camera.
- L'anello perimetrale è basso (0,9 m) perché la camera fissa sta dietro lo spawn sud: un muro alto
  taglierebbe l'inquadratura. I muri interni restano alti 3,2 m e bloccano la LoS.
- La prova è 4v4: il giocatore + 3 alleati contro 4 difensori, con respawn 3 s. Non è la regola
  competitiva: serve a validare spazi, corsie, hold, rotazioni e cespugli.

Conseguenze:

- Nuovi moduli `sim/map.ts`, `sim/visibility.ts`, `sim/skirmish.ts`, `render/mapView.ts`; HUD, minimappa
  e camera aggiornati; test `map`, `skirmish` e `geometry`.
- Bomba/artefatto, timer, round, cambio lato e condizioni di vittoria **non sono implementati** e non
  vengono mostrati. Restano proposte in `COMPETITIVE_RULEBOOK.md`.
- Il bilanciamento delle corsie è misurato sulla griglia (30 m A, 35 m B; rotazioni 26/22 m), non su
  playtest umani.


## D12 — Identità di squadra separata dal ruolo · 8 dic 2026 · implementata

Il founder ha chiesto di separare l'identità delle squadre dal loro ruolo offensivo o difensivo.
Prima, "attaccante" era un alias di `faction !== 'enemy'` e ogni reset di round scambiava gli anchor:
il risultato era un cambio lato dopo ogni round e bot che continuavano a difendere mentre la loro
roster attaccava.

Decisione:

- `alpha` (giocatore + alleati) e `bravo` (avversari) sono le roster. Non cambiano mai.
- `attack`/`defend` sono ruoli assegnati da `PvpMatch.sides`; `roleOfTeam` e `teamOfRole` sono le
  uniche conversioni ammesse.
- Punteggio ed economia sono per roster (`scores`, `lossStreak`), l'HUD li presenta per ruolo.
- Al cambio lato si scambiano anchor, lati e ruoli dei bot; la roster resta.

Conseguenza: `src/sim/teams.ts`, riscrittura di `src/sim/pvp.ts`, HUD e negozio leggono il ruolo,
non la fazione. `tests/pvp.test.ts` verifica che dopo tre round i lati non siano cambiati e che il
quarto sia l'halftime.

## D13 — Formato partita: prima a 7, cambio lato dopo 6, overtime a +2 · 8 dic 2026 · SUPERATA da D18

> **SUPERATA da D18 (9 dicembre 2026).** Il founder ha chiesto il formato mobile: prima a 5, cambio
> lato dopo 4, overtime sul 4-4 con 4.500 crediti a ogni round. Il testo resta come storia; non
> descrive la build attuale.

Il founder ha fissato il formato con la brief del match lifecycle. Sostituisce la proposta
precedente (8 round e overtime a blocchi), che resta leggibile sopra come storia.

- Due roster da quattro, una vita per round.
- **Prima a 7 round**: la partita finisce appena una roster arriva a 7 (7-0 … 7-5).
- **Cambio lato una volta sola, dopo 6 round complessivi**, qualunque sia il punteggio; al cambio
  lato economia ed equipaggiamento ripartono da zero.
- Il punteggio è per roster (`PvpMatch.scores`), mai per ruolo: il ruolo cambia, la roster no.
- **6-6 → overtime**: stessa disponibilità economica per entrambe le roster e loadout pulito.
- In overtime **cambio lato dopo ogni round** e **vittoria con due round di vantaggio** (8-6, 9-7…).
  Il “prima a 7” non si applica in overtime: un 7-6 continua.

Tutti i numeri sono in `PVP` (`roundsToWin`, `sideSwitchAfterRounds`, `regulationRounds`,
`overtimeWinBy`).

**Lettura da confermare:** “reset dell'economia e dell'equipaggiamento al cambio lato” è applicato
all'halftime (round 6) e all'ingresso in overtime. Nei cambi lato dentro l'overtime si scambiano
solo i lati, senza azzerare denaro e armi: altrimenti ogni round overtime sarebbe un pistol round e
l'economia non esisterebbe più. Se il founder vuole il reset a ogni cambio lato anche in overtime,
è una riga di codice e un test in più.

## D14 — Nessuna abilità in vendita finché non è simulata · 8 dic 2026 · da confermare

Le sei abilità erano acquistabili e non avevano alcun effetto: un sistema finto, vietato da
`AGENTS.md`. Ogni abilità porta ora `implemented: false`; `buyAbility` rifiuta la vendita, il negozio
mostra «In arrivo» e il pulsante è disabilitato.

Conseguenza: il limite di tre abilità resta nel modello dati. Il giorno in cui un'abilità avrà un
effetto, il suo flag diventa `true` e il test di vendita cambia con essa. Il requisito futuro non è
eliminato: resta visibile e documentato in `GAME_DESIGN.md` §6 e `COMBAT_SYSTEM.md` §6.

## D15 — Installabilità reale e AFK non aggirabile · 8 dic 2026 · implementata (punto 1 superato da D20)

1. **PWA (storico).** Il manifest chiedeva `fullscreen` ma il gate controllava solo
   `(display-mode: standalone)`: l'app installata in fullscreen si rifiutava di giocare. Il
   rilevamento ora accetta `fullscreen`, `standalone` e `window-controls-overlay` (più il flag iOS).
   Aggiunti icone 192/512 + maskable, `display_override`, `id`, `scope`, apple-touch-icon, service
   worker dell'app shell e safe area CSS su notch e indicatore home. Il service worker è registrato
   solo in produzione. **Questo punto è superato da D20:** `fullscreen` non è più prova di
   installazione, il manifest chiede `standalone` e il gate distingue una PWA da una scheda in
   fullscreen.
2. **AFK.** Il menu di pausa fermava la simulazione e azzerava il cronometro AFK: si poteva restare
   in partita per sempre. Ora solo l'input conta come attività e il cronometro gira per tutta la
   partita, menù compreso; l'avviso è disegnato sopra il menu e la penalità scatta alla scadenza.
   La logica è pura in `src/core/afk.ts` e testata in `tests/afk.test.ts`.

Limite dichiarato: il registro delle penalità resta locale e non è autoritativo; il trasferimento
lato server è predisposto dal modulo puro ma non è dichiarato sicuro.

## D16 — Fase acquisti isolata da barriere reali · 8 dic 2026 · implementata

I 10 s di preparazione erano un menu con countdown: la simulazione lasciava muovere i corpi, ma il
solo limite all'uscita era un clamp invisibile ai bordi dello spawn e l'informazione sugli
avversari restava disponibile. La preparazione è ora uno stato effettivo del round.

1. **Barriere.** Un anello di quattro lastre per spawn, generato da `SPAWNS`, entra nel mondo di
   collisione dello skirmish solo in preparazione (`PVP.spawnBarrierThickness/Height`). Il clamp
   `confineToSpawn` è stato rimosso: se la geometria sbagliasse, un test lo vedrebbe, invece di
   essere coperto da una seconda regola invisibile. La rimozione avviene in `beginCombat`, nello
   stesso tick della chiusura del negozio.
2. **Intel.** `enemyIntelAllowed(match)` è la regola unica: falsa in preparazione. Bot: nessuna
   percezione e nessun target, corpo fermo nello spawn. HUD e minimappa: nessun nemico disegnato.
3. **Input.** `beginCombat` azzera i buffer di attacco di partita e skirmish e le canalizzazioni:
   un tasto premuto durante gli acquisti non può diventare un colpo al primo tick di combattimento.
4. **Timer (all'epoca 120 s).** I 120 s partono in `beginCombat`, non alla creazione del round;
   durante il buy `roundRemaining` resta fermo. Oggi il round dura 90 s (D17/D18): la regola
   «il timer parte al primo tick di combattimento» resta valida.

Scelta di design: le barriere sono un anello chiuso e non un singolo cancello davanti allo spawn,
perché Emberhold ha più uscite laterali. Restano coerenti con l'arte (pietra, metallo, campo
emissivo oro) e non modificano il layout della mappa: sono temporanee e scompaiono al primo tick di
combattimento.

## D17 — Carta dell'Eco, talismani e canali automatici · 8 dic 2026 · implementata

L'obiettivo era ancora una "bomba" con pulsante contestuale, timer da 120/50 s e un piantaggio a
trattenuta. La nuova direzione lo rende un oggetto originale e toglie i comandi dedicati.

1. **Identità.** La carta `Scheggia dell'Eco` (`src/sim/bomb.ts`) è unica, visibile sul portatore e
   nell'HUD, cade alla morte del portatore, si raccoglie in automatico (solo attaccanti) e non si
   duplica. Ogni sito ha un talismano permanente con modello proprio e sei stati visivi.
2. **Canali automatici.** Stare nell'area è l'intera azione: 3 s di inserimento, 5 s di disinnesco,
   movimento e combattimento consentiti dentro l'area. Uscita, morte o **contesa** (un nemico vivo
   nell'area) azzerano il progresso, che riparte da zero; più difensori non accelerano. Il fusibile
   resta sospeso durante un disinnesco valido (regola precedente preservata).
3. **Tempi.** 10 s acquisti, 90 s round, 3 s inserimento, 0,5 s handoff, 40 s fusibile, 5 s
   disinnesco. Tutti in `PVP`; `ECONOMY.buyPhaseSeconds` è un alias verificato da test.
4. **Feedback.** Bande 40–25 / 25–10 / ultimi 10 s con luce, tono e cadenza crescenti, poi
   detonazione con accumulo, flash, onda, schegge e dissolvenza. Audio spaziale con attenuazione.
   Luce, suono e HUD leggono la stessa funzione (`bombFeedback`).
5. **TTK.** Letalità per classe vicina a CS/Valorant ma adattata alla visuale dall'alto: ciclo di
   fuoco reale, banda ottimale al 35% della portata, scudi ridotti a +15/+25. Tabella prima/dopo in
   `BALANCING.md` §5ter, verificata contro la simulazione in `tests/balance.test.ts`.

Conseguenza: il tasto E e il pulsante contestuale sono stati rimossi da input, HUD, HTML e CSS.
Nuovi moduli: `src/sim/bomb.ts`, `src/sim/ttk.ts`, `src/render/talisman.ts`, `src/render/card.ts`,
`src/render/bombFx.ts`, `src/render/bombAudio.ts`. Limite dichiarato: il volume reale del beacon su
un telefono non è stato ascoltato; l'audio nasce solo dopo il primo gesto utente, come impone il
browser.

## D18 — Formato mobile ed economia accelerata · 9 dic 2026 · implementata

Il founder ha fissato il formato competitivo e l'economia per sessioni mobili brevi. Sostituisce D13
(formato) e i valori economici precedenti. Nessuna caratteristica di combattimento, mappa, layout o
direzione artistica è stata modificata.

1. **Formato.** Cerca e Distruggi 4v4, una vita per round, **prima a 5**. Cambio lato una sola volta
   dopo **esattamente 4 round complessivi**, qualunque sia il punteggio. Il punteggio è della roster.
   **4-4 → overtime**: cambio lato a ogni round, vittoria con **due round di vantaggio** (6-4, 7-5…),
   un 5-4 non chiude la partita. Tempi invariati: acquisti 10 s, round 90 s, inserimento 3 s,
   fusibile 40 s, disinnesco 5 s.
2. **Economia.** 800 iniziali, tetto 7.000, vittoria 3.000, prima sconfitta 2.400, seconda e
   successive 2.900, eliminazione 200, piantagione 300 a ogni attaccante, disinnesco 0. Il bonus
   sconfitta si azzera con la vittoria. Il cambio lato azzera economia, serie di sconfitte e
   loadout. L'overtime dà **4.500 crediti e un loadout pulito a ogni round**.
3. **Ricompensa ridotta.** Un attaccante vivo che perde senza piantagione e un difensore vivo che
   subisce la detonazione ricevono 1.000 al posto del bonus sconfitta. Chi muore riceve il bonus
   normale; la ridotta non si somma mai al bonus.
4. **Equipaggiamento.** Una sola arma. Chi sopravvive conserva arma, **punti scudo ancora integri** e
   abilità consumabili non usate. Chi muore perde arma e scudo, ma conserva crediti e abilità non
   usate. La vita base torna a 100 a ogni round; lo scudo non si rigenera. Il rimborso esiste solo
   nella finestra acquisti corrente e solo per la dotazione posseduta in quella finestra: non è un
   rimborso storico e non è ripetibile. I punti scudo si rimborsano in proporzione a quelli
   integri. Un'arma tenuta va venduta prima di comprarne un'altra: la sostituzione non distrugge
   più il valore. Munizioni e ricarica appartengono all'arma.
5. **Listino founder.** Guardiana 0, Vipera 300, Mangusta 800, Pompa 850, Fiamma 950, Gheppio
   1.000, Tempesta 1.400, Venti 1.800, Falco 2.200, Lunare 2.500, Boia 2.700, Ciclone 3.900; scudo
   leggero 400, pesante 800. Statistiche di combattimento invariate. La validazione è automatica
   (`tests/economy.test.ts`): listino esatto, TTK reale, nessuna pistola/fucile più economico che
   domini un altro su danno, portata, ciclo e munizioni, acquisti founder compatibili con i redditi.
6. **Bot.** Stessi prezzi, crediti e tetto del giocatore. La roster sceglie un piano unico dalla
   media dei crediti (full ≥ 3.300, force ≥ 2.000, half ≥ 1.300, pistol ≥ 700, altrimenti eco),
   vende l'arma tenuta prima della sostituzione e compra in modo deterministico. I bot non
   comprano abilità non simulate.
7. **Menù acquisti.** Crediti personali e dei compagni, dotazione di ogni corpo, prezzi, rimborsi
   con importo, countdown, minimo del round successivo e bonus sconfitta in corso. Stile invariato.

Conseguenze: `PVP` e `ECONOMY` sono l'unica fonte dei numeri; `src/sim/pvp.ts` applica pagamenti,
equipaggiamento, piani dei bot e formato; `src/ui/buy.ts` mostra i dati; `src/render/telegraph.ts`
ridisegna l'arco quando un'arma comprata cambia portata e cono. Test: `tests/pvp.test.ts`,
`tests/economy.test.ts`, `tests/buy.test.ts`, `tests/buyPhase.test.ts`, `tests/weapons.test.ts`.
Suite completa: 213 test verdi su 19 file. La partita è ancora locale: il match server non esiste.

## D19 — Talismano A sgombro, cespugli e muri continui · 9 dic 2026 · implementata

L'altare di A era un blocco 3,2 × 3,2 m centrato su (-19, -8): copriva il basamento del talismano.

1. **Dispositivo leggibile.** L'altare diventa una pedana bassa 3,4 × 1,5 × 1,0 m sul bordo nord del
   sito (-20, -11,3), fuori dal disco del dispositivo. Un test impone che nessun prop solido stia
   entro 2,6 m dal centro di un sito.
2. **Cespugli.** L'occultamento segue la sagoma arrotondata del fogliame con margine 0,20 m
   (`BUSH.footprintPad`) invece del rettangolo autore: ogni cespuglio nasconde tutta l'area visibile
   e il primo passo fuori espone. La resa ha una gonna opaca che riempie l'impronta e nove corone
   sovrapposte, senza buchi verso il pavimento.
3. **Muri.** Base e corpo condividono il perimetro, la cornice scura è più larga e la lastra chiara
   copre tutta l'impronta: le lastre adiacenti si toccano, quindi niente fessure scure che si leggono
   come perforazioni. Le vecchie scanalature decorative sulla sommità sono state rimosse.
4. **Feedback locale.** Il corpo del giocatore dentro un cespuglio è semitrasparente (opacità 0,5)
   e torna opaco appena esce, con anello verde e chip HUD già presenti. Ogni corpo usa copie private
   dei materiali (`ownMaterial`), quindi la cache di famiglia resta immutabile. In modalità fantasma
   il corpo ignora il depth test: le corone del cespuglio non lo nascondono al giocatore.

Limite: le correzioni visive sono verificate su desktop; non c'è ancora una prova su telefono.

## D20 — Avvio PWA, tre superfici e controlli a tutto display · 9 dic 2026 · implementata

Il founder ha chiesto un'esperienza da gioco nativo: niente hub nel browser mobile, nessun
pulsante di installazione o fullscreen dentro il gioco, nessuna banda fuori partita, parità
competitiva intatta e controlli che possano usare anche lo spazio eccedente.

1. **Flusso di avvio unico.** `src/core/startup.ts` risolve tre stati da fatti puri:
   `INSTALL_REQUIRED` (scheda browser mobile), `ROTATE_REQUIRED` (app installata in verticale),
   `GAME_READY` (app installata in orizzontale, oppure browser desktop). `src/main.ts` è ora solo
   la shell; `src/game.ts` (renderer, scena, hub) viene importato dinamicamente solo in
   `GAME_READY`. Non esiste un flag URL pubblico: il percorso desktop è la classe del dispositivo,
   non un bypass. Un'app installata in verticale non costruisce il gioco.
2. **Installazione onesta.** La schermata di ingresso ha un solo pulsante «Aggiungi alla Home».
   Android usa `beforeinstallprompt` quando esiste; iOS mostra la guida Condividi → Aggiungi alla
   schermata Home; gli altri browser spiegano il menu. Un messaggio di successo compare solo dopo
   un evento reale (`userChoice` accettato o `appinstalled`). L'hub non contiene più pulsanti di
   fullscreen o installazione, istruzioni o avvisi di browser.
3. **PWA e cache.** Il manifest passa da `fullscreen` a `standalone` con
   `display_override: [standalone, minimal-ui]`: sparisce il conflitto che faceva rifiutare il
   gioco all'app installata. `isInstalled` accetta `standalone`, `minimal-ui`,
   `window-controls-overlay` e `navigator.standalone` iOS; **non** accetta il solo display-mode
   `fullscreen`. Il service worker ha cache versionata (`v2`), precache della shell, navigazione
   network-first e controllo aggiornamenti al ritorno in primo piano. Nessun reload automatico
   durante una partita.
4. **Orientamento.** Solo l'avvio è governato: installata + verticale → schermata animata «Ruota il
   dispositivo per giocare» senza pulsanti; orizzontale → hub automatico. Dopo `GAME_READY` il gate
   non si riattiva. Durante una partita la rotazione ridimensiona le superfici e lascia girare la
   simulazione: round, punteggio, timer, penalità e AFK non si azzerano. Rimossi richiesta di
   fullscreen, `screen.orientation.lock` e `scrollTo` di ripiego.
5. **Tre superfici.** `computeViewport` restituisce app viewport, scena e scala UI. Durante il
   combattimento la scena è il più grande 16:9 centrato e le aree eccedenti sono nere `#000000`
   (mai blu, senza bordi decorativi). Fuori dal combattimento la scena riempie l'app viewport:
   hub, armeria, personaggio, impostazioni e risultati non hanno bande. HUD e pannelli sono
   fratelli della scena, non figli del rettangolo 16:9. La camera competitiva resta a fov 42°,
   distanza e aspetto fissi; il campo visivo non cambia. Fuori partita la camera dell'hub adatta
   solo la distanza all'aspetto, senza deformare la scena.
6. **Controlli e touch.** `InputController` è legato all'app viewport, non alla scena. Stick,
   attacco, passo e menu possono stare nelle aree nere; le basi sono clampate alle safe area
   (`env(safe-area-inset-*)`) senza cambiare raggio, deadzone, curva o sensibilità. La mira con
   puntatore continua a usare il rettangolo del canvas per la conversione schermo→mondo. Il preview
   della personalizzazione controlli usa l'aspetto reale del display.

Conseguenze: nuovi `src/main.ts`, `src/game.ts`, `src/core/startup.ts`, `src/ui/startup.ts`;
`src/pwa.ts` riscritto; `src/core/viewport.ts` esteso; `index.html` con HUD fuori dallo stage;
`public/manifest.webmanifest` e `public/sw.js` aggiornati. Test: `tests/startup.test.ts`,
`tests/pwa.test.ts`, `tests/viewport.test.ts`; suite completa **220 test su 20 file**. Screenshot
comparativi in `docs/shots/`. Limiti: nessun dispositivo fisico, nessun prompt reale Android/iOS;
la rotazione è stata verificata con viewport simulati, non con il sensore di un telefono.

## D21 — Sessione hub → matchmaking → partita, disciplina e warm-up · 9 dic 2026 · implementata (client locale)

Il founder ha chiesto che il percorso fuori partita sia un unico flusso professionale, che l'AFK
non sia aggirabile dal menu e che la sessione locale contro bot sia dichiarata, non mascherata da
matchmaking online. La simulazione competitiva, il regolamento, la mappa e l'economia non cambiano.

1. **Macchina di sessione pura.** `src/core/session.ts` possiede gli stati `HUB`, `MATCHMAKING`,
   `MATCH_FOUND`, `ACCEPTANCE`, `WARMUP`, `TEAM_PRESENTATION`, `BUY_PHASE`, `LIVE_MATCH`,
   `MATCH_END`, `RECONNECTING`, `CANCELLED` e transizioni validate. Il tempo è passato dall'esterno:
   nessuna schermata crea timer. Valori in `SESSION_TIMINGS`: ricerca 2,8 s, trovata 1,2 s,
   accettazione 15 s, warm-up 45 s, presentazione 8 s, avviso annullamento 2 s, riconnessione 4 s.
   `src/session/localSession.ts` è l'unico adapter di test: riempie la roster con 7 bot etichettati
   e li fa confermare; non finge utenti online.
2. **Menu unico e non sospensivo.** In partita la topbar ha un solo pulsante (`Menu`). Il menu
   offre Riprendi, Impostazioni, Controlli, Abbandona partita; personaggio e armeria restano
   raggiungibili solo dall'hub. Aprire il menu blocca gli input ma **non** la simulazione: il frame
   continue a chiamare `flow.tick`, il round e l'AFK proseguono, il timer scende mentre il menu è
   aperto. Il testo del menu lo dichiara.
3. **AFK e abbandono.** `src/core/afk.ts` usa un orologio wall-clock (`rawDelta`) e
   `activityPulse` emesso solo da eventi trusted nuovi; input mantenuti, rotazione, cambio app,
   reload e chiusura non azzerano l'inattività. Avviso a 60 s, rimozione a 80 s, una sola
   violazione per sessione. La penalità segue la scala founder: 1ª gratuita, 2ª 5 min, 3ª 10,
   4ª 20, poi raddoppio. Annullare la ricerca, mancata accettazione, timeout del warm-up e partita
   conclusa non producono strike; disconnessione, abbandono e AFK sì. Il lease di sessione
   (`src/session/lease.ts`) distingue una ricarica durante una partita competitiva: il boot entra
   in `RECONNECTING`, poi chiude in `CANCELLED` con una sola violazione `disconnect`.
4. **Warm-up reale e isolato.** `PvpMatch.warmup` abilita una palestra nella stessa simulazione:
   respawn 2 s, munizioni infinite, nessun credito, punteggio, statistica o bomba, nessun costo di
   economia. I bot sono visibili solo per addestramento (`enemyIntelAllowed`); non esistono
   obiettivi di round. Dopo il warm-up `beginCompetitiveMatch` resetta integralmente stato,
   economia, round, equipaggiamento e bomba: nessun residuo entra nella partita.
5. **Presentazione e accettazione.** La conferma mostra 8 indicatori, un solo pulsante, countdown
   di 15 s e attende tutti; chi ha già accettato viene rimesso in coda se il gruppo non si completa.
   La presentazione dura 8 s a tutto schermo, mostra mappa, modalità, Attaccanti/Difensori, nomi,
   indicatore “TU” e il personaggio effettivo; nessun rank, livello o banner inventato. I bot sono
   sempre etichettati `BOT` e la UI ripete “sessione di test locale”.
6. **Disciplina separata dalla UI.** `src/core/discipline.ts` è l'unico proprietario di strike,
   attese, sessione e deduplica `sessionId:kind`; la UI legge solo `status()`. Il record autorevole
   vive in memoria per la sessione corrente; il mirror `projectgame.discipline.v2` è **provvisorio**
   e non è autoritativo: un client può modificarlo. Il seam `DisciplineStore` è il punto da
   sostituire con un adapter server.

**Contratto server richiesto (non implementato).** Il server deve: identificare il giocatore con un
account verificato; emettere `sessionId` e orologio autorevoli; possedere il lease della partita e
la finestra di riconnessione; decidere accettazione, AFK e abbandono; deduplicare gli eventi per
`sessionId:kind`; applicare la stessa scala di attese; rimettere in coda chi aveva accettato quando
il gruppo fallisce; non accettare mai il mirror localStorage come prova. Finché manca, il gioco
mostra “sessione di test locale” e la disciplina è dichiarata provvisoria.

Conseguenze: nuovi `src/core/session.ts`, `src/core/discipline.ts`, `src/session/localSession.ts`,
`src/session/lease.ts`, `src/ui/sessionScreens.ts`, `src/ui/generalSettings.ts`, `src/ui/hub.ts`
riscritto e `src/session.css`; `src/sim/pvp.ts` e `src/sim/skirmish.ts` estesi per il warm-up;
`src/game.ts` collega flusso, menu non sospensivo, AFK e penalità. Test: `tests/session.test.ts`,
`tests/discipline.test.ts`, `tests/warmup.test.ts`. Verifica browser: hub → ricerca → accettazione
→ warm-up → presentazione → acquisti, timer che scende con menu aperto, AFK che espelle dal menu,
reload competitivo con un solo strike. Limiti dichiarati: nessun server, nessuna riconnessione
riprendibile in locale, nessun test su dispositivo fisico; la protezione AFK non è un anti-cheat e
non viene presentata come tale.

## Decisioni ancora aperte

1. Timing definitivi del 4v4 — implementati come in D18; resta il playtest umano del ritmo.
2. Set iniziale di abilità e classi di armi: il brief elenca sei classi come proposta, non come
   decisione finale.
3. Dissociazione tra corporatura e hitbox: il brief impone che ogni personalizzazione preservi
   hitbox e leggibilità. Resta da definire se la corporatura sia solo estetica (impostazione attuale)
   o accompagnata da compromessi funzionali.
4. Voce e lingua dei doppiaggi, se previsti.
