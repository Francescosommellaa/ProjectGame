# ProjectGame

**Shooter tattico 3D competitivo, browser-first e mobile-first.** Visuale dall'alto inclinata, mira
manuale, Cerca e Distruggi 4v4 su Emberhold come nucleo competitivo. Il fantasy resta solo
nell'ambientazione: il combattimento è a armi da fuoco, non più a fendenti.

Il brief del founder è l'unica fonte di verità: [`docs/BRIEF.md`](docs/BRIEF.md) (con la nota di
aggiornamento dell'8 dicembre 2026 in testa). Lo stato operativo è in
[`docs/ROADMAP.md`](docs/ROADMAP.md); le regole competitive in
[`docs/COMPETITIVE_RULEBOOK.md`](docs/COMPETITIVE_RULEBOOK.md).

## Comandi

```bash
npm install
npm run dev        # http://localhost:3001
npm run typecheck
npm test
npm run build
```

## Cosa c'è oggi

**Implementato e verificato**

- **Round competitivo completo in locale**: macchina a stati esplicita (`preparation`, `combat`,
  `postPlant`, `roundEnd`, `sideSwap`, `matchEnd`), timer, punteggio per squadra, **prima a 5**,
  cambio lato dopo 4 round, **overtime sul 4-4 con cambio lato a ogni round e vittoria a +2**.
- **Schermata di fine partita**: vittoria/sconfitta, punteggio, eliminazioni/morti/assist per
  giocatore, totali di squadra, «Nuova partita» e «Torna all'hub». La simulazione si ferma
  definitivamente: nessun round riparte da solo e nessuna penalità viene applicata.
- **Percorso di sessione**: hub → ricerca (2,8 s) → conferma (15 s, 8 indicatori) → riscaldamento
  (45 s) → presentazione squadre (8 s) → acquisti → partita. La macchina a stati è pura
  (`src/core/session.ts`), l'adapter locale è separato e i 7 avversari sono bot dichiarati. Il
  riscaldamento usa la simulazione reale, con respawn 2 s, munizioni infinite e nessun effetto su
  crediti, punteggio, statistiche o bomba. La presentazione mostra mappa, modalità, squadre,
  personaggio e «TU», senza rank o livelli inventati.
- **Disciplina di sessione**: AFK a 60 s con avviso e uscita a 80 s, una violazione per sessione,
  scala founder (1ª gratuita, poi 5, 10, 20 minuti e raddoppio). Il mirror locale è dichiarato
  provvisorio; il contratto per il futuro server è in `docs/DECISIONS.md` D21.
- **Carta dell'Eco**: portatore reale, caduta alla morte, raccolta automatica da parte degli
  attaccanti, inserimento automatico di 3 s nei siti, handoff di 0,5 s, disinnesco automatico di
  5 s. Nessun pulsante dedicato: stare nell'area è l'intera azione.
- **Cambio lato e overtime**: al round 4 si invertono lati, economia ed equipaggiamento; sul 4-4
  l'overtime dà 4.500 crediti e un loadout pulito a ogni round, con cambio lato a ogni round.
- **Fase acquisti** di 10 s: nessun colpo, nessun danno, nessuna abilità, nessuna interazione con la
  bomba e nessuna informazione sugli avversari. Barriere reali agli spawn (collisione della
  simulazione, non un limite di UI) chiudono ogni uscita finché il countdown non scade; lo stesso
  tick chiude il negozio, rimuove le barriere e avvia i 90 s di round. Il negozio vende armi e
  scudi; le abilità non ancora simulate non sono in vendita.
- **Economia mobile**: 800 iniziali, tetto 7.000, 3.000 per round vinto, 2.400 alla prima sconfitta
  e 2.900 dalla seconda, 1.000 ai sopravvissuti che non raggiungono l'obiettivo. Eliminazione 200;
  piantagione 300 a ogni attaccante; disinnesco 0. Il negozio mostra crediti dei compagni,
  dotazione, rimborsi e il minimo del round successivo. I bot comprano con gli stessi prezzi e
  crediti, con un piano di squadra (pistol, eco, half, force, full). Munizioni e ricarica sono
  legate all'arma; un'arma tenuta va venduta prima di comprarne un'altra.
- **Squadre**: identità (`alpha`/`bravo`) separata dal ruolo (`attack`/`defend`); roster e spawn si
  scambiano al cambio lato, la rosta no.
- **Avvio a tre stati**: una scheda browser mobile vede solo l'installazione
  (`INSTALL_REQUIRED`), un'app installata in verticale vede la richiesta di rotazione
  (`ROTATE_REQUIRED`), un'app in orizzontale entra nell'hub (`GAME_READY`). Renderer e hub si
  caricano solo in `GAME_READY`: il browser mobile non costruisce l'hub dietro la schermata.
- **PWA reale**: manifest `standalone` (niente più conflitto con il fullscreen del browser), icone
  192/512 + maskable, Apple Touch Icon, safe area, service worker con cache versionata e
  navigazione network-first. Una PWA installata è distinta da una scheda messa in fullscreen.
- **Tre superfici**: app viewport a tutto display, campo competitivo 16:9 fisso solo durante il
  combattimento, HUD e controlli sull'intero display. Fuori partita la scena riempie lo schermo:
  nessuna banda laterale in hub, armeria, personaggio, impostazioni o risultati. Durante il
  combattimento le aree eccedenti sono nere `#000000`, mai blu.
- **Controlli estesi**: joystick, attacco, passo e menu usano anche le aree nere laterali, con
  clamp alle safe area. Le coordinate touch restano separate dalla proiezione della scena 3D.
- **AFK**: avviso reale a 60 s e uscita a 80 s; il menu di pausa **non** sospende né azzera il
  cronometro. Il menu blocca solo gli input: round, timer e simulazione continuano.
- **Cerca e distruggi 4v4 contro 7 bot** che usano solo informazione visibile.
- **Emberhold** 60 × 46 m: A/B/mid, corsie, cespugli, linea di vista, navigazione e collisioni dagli
  stessi dati.
- **Movimento** con accelerazione, sprint a stamina, passo sterzabile, flusso sulle superfici.
- **Combattimento** a tre fasi (`windup`/`active`/`recovery`), cono di mira manuale, falloff per
  distanza, munizioni e ricarica, copertura che ferma i colpi, knockback.
- **Personaggio** parametrico: due basi anatomiche indipendenti, capelli a masse, tre blend shape,
  rig a 19 ossa, skinning pesato, tre clip di locomozione mixate.
- **Hub, armeria e banco personaggio** con camera dedicata e azioni reali.
- **Controlli**: due stick touch (sinistro movimento, destro mira + attacco), inversione, layout
  persistente; WASD, mouse, Spazio/J in tenuta, Shift per passo/scatto, **E** per l'azione bomba.

**Parziale o pianificato**

- Multiplayer online, lobby, account e match server: **non implementati**. Nessun bot viene
  presentato come giocatore.
- Autorità server su visibilità, danni e round: non implementata; la simulazione è pronta a girarci
  (`src/sim/` non dipende da DOM, Three.js o tempo reale).
- Abilità acquistabili: **contenuto pianificato, non simulato**; il negozio le mostra come «In
  arrivo» e non le vende.
- PvE, mondi, creature, crafting, progressione, shop, Battle Pass: pianificati, non presenti.
- Audio: non implementato.

## Controlli

| Azione | Touch | Desktop |
| --- | --- | --- |
| Movimento | stick sinistro (destro se invertiti) | WASD / frecce |
| Mira + attacco | stick destro, puntalo e tienilo | mouse, Spazio o J in tenuta |
| Passo / Scatto | pulsante Passo: tocca = passo, tieni = scatto | Shift: tocca = passo, tieni = scatto |
| Negozio | pulsante Acquisto | B |
| Menu partita (unico in partita) | pulsante Menu | Esc |
| Banco personaggio (solo hub) | pulsante Personaggio | C solo fuori partita |
| Debug | — | F3 o `?debug=1` |

La mira è sempre manuale: nessun codice seleziona un bersaglio.

## Struttura

```
src/core/        matematica, configurazione, viewport, sessione, disciplina, penalità, AFK
src/session/     adapter della sessione locale e lease di riconnessione
src/sim/         simulazione pura: movimento, combattimento, armi, mappa, visibilità, round, bomba
src/render/      renderer, materiali, mondo, mappa, telegraph e camera
src/character/   geometria scultorea, rig, animazione, blend shape
src/input/       layout stick, tastiera, mouse, touch, azione contestuale
src/ui/          HUD, minimappa, negozio, armeria, menu partita, hub, banco personaggio
tests/           contratti e simulazione
docs/            brief, decisioni, architettura, arte, personaggio, roadmap, regolamento
```

## Verifiche eseguite (9 dicembre 2026)

- `npm run typecheck` → 0 errori.
- `npm test` → **240 test verdi, 23 file** (viewport a tre superfici, avvio, movimento, stamina,
  combattimento, armi e munizioni, prezzi founder, economia e scenari di partita, macchina del
  round, bomba, cambio lato, overtime, statistiche, penalità, AFK, PWA, mappa, visibilità, bot,
  sessione, disciplina, warm-up, contratti materiali/personaggio).
- `npm run build` → build di produzione riuscita (warning noto: chunk > 500 kB).
- Verifica funzionale in browser con viewport simulati (16:9, 18:9, 19,5:9, 20:9, 21:9, 16:10,
  4:3), UA mobile simulato e flag `navigator.standalone` simulato; nessun dispositivo fisico
  disponibile. Screenshot in [`docs/shots/`](docs/shots/).
- Flusso di sessione verificato in browser: hub → ricerca → accettazione → warm-up →
  presentazione → acquisti, con timer che scende a menu aperto, AFK che espelle dal menu e reload
  competitivo che produce un solo strike. Screenshot: `session-hub`, `session-matchmaking`,
  `session-acceptance`, `session-warmup`, `session-presentation`, `session-buy`, `session-menu`.

## Limiti dichiarati

- **Nessun test su smartphone fisico**: i 60 FPS mobile non sono verificati. Le misure di questo
  ambiente non sono una misura di performance.
- **Nessun server, nessun account, nessuna partita online.** Visibilità, danni e round sono simulati
  nel client di prova. La disciplina è locale e provvisoria: localStorage non è autorevole e non
  viene presentato come anti-cheat. La riconnessione non riprende la partita in locale.
- **Nessuna verifica su iOS/Android reali** di safe area, orientamento e installazione: il
  comportamento è coperto da contratto (manifest, CSS, service worker) e da viewport simulate.
- Il personaggio è parametrico: non è una scultura manuale e non viene presentato come tale.
- Le abilità sono visibili ma non vendibili finché non hanno un effetto reale.
