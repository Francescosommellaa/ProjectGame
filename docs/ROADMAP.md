# Roadmap

Il brief chiede fondamenta verificabili, non una demo che finge di essere un gioco. Ogni incremento
qui sotto produce qualcosa che si può aprire, usare e misurare. Uno stato `fatto` richiede che i
criteri di accettazione siano stati eseguiti davvero; ciò che non è stato verificato resta
`pendente` con il motivo.

Legenda stato: **fatto** · **in corso** · **pendente** · **bloccato**.

## I0 — Fondamenta · fatto

Consegna: archivio del prototipo, nuovo albero, toolchain `Vite + TypeScript + Three.js`,
CI, documentazione fondativa, brief salvato.

Accettazione eseguita:

- `npm run typecheck` → 0 errori.
- `npm test` → 24 test verdi (viewport, simulazione, contratti materiali/personaggio).
- `npm run build` → build di produzione riuscita.
- Documenti `BRIEF`, `AGENTS`, `DECISIONS`, `ROADMAP`, `SPEC_TRACEABILITY`, `ART_DIRECTION`,
  `STYLE_CONTRACT`, `TECHNICAL_ARCHITECTURE`, `CHARACTER_SYSTEM`, `GAME_DESIGN` presenti.

## I1 — Core Technology · in corso

Consegna: renderer 3D, Material System centralizzato, camera competitiva fissa, arena con collisioni
coincidenti con la geometria, input touch + mouse/tastiera, movimento con accelerazione e sprint a
stamina, personaggio parametrico con rig, skinning, blend shape e animazioni mixate.

Fatto e verificato:

- Stage 16:9 con campo visivo identico su 10 formati; test dedicato.
- Movimento: accelerazione, normalizzazione diagonale, frenata, collisioni, limiti, determinismo.
- Sprint a raffica con costo, drain, recupero, cooldown e blocco con stamina insufficiente.
- Materiali: 10 famiglie registrate, nessun materiale costruito fuori da `materials.ts`.
- Personaggio: 19 ossa, 3 morph target facciali, 3 acconciature per sesso geometricamente distinte,
  pesi di skinning normalizzati, 3 clip di locomozione con blending per velocità.
- Hub d'ingresso: stati `hub`/`play`, camera d'ingresso con orbita lenta, azioni reali
  (Entra nell'arena, Banco personaggio, cambio presentazione PvE/PvP), ritorno con Esc.
- HUD leggibile: pannello vita/stamina numerico, chip della fase d'attacco, minimappa dell'arena,
  piastre di alleati e nemici, vignetta di danno, avviso di rientro.
- Controlli: due stick (sinistro movimento, destro mira + attacco), dinamici o fissi, invertibili e
  riposizionabili dal pannello Controlli; layout persistente per browser. L'attacco si ripete in
  tenuta, sempre con mira manuale.
- Costo dell'interfaccia controllato: scritture DOM solo al cambio di valore, pannello debug a 5 Hz,
  minimappa non ridisegnata fuori dalla partita, vettori di mira e stato di presentazione riusati
  fra i frame, ombre a 1024 su puntatore coarse.
- Movimento: throttle analogico dello stick (si cammina a mezza inclinazione), virata a velocità
  angolare limitata, interpolazione di posizione e facing fra gli step della simulazione.
- Movimento: risposta in ~60 ms, inversione di 180° in ~50 ms, flusso tangenziale su muri e spigoli
  (il corpo gira intorno allo spigolo invece di incastrarsi), virata del corpo verso la corsa
  quando non c'è mira manuale.
- Passo direzionale sterzabile: 0,17 s, 12,4 m/s, sterzata 9 rad/s, costo 18, cooldown 0,52 s,
  buffer 0,18 s. Disponibile da fermo e in recupero, rifiutato in carica/colpo. Un solo controllo:
  pressione = passo, tenuta = scatto. HUD: anello sul pulsante quando il passo è pronto.
- Attacco senza radice: la mobilità in carica/colpo/recupero è dichiarata dall'arma (~0,82–1,0).
  Attaccare non toglie il movimento, quindi uno scambio ha una via d'uscita.
- Copertura reale: la linea di vista degli stessi ostacoli ferma il colpo; i muri alti parano, le
  casse basse no. Peek-and-hit possibile.
- Bot del drill con percezione umana: 9 m + linea di vista, memoria 1,3 s, reazione 0,45 s, mira a
  cadenza 0,18 s, think 1,05–1,55 s, velocità 0,82 del giocatore. Niente onniscienza, niente
  colpi attraverso i muri.
- Combattimento (anticipo I2): macchina `windup`/`active`/`recovery` in `src/sim/combat.ts`, colpo
  hitscan con cono di mira per arma (portata 4,5–22 m), facing impegnato al commit, un colpo per
  bersaglio, nessun fuoco amico.
- Telegrafia delle tre fazioni: cono a terra costruito dagli stessi numeri della simulazione, con
  linguaggio carica/colpo/recupero e colori oro/menta/rosso brace. Per il giocatore l'arco resta
  visibile anche a riposo e mostra la mira manuale corrente.
- Drill di addestramento: giocatore + alleato + due sentinelle, respawn 3 s, bot deterministici;
  le sentinelle usano il passo in ingaggio e in ritirata con lo stesso gate del giocatore.
- Mappa competitiva Emberhold 4v4: attaccanti/difensori, A/B/mid, cespugli e visibilità.
- Verifica: `npm run typecheck` 0 errori, `npm test` verdi (aggiunti `tests/map.test.ts`,
  `tests/skirmish.test.ts`, `tests/geometry.test.ts`, `tests/combat.test.ts`,
  `tests/movement.test.ts` e `tests/controls.test.ts`), `npm run build` riuscita (warning chunk
  >500 kB invariato).

Pendente e dichiarato:

- Benchmark 60 FPS su smartphone fisici: richiede dispositivi reali.
- LOD di gameplay e compatibilità: non ancora implementato (nessun asset oltre il master).
- Audio, particelle, feedback di impatto: appartengono a I2/I8.
- Anteprima pubblica raggiungibile: build pronta; la pubblicazione richiede autorizzazione.

## I1b — Emberhold, mappa competitiva e skirmish bot · fatto

Consegna: prima mappa originale 4v4, dati di collisione/occlusione/navigazione da un'unica griglia,
linea di vista e cespugli, presentazione Brawl-style, minimappa tattica e prova 4v4 contro bot.

Fatto e verificato:

- Emberhold 60 × 46 m su griglia 2 m: A/B/mid/spawn, A lunga, B tunnel, A short, B finestra, link
  difensori e hold point. 385 celle percorribili, 1.337 celle di navigazione, 0 orfane.
- Linea di vista bloccata solo da geometria ≥ 1,7 m; 16/16 coppie di spawn non si vedono.
- Cespugli con occultamento, prossimità 2,1 m, reveal 0,85 s su attacco e 1,3 s su danno.
- Quattro attaccanti (giocatore + 3 bot) contro quattro difensori; corsie, hold, lurk, rotazioni,
  strafe, memoria breve e reazioni ritardate. I bot usano solo la visibilità legittima.
- Presentazione: pavimenti tinti per zona, muri con cornice scura e lastra chiara, anello perimetrale
  basso per la camera fissa, altare a A, santuario con braciere a mid, cristalli e stendardi ai siti,
  cespugli a masse.
- HUD: callout corrente, chip occultamento, minimappa con soli attori visibili.
- Test: `npm test` 61 verdi; connettività, spawn, LoS, bush, corsie, determinismo e assenza di
  clipping coperti; merge geometrico corretto per geometrie non indicizzate.
- Verifica: typecheck 0, build riuscita, prova visiva in browser del rendering.

Pendente:

- Bomba/artefatto, timer, round, cambio lato e condizioni di vittoria (vedi
  `COMPETITIVE_RULEBOOK.md`).
- Playtest umano del ritmo e del bilanciamento delle corsie.
- Visibilità autorevole lato server: oggi è applicata nel client della prova bot.

## I3a — Competitive foundation stabilization · fatto (8 dic 2026)

Consegna: consolidare l'identità da shooter tattico con regolamento competitivo reale, senza nuove
funzionalità estranee e senza toccare grafica, hub, armeria o direzione artistica.

Fatto e verificato:

- **Macchina a stati del round** (`src/sim/pvp.ts`): preparazione, combattimento, post-plant, fine
  round, cambio lato, fine partita, con overtime. Ogni transizione ha un solo punto di decisione.
- **Vittoria dopo la piantagione corretta**: eliminare gli attaccanti non assegna più il round ai
  difensori quando la bomba è piantata; solo disinnesco o detonazione chiudono il round.
- **Cambio lato** dopo esattamente 4 round complessivi (qualunque punteggio) e, in overtime, dopo
  ogni round; economia ed equipaggiamento azzerati al cambio di metà.
- **Fine partita definitiva**: prima a 5 round, overtime sul 4-4 con vittoria a +2, stato terminale
  senza nuovi round automatici, schermata conclusiva con statistiche e due azioni. I numeri del
  formato sono stati poi portati al formato mobile in I3b.
- **Fase acquisti reale e isolata**: nessun colpo, danno, abilità o interazione con la bomba;
  nessuna informazione sugli avversari; barriere di spawn con collisione vera (sprint e passo
  compresi), rimosse nello stesso tick in cui il negozio chiude e parte il timer di round;
  buffer di attacco azzerati alla transizione. Stesse regole per i bot. Test: `tests/buyPhase.test.ts`.
- **Identità di squadra separata dal ruolo** (`src/sim/teams.ts`): `alpha`/`bravo` sono roster,
  `attack`/`defend` sono ruoli scambiabili. I bot vengono riassegnati al nuovo ruolo al cambio lato.
- **Bomba**: proprietà del portatore, caduta alla morte, raccolta volontaria del giocatore, piantagione
  solo nei siti e solo dal portatore, interruzioni per movimento/morte/rilascio, disinnesco congelante
  il fusibile, azione contestuale dedicata (pulsante touch + E).
- **Economia**: credito di eliminazione assegnato una volta a chi mette KO, munizioni e ricarica
  resettate al cambio d'arma, scudo non impilabile, acquisti chiusi fuori dalla preparazione, reset
  completo di denaro/armi/scudi/abilità all'ingresso in partita.
- **Armi coerenti con l'armeria**: la cadenza mostrata è il ciclo reale di fuoco, il falloff mostrato
  è quello applicato, la mobilità è applicata alla locomozione.
- **Abilità**: nessuna è simulata; il negozio non le vende e le mostra come «In arrivo».
- **PWA**: rilevamento `fullscreen` allineato al manifest (superato da I3c/D20), icone 192/512/maskable, `display_override`,
  service worker dell'app shell, apple-touch-icon, safe area CSS, viewport invariato.
- **AFK**: il menu di pausa non azzera più il cronometro; l'avviso è sopra il menu e la penalità scatta
  solo alla scadenza. Logica estratta in `src/core/afk.ts` e testata.
- Test: **146 verdi** su 15 file, incluse regressioni dedicate a ogni difetto corretto.

Pendente e dichiarato:

- Autorità server su round e obiettivo: il multiplayer resta non implementato.
- Formato numerico: aggiornato dal founder il 9 dicembre 2026 in I3b (prima a 5, cambio lato a 4,
  overtime sul 4-4 con 4.500 per round).
- Abilità: contenuto pianificato, non simulato.
- Verifica su dispositivi fisici: non eseguita.

## I3b — Mobile competitive format ed economia · fatto (9 dic 2026)

Consegna: formato corto e economia accelerata approvati dal founder, senza toccare combattimento,
armi (statistiche), mappa, layout o direzione artistica.

Fatto e verificato:

- **Formato**: prima a 5, cambio lato dopo esattamente 4 round, 4-4 → overtime, cambio lato a ogni
  round overtime, vittoria a +2, 4.500 crediti e loadout pulito per round overtime.
- **Economia**: 800 iniziali, tetto 7.000, vittoria 3.000, prima sconfitta 2.400, seconda e
  successive 2.900, eliminazione 200, piantagione 300 a ogni attaccante, disinnesco 0, ridotta
  1.000 per i sopravvissuti senza obiettivo. La vittoria e il cambio lato azzerano la serie.
- **Equipaggiamento**: una sola arma; sopravvissuti con arma, scudo residuo e abilità non usate;
  morte perde arma e scudo ma non crediti e abilità; rimborso solo nella finestra acquisti
  corrente, scudo rimborsato in proporzione; arma tenuta da vendere prima della sostituzione;
  munizioni e ricarica legate all'arma.
- **Listino founder applicato** senza modificare le statistiche di combattimento, con validazione
  automatica di prezzi, TTK e assenza di dominanza a prezzo inferiore.
- **Bot**: stessi prezzi, crediti e tetto; piano di roster unico (pistol, eco, half, force, full).
- **Menù acquisti**: crediti personali e dei compagni, dotazione, prezzi, rimborsi, countdown,
  minimo del round successivo e bonus sconfitta.
- **Telegraph**: l'arco viene ridisegnato quando un'arma comprata cambia portata e cono.
- Test: `tests/economy.test.ts` più le regressioni aggiornate di round, acquisti e armi;
  **213 test verdi su 19 file**, typecheck 0 errori, build di produzione riuscita.

Pendente e dichiarato:

- Playtest umano del ritmo economico e dei force buy.
- Autorità server su round, economia e acquisti: il multiplayer non è implementato.

## I3c — PWA, flusso di avvio e superfici responsive · fatto (9 dic 2026)

Consegna: ingresso da gioco nativo su mobile, nessun hub nel browser, nessun pulsante di
installazione o fullscreen nell'hub, campo competitivo intatto e interfaccia a tutto display.

Fatto e verificato:

- **Flusso**: `INSTALL_REQUIRED` / `ROTATE_REQUIRED` / `GAME_READY` in `src/core/startup.ts`;
  `game.ts` importato solo in `GAME_READY`. Nel browser mobile l'hub non esiste nel DOM.
- **Installazione**: schermata con un solo pulsante; prompt Android quando disponibile, guida iOS
  Condividi → Aggiungi alla schermata Home, guida menu per gli altri browser; nessun successo
  simulato. Hub senza «Schermo intero», «Aggiungi alla Home», istruzioni o avvisi.
- **PWA**: manifest `standalone` con `display_override`, icone 192/512/maskable, Apple Touch Icon
  180, meta iOS, safe area, service worker `v2` con navigazione network-first e controllo
  aggiornamenti senza reload in partita. `fullscreen` del browser non è più prova di installazione.
- **Orientamento**: installata in verticale → schermata animata senza pulsanti; orizzontale → hub
  automatico. In partita la rotazione non resetta round, punteggio, timer o AFK: verificato che il
  timer acquisti continua a scendere (9,50 → 8,75 s) e il round resta 1.
- **Superfici**: hub, armeria, personaggio, impostazioni e risultati usano il 100% del display
  (scena = app viewport). In combattimento la scena è 16:9: a 900×406 lo stage è 722×406 a x=89,
  nero ai lati; a 1024×768 è 1024×576 a y=96, nero sopra e sotto. Nessuna banda blu.
- **Controlli**: a 900×406 joystick a x≈90 (bordo scena/area nera) e attacco a x≈819 (area nera
  destra), HUD su tutta l'app; il preview controlli usa l'aspetto reale (294×133 su 900×406).
- **Screenshot**: `docs/shots/` con hub 16:9, 18:9, 19,5:9, 20:9, 21:9, 16:10, 4:3; installazione
  Android/iOS e guida iOS; rotazione; PWA in orizzontale; combattimento 20:9, 4:3 e verticale;
  armeria, impostazioni, personaggio e risultati.
- **Verifiche**: typecheck 0 errori, **220 test verdi su 20 file**, build di produzione riuscita.

Pendente e dichiarato:

- Nessun telefono o tablet fisico: safe area reale, notch, Dynamic Island e sensore di rotazione
  restano non misurati.
- Nessun prompt di installazione reale Android né installazione reale iOS: la guida e il flusso
  sono verificati con UA e `navigator.standalone` simulati.
- Prestazioni mobile non misurate (il browser cloud ha reso a pochi FPS, dato non valido come
  benchmark).

## I3d — Flusso di sessione, AFK e warm-up · fatto (9 dic 2026)

Consegna: percorso hub → ricerca → conferma → riscaldamento → presentazione → acquisti → partita,
menu unico non sospensivo, AFK non aggirabile e sessione locale contro bot dichiarata.

Fatto e verificato:

- **Macchina di sessione pura** in `src/core/session.ts`, con adapter `LocalSessionAdapter` e
  lease di riconnessione separati. Stati: HUB, MATCHMAKING, MATCH_FOUND, ACCEPTANCE, WARMUP,
  TEAM_PRESENTATION, BUY_PHASE, LIVE_MATCH, MATCH_END, RECONNECTING, CANCELLED.
- **Hub v2**: personaggio centrale, profilo in alto a sinistra, impostazioni in alto a destra,
  armeria/personalizzazione e modalità/mappa vicino a Gioca, Gioca in basso a destra. Nessun
  numero tecnico o duplicato.
- **Ricerca e conferma**: 7 bot dichiarati, tempo trascorso, Annulla senza penalità; 8 indicatori,
  countdown 15 s, un solo Accetta, attesa di tutti. Timeout del gruppo senza strike.
- **Warm-up**: simulazione reale per 45 s, respawn 2 s, munizioni infinite, zero crediti/punteggio/
  statistiche/bomba, nemici visibili solo per addestramento; reset completo prima della partita.
- **Presentazione**: 8 s a tutto schermo con mappa, modalità, Attaccanti/Difensori, nomi, «TU» e
  personaggio effettivo; nessun rank o livello inventato.
- **Menu unico**: topbar con il solo Menu; Riprendi, Impostazioni, Controlli, Abbandona partita.
  Il menu blocca gli input ma non la simulazione: timer e round continuano.
- **AFK e disciplina**: avviso 60 s, uscita 80 s, una violazione per sessione, scala 0/5/10/20 min
  e raddoppio; servizio separato dalla UI e mirror locale dichiarato provvisorio.
- **Verifiche**: typecheck 0, **240 test verdi su 23 file**, build di produzione riuscita. Browser:
  flusso completo fino agli acquisti, timer 4 s → 3 s con menu aperto, AFK che espelle dal menu con
  un solo strike, reload competitivo con `disconnect` e un solo strike. Screenshot in `docs/shots/`
  (`session-hub`, `session-matchmaking`, `session-acceptance`, `session-warmup`,
  `session-presentation`, `session-buy`, `session-menu`).

Pendente e dichiarato:

- Nessun server: autorità su sessione, accettazione, AFK e sanzioni resta futura (contratto in
  `DECISIONS.md` D21). La riconnessione locale non riprende la partita.
- Nessun test su dispositivo fisico; il browser cloud ha reso a pochi FPS.
- Il warm-up non ha una schermata di addestramento dedicata fuori dalla mappa competitiva.

## I2 — Combat · in corso

Armi da fuoco (12 in 6 classi), tre fasi, cono di mira, falloff, munizioni e ricarica, knockback e
copertura sono implementati. Restano abilità con effetto, duello 1v1 e il banco di bilanciamento.

Consegna: sei classi di armi come stili con parametri centralizzati, macchina
carica/attivo/recupero, hitbox autoritative, proiettili, knockback con rendimenti decrescenti,
7 famiglie di abilità, bot con percezione e latenza, arena di addestramento, duello 1v1, harness di
bilanciamento.

Accettazione prevista:

- Nessun matchup supera il 60/40 a pari abilità nei duelli simulati.
- Un giocatore in controllo può completare un duello senza subire danni (test headless dedicato).
- Ogni attacco ha anticipazione leggibile e finestra di punizione.
- Bot: nessuna informazione non disponibile a un umano; difficoltà basata sulle decisioni.

## I3 — Competitive Vertical Slice · in corso (solo client/bot)

Consegna: mappa con A/B/Mid/spawn/rotazioni (fatta in I1b), LoS e fog of war calcolate sul server,
server autoritativo con prediction/reconciliation/interpolazione, round, artefatto, cambio lati,
HUD competitivo, riconnessione. Oggi esistono mappa, LoS, cespugli, bot, round, artefatto, cambio
lati, overtime ed economia in locale; mancano server, riconnessione e autorità.

Accettazione prevista:

- Due client reali in stanze separate non ricevono mai la posizione di un nemico non visibile
  (ispezione del traffico, non solo del rendering).
- Hit, danni e attivazione artefatto sono decisi dal server.
- Round, cambio lato e condizioni di vittoria coperti da test di integrazione.
- Latenza simulata 120 ms: il movimento locale resta reattivo e la riconciliazione non corregge
  oltre la soglia dichiarata.

Blocco noto: hosting del game server (serve un account; vedi `DECISIONS.md` D4).

## I4 — Character e Hub · pendente

Creator completo con salvaguardia persistente, tre skin iniziali, armeria, abilità, inventario,
profilo, hub con personaggio 3D centrale, transizioni e feedback. Include preset, randomizzazione,
reset e rotazione (già presenti nel banco personaggio come base). La base d'ingresso dell'hub è
già in I1; qui arrivano le sezioni e la persistenza.

## I5 — Single Player · pendente

Primo mondo, biomi, creature comuni/élite, miniboss, boss a fasi, risorse, forzieri, crafting,
missioni, progressione della difficoltà.

## I6 — Online Services · pendente

Account, MMR, piazzamenti, stagioni, classifiche, storico, statistiche, riconnessione, abbandoni,
segnalazioni, anti-cheat e sanzioni proporzionate.

## I7 — Live Service · pendente

Battle Pass estetico, shop cosmetico, nuove mappe, mondi, skin, abilità e contenuti stagionali.

## I8 — Polish · pendente

Ottimizzazione, bilanciamento, animazioni, audio, effetti, accessibilità, UX, playtest, stabilità,
rifinitura artistica.

## Documenti

| Documento | Stato |
| --- | --- |
| `BRIEF.md` | brief integrale, vincolante |
| `DECISIONS.md` | decisioni D1–D7 + aperte |
| `SPEC_TRACEABILITY.md` | ogni sezione del brief mappata |
| `ROADMAP.md` | questo file |
| `ART_DIRECTION.md` | identità visiva |
| `STYLE_CONTRACT.md` | materiali, budget, fairness |
| `TECHNICAL_ARCHITECTURE.md` | moduli, autorità, hosting |
| `CHARACTER_SYSTEM.md` | anatomia, blend shape, rig, sculpt |
| `GAME_DESIGN.md` | pilastri, modalità, economia |
| `COMBAT_SYSTEM.md` | regole vincolanti, implementazione I2 |
| `MAP_DESIGN.md` | Emberhold implementata; round e bomba in `pvp.ts` |
| `MULTIPLAYER_ARCHITECTURE.md` | autorità e visibilità, implementazione I3 |
| `COMPETITIVE_RULEBOOK.md` | round, bomba, lati e overtime implementati in locale |
| `BALANCING.md` | valori attuali e metodo |

I documenti di sistema distinguono regole decise, parti implementate e parti ancora proposte. Mappa,
round, artefatto ed economia sono implementati nel client di prova; il multiplayer online resta
dichiarato come non disponibile.
