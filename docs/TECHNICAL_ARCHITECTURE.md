# Architettura tecnica

## 1. Stack

| Ambito | Scelta | Motivo |
| --- | --- | --- |
| Rendering | Three.js (WebGL2) | maturo su mobile, shader proprio, nessun DOM nel mondo |
| Linguaggio | TypeScript `strict` | contratti tra moduli, refactor sicuri |
| Build | Vite | dev server rapido, build statica |
| Test | Vitest | test puri su simulazione, geometria e contratti |
| Server (I3) | Node 22 + `ws` | processo persistente, nessun lock-in |
| Account/DB (I4+) | Cloudflare Worker + D1 + `@freebuff/auth` | credenziali fuori dal client |

Nessuna dipendenza di fisica o di rete è stata introdotta in I0–I1: non serve finché non c'è
combattimento autoritativo.

## 2. Direzione delle dipendenze

```
core  ←  sim  ←  main
core  ←  render  ←  main
character → render/materials, core
input → input/controls (nessuna dipendenza dal mondo)
ui → core, input/controls
```

Regole:

- `sim` non importa `three`, non tocca il DOM, non legge input o tempo reale.
- `render` e `character` leggono lo stato, non lo scrivono.
- `main` è la shell di avvio: risolve INSTALL_REQUIRED / ROTATE_REQUIRED / GAME_READY, registra il
  service worker e importa `game` solo quando il dispositivo è pronto. `game` è l'unico punto di
  composizione della partita: crea mondo, personaggio, input, HUD, impostazioni e ciclo.
- `config` non importa nulla: solo dati.
- `input/controls.ts` è dati puri (lati, ruoli, clamp); `ui/settings.ts` possiede il pannello e la
  persistenza `localStorage`; `input/input.ts` applica il layout e produce lo snapshot.
- Il focus su un pulsante non sospende WASD/Spazio: solo i campi di testo sono esclusi. Con il gioco
  attivo Space è l'attacco e il default del pulsante focalizzato è soppresso; i pannelli disabilitano
  il controller, quindi lì Space e Invio attivano normalmente i loro pulsanti.
- Lo stick di mira produce attacco solo fuori dalla deadzone; niente latch al pointerdown, così il
  primo colpo non può usare la direzione precedente allo stick dinamico.

## 3. Ciclo di gioco

- Passo fisso: 1/60 s (`SIM_STEP`). Accumulatore con massimo 5 passi per frame.
- Rendering interpolato tra l'ultimo stato simulato e quello precedente (`alpha`), per fluidità su
  120 Hz.
- L'animazione usa il delta reale del frame, non il passo fisso, per non legare il mixer al tick.
- La camera insegue con smorzamento esponenziale (`damp`), non con `lerp` dipendente dal frame rate.

## 4. Superfici, avvio e camera

Il layout ha tre superfici, con responsabilità separate (`src/core/viewport.ts`):

| Superficie | Dimensione | Contenuto |
| --- | --- | --- |
| App viewport | tutto il display, `100dvh`, safe area comprese | HUD, controlli, hub, pannelli, schermate di avvio |
| Competitive viewport | il più grande 16:9 centrato | solo la scena 3D durante il combattimento |
| UI overlay | tutto il display | joystick, attacco, passo, menu, pannelli |

- `computeViewport(w, h, fillStage)` restituisce la scena 16:9 in partita e l'intero display fuori
  partita. `applyViewport` pubblica `--scene-*`, `--app-*`, `--ui` e `--app-ui`.
- Le aree eccedenti durante il combattimento sono nere `#000000`. Nessun bordo, gradiente o
  separatore: le bande blu non esistono più.
- Fuori partita la scena usa tutto lo schermo e la camera dell'hub adatta solo la distanza
  all'aspetto. Nessuna deformazione: `camera.aspect` segue sempre il rettangolo reale.
- In partita la camera è prospettica a fov 42°, offset fisso `(0, 13.9, 10.8)`, sguardo a 1.05 m e
  aspetto 16:9 costante: la porzione di mondo visibile è identica su ogni dispositivo.
- Nessun code path di zoom dinamico: la funzione non esiste.

### 4.1 Flusso di avvio

```
                      ┌─ scheda browser mobile ─→ INSTALL_REQUIRED
fatti del dispositivo ├─ installata + verticale ─→ ROTATE_REQUIRED
                      └─ installata + orizzontale / desktop ─→ GAME_READY ─→ import('game')
```

- `src/core/startup.ts` è puro e testato; `src/main.ts` applica lo stato al DOM.
- `src/ui/startup.ts` possiede solo le schermate di installazione e rotazione: nessun renderer.
- `beforeinstallprompt`, `appinstalled` e `navigator.standalone` sono letti dal browser; nessun
  successo è simulato.
- Il percorso desktop è la classe del dispositivo, non un flag URL pubblico.
- Dopo `GAME_READY` il flusso non si riattiva: una rotazione non scarica né resetta la partita.

### 4.2 Touch e HUD

`InputController` è legato all'app viewport. Le basi degli stick sono clampate alle safe area; la
mira usa il rettangolo del canvas per la conversione schermo→mondo; i nameplate restano ancorati al
rettangolo della scena tramite `--scene-*`. Posizione dei controlli e comportamento del personaggio
sono indipendenti: il layout non cambia velocità, sensibilità o precisione.

### 4.3 Sessione, menu e disciplina

`src/core/session.ts` è una macchina a stati pura con orologio esterno. `game.ts` le passa il tempo
reale e i fatti del round; nessuna schermata crea timer. Gli stati sono `HUB`, `MATCHMAKING`,
`MATCH_FOUND`, `ACCEPTANCE`, `WARMUP`, `TEAM_PRESENTATION`, `BUY_PHASE`, `LIVE_MATCH`, `MATCH_END`,
`RECONNECTING`, `CANCELLED`. `src/session/localSession.ts` è l'adapter di prova: riempie la roster
con bot etichettati e li fa confermare; non simula utenti online.

- **Warm-up**: `PvpMatch.warmup` esegue la stessa simulazione con respawn breve, munizioni infinite
  e nessuna economia, statistica o bomba. `beginCompetitiveMatch` azzera tutto prima del round 1.
- **Menu**: un solo pulsante in topbar. Il menu ferma gli input, non `flow.tick` né `stepPvpMatch`:
  timer, round e AFK continuano. Personaggio e armeria sono solo fuori partita.
- **AFK**: `src/core/afk.ts` usa il delta reale del frame e solo eventi trusted nuovi. Il menu non
  azzera il cronometro; a 60 s avvisa, a 80 s espelle con una violazione.
- **Disciplina**: `src/core/discipline.ts` possiede strike, attese, sessione e deduplica
  `sessionId:kind`. La UI legge solo `status()`. Il mirror localStorage è provvisorio e non
  autorevole; `DisciplineStore` è il seam per il futuro adapter server. Il contratto è in
  `DECISIONS.md` D21.
- **Riconnessione**: `src/session/lease.ts` marca una partita competitiva in corso. Al boot il
  flusso entra in `RECONNECTING`; senza server la sessione chiude in `CANCELLED` con una sola
  violazione `disconnect`. Non esiste ripresa locale della partita.

## 5. Materiali

`materials.ts` genera `MeshStandardMaterial` una volta per famiglia e tinta, con:
- patch `onBeforeCompile` che aggiunge rim e sheen in `reflectedLight.directSpecular`;
- `customProgramCacheKey` per condividere il programma per famiglia;
- cache per `famiglia:tinta:emissivo`;
- test che vieta costruzioni fuori dal modulo.

## 6. Personaggio

Dettaglio in [`CHARACTER_SYSTEM.md`](CHARACTER_SYSTEM.md). In sintesi:
geometria procedurale → pesi di skinning deterministici → merge per famiglia di materiale →
`SkinnedMesh` con scheletro condiviso → 3 morph target → 3 clip mixate.

## 7. Multiplayer previsto (I3)

- Tick autoritativo 60 Hz, snapshot 20 Hz con delta.
- Input client con sequence number, bufferizzato e applicato sul server.
- Predizione locale del solo attore del giocatore, riconciliazione sullo snapshot.
- Interpolazione dei remoti con buffer ~100 ms.
- **Visibilità calcolata sul server** dalla posizione dell'attore, non dalla camera: i nemici non
  visibili non entrano nello snapshot. Il client non può rivelarli perché non li riceve.
- Protocollo binario (`DataView`), messaggi versionati.

Dettagli e stato in `MULTIPLAYER_ARCHITECTURE.md` quando il sistema esiste.

## 8. Hosting e vincoli accertati

| Componente | Host | Stato |
| --- | --- | --- |
| Client statico | Sites (anteprima), Vercel (produzione) | build pronta; pubblicazione da autorizzare |
| Account, profilo, classifiche | Worker + D1 | pianificato I4/I6 |
| Game server | Fly.io / Railway / Hetzner | richiede account del founder |

Vincoli reali:

1. Cloudflare Workers non esegue un game loop persistente.
2. I binding D1/R2 sono disponibili solo dentro un Worker: un Node esterno non li usa.
3. La sessione del giocatore sarà passata al game server con un ticket firmato dal Worker, non con
   la chiave dell'account.

Nessuna di queste limitazioni è aggirata: quando una parte richiede un account, la fase resta
locale e viene dichiarata.

## 9. Performance

- La build separa la shell (≈10 kB) dal gioco (≈775 kB): un browser mobile scarica il gioco solo
  in `GAME_READY`.
- DPR limitato a 2; shadow map 2048 su una sola luce direzionale.
- Geometria statica dell'arena fusa per famiglia e tinta: poche draw call.
- Personaggio: 12 draw call, ~4,3k triangoli.
- Debug HUD con fps, frame ms, draw call, triangoli, posizione e stamina.
- Nessun claim di 60 FPS mobile: serve misura su dispositivo fisico. Il tetto di DPR e la fusione
  delle mesh sono scelte difensive, non prove.

## 10. Test

| Area | File | Cosa garantisce |
| --- | --- | --- |
| Superfici | `tests/viewport.test.ts` | stesso campo 16:9 su 11 formati, scena a tutto display fuori partita, conversione coordinate |
| Avvio | `tests/startup.test.ts` | installazione, rotazione, desktop, nessun bypass URL |
| PWA | `tests/pwa.test.ts` | fullscreen non è installazione, manifest standalone, icone, meta, worker |
| Simulazione | `tests/sim.test.ts` | velocità, diagonali, sprint, stamina, collisioni, determinismo |
| Materiali | `tests/contracts.test.ts` | famiglie complete, nessun materiale fuori libreria |
| Personaggio | `tests/contracts.test.ts` | budget, basi indipendenti, capelli distinti, morph, pesi, clip |

Un test che fallisce non si indebolisce: si corregge la causa o si dichiara il fallimento.
