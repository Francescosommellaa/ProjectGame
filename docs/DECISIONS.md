# Decisioni

Registro vincolante. Le decisioni nascono dal brief (`BRIEF.md`) o da approvazione esplicita del
founder; ogni voce è datata. Una decisione nuova non cancella una precedente: la sostituisce e la
vecchia resta leggibile con il motivo del cambio.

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


## Decisioni ancora aperte

1. Timing definitivi del 4v4 (durata round, tempi artefatto, round per vittoria) — proposti in
   `COMPETITIVE_RULEBOOK.md`, da validare in playtest.
2. Set iniziale di abilità e classi di armi: il brief elenca sei classi come proposta, non come
   decisione finale.
3. Dissociazione tra corporatura e hitbox: il brief impone che ogni personalizzazione preservi
   hitbox e leggibilità. Resta da definire se la corporatura sia solo estetica (impostazione attuale)
   o accompagnata da compromessi funzionali.
4. Voce e lingua dei doppiaggi, se previsti.
