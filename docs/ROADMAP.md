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
- Fendente senza radice: mobilità 0,85 in carica, 0,78 nel colpo, 0,95 in recupero. Attaccare non
  toglie il movimento, quindi uno scambio ha una via d'uscita.
- Copertura reale: la linea di vista degli stessi ostacoli ferma il colpo; i muri alti parano, le
  casse basse no. Peek-and-hit possibile.
- Bot del drill con percezione umana: 9 m + linea di vista, memoria 1,3 s, reazione 0,45 s, mira a
  cadenza 0,18 s, think 1,05–1,55 s, velocità 0,82 del giocatore. Niente onniscienza, niente
  fendente attraverso i muri.
- Combattimento (anticipo I2): macchina `windup`/`active`/`recovery` in `src/sim/combat.ts`, arco di
  colpo 120° × 2,35 m, facing impegnato al commit, un colpo per bersaglio, nessun fuoco amico.
- Telegrafia delle tre fazioni: arco a terra costruito dagli stessi numeri della simulazione, con
  linguaggio carica/colpo/recupero e colori oro/menta/rosso brace. Per il giocatore l'arco resta
  visibile anche a riposo e mostra la mira manuale corrente.
- Drill di addestramento: giocatore + alleato + due sentinelle, respawn 3 s, bot deterministici;
  le sentinelle usano il passo in ingaggio e in ritirata con lo stesso gate del giocatore.
- Verifica: `npm run typecheck` 0 errori, `npm test` 67 test verdi su 6 file (aggiunti
  `tests/combat.test.ts`, `tests/movement.test.ts` e `tests/controls.test.ts`), `npm run build`
  riuscita (warning chunk >500 kB invariato).

Pendente e dichiarato:

- Benchmark 60 FPS su smartphone fisici: richiede dispositivi reali.
- LOD di gameplay e compatibilità: non ancora implementato (nessun asset oltre il master).
- Audio, particelle, feedback di impatto: appartengono a I2/I8.
- Anteprima pubblica raggiungibile: build pronta; la pubblicazione richiede autorizzazione.

## I2 — Combat · pendente

Consegna: sei classi di armi come stili con parametri centralizzati, macchina
carica/attivo/recupero, hitbox autoritative, proiettili, knockback con rendimenti decrescenti,
7 famiglie di abilità, bot con percezione e latenza, arena di addestramento, duello 1v1, harness di
bilanciamento.

Accettazione prevista:

- Nessun matchup supera il 60/40 a pari abilità nei duelli simulati.
- Un giocatore in controllo può completare un duello senza subire danni (test headless dedicato).
- Ogni attacco ha anticipazione leggibile e finestra di punizione.
- Bot: nessuna informazione non disponibile a un umano; difficoltà basata sulle decisioni.

## I3 — Competitive Vertical Slice · pendente

Consegna: prima mappa originale con A/B/Mid/spawn/rotazioni, LoS e fog of war calcolate sul server,
server autoritativo con prediction/reconciliation/interpolazione, round, artefatto, cambio lati,
HUD competitivo, riconnessione.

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
| `MAP_DESIGN.md` | grammatica delle mappe, implementazione I3 |
| `MULTIPLAYER_ARCHITECTURE.md` | autorità e visibilità, implementazione I3 |
| `COMPETITIVE_RULEBOOK.md` | round e condizioni, implementazione I3 |
| `BALANCING.md` | valori attuali e metodo |

I cinque documenti di sistema descrivono regole già decise e dichiarano esplicitamente che
l'implementazione non è iniziata: non contengono stato inventato.
