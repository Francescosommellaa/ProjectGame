# Tracciabilità del brief

Ogni sezione del brief deve avere una casa. Una sezione senza fase è un requisito dimenticato.
Stato: **fatto** = implementato e verificato; **in corso** = fondamenta presenti; **pianificato** =
fase assegnata, non iniziato; **aperto** = richiede una decisione del founder.

| § | Requisito | Fase | Dove vive | Stato |
| --- | --- | --- | --- | --- |
| 1 | Visione, riferimenti funzionali, identità originale | tutte | `GAME_DESIGN.md` | in corso |
| 2 | Piattaforme, orizzontale, blocco gesture, parità di campo visivo | I1 | `core/viewport.ts`, `styles.css`, `input/input.ts` | fatto (tre superfici D20: app, scena 16:9, overlay UI) |
| 2b | PWA, installazione reale, rotazione all'avvio, nessun hub nel browser | I1b | `main.ts`, `game.ts`, `core/startup.ts`, `pwa.ts`, `ui/startup.ts`, `manifest.webmanifest` | fatto (dispositivi fisici non testati) |
| 3 | Direzione artistica, divieti | I1+ | `ART_DIRECTION.md`, `character/` | in corso |
| 4 | Material System centralizzato | I1 | `render/materials.ts` + test | fatto |
| 5 | Personaggio, due basi, volti, capelli, blend shape | I1/I4 | `character/*`, `ui/lab.ts` | in corso |
| 6 | Una arma + una abilità, nessuna statistica da equipaggiamento | I2 | `sim/weapons.ts`, `COMPETITIVE_RULEBOOK.md` §5 | in corso (armi, listino ed economia fatti; abilità pianificate e non vendute) |
| 7 | Combat realtime skill-based, movimento, stamina, knockback, arco | I2 | `sim/`, `COMBAT_SYSTEM.md` | in corso (movimento) |
| 8 | Controlli mobile, joystick fisso, mira manuale | I1 | `input/input.ts`, `input/controls.ts`, `ui/settings.ts` | fatto (due stick configurabili D8, passo D9, controlli a tutto display e safe area D20) |
| 9 | Camera inclinata fissa, nessuno zoom competitivo | I1 | `core/config.ts`, `render/world.ts` | fatto |
| 10 | Struttura PvE/PvP, sblocchi 5/25 | I6 | `GAME_DESIGN.md` | pianificato |
| 11 | Single Player, mondi, boss a fasi | I5 | `GAME_DESIGN.md` | pianificato |
| 12 | Cerca e Distruggi 4v4, artefatto | I3 | `COMPETITIVE_RULEBOOK.md`, `sim/pvp.ts`, `sim/bomb.ts` | fatto in locale (round, carta, talismani, lati, overtime, economia mobile); server no |
| 13 | Map design competitivo | I1b/I3 | `MAP_DESIGN.md`, `sim/map.ts`, `render/mapView.ts` | fatto (Emberhold, test bot) |
| 14 | Visibilità, LoS, fog of war, controllo server | I3 | `sim/visibility.ts`, `MULTIPLAYER_ARCHITECTURE.md` | in corso (LoS/bush client; server no) |
| 15 | Profondità tattica, nessun esito casuale | I2/I3 | `COMBAT_SYSTEM.md`, test | pianificato |
| 16 | Abilità singola, famiglie, counterplay | I2 | `sim/weapons.ts` (`ABILITIES`) | pianificato (mostrate, non vendute) |
| 17 | Classic al 5 | I6 | `GAME_DESIGN.md` | pianificato |
| 18 | Competitive, MMR, ranked, anti-cheat | I6 | `MULTIPLAYER_ARCHITECTURE.md` | pianificato |
| 19 | Duello 1v1 sperimentale | I2 | `COMBAT_SYSTEM.md` | pianificato |
| 20 | IA credibile, percezione, difficoltà per decisioni | I2 | `sim/skirmish.ts`, `tests/skirmish.test.ts` | in corso (bot 4v4 di prova) |
| 21 | Progressione senza potere in PvP | I4/I6 | `GAME_DESIGN.md` | pianificato |
| 22 | Drop e crafting | I5 | `GAME_DESIGN.md` | pianificato |
| 23 | Free-to-play solo estetico | I7 | `GAME_DESIGN.md` | pianificato |
| 24 | Battle Pass solo estetico | I7 | `GAME_DESIGN.md` | pianificato |
| 25 | Hub AAA, personaggio centrale | I4 | `ui/hub.ts`, `session.css` | parziale (hub v2 D21: personaggio centrale, profilo, impostazioni, rail, Gioca; sezioni I4 ancora pianificate) |
| 26 | HUD essenziale | I1/I3 | `ui/hud.ts`, `ui/minimap.ts`, `styles.css` | in corso (round, punteggio, fase, carta, timer) |
| 27 | Audio tattico | I2/I8 | `render/bombAudio.ts` | in corso (beacon spaziale dell'obiettivo; resto pianificato) |
| 28 | Architettura modulare, config centralizzate | I0/I1 | `TECHNICAL_ARCHITECTURE.md`, `config.ts` | fatto |
| 29 | Multiplayer autoritativo | I3 | `MULTIPLAYER_ARCHITECTURE.md` | pianificato |
| 29b | Verifica mappa con bot, nessuna informazione illegittima | I1b | `sim/skirmish.ts`, `tests/map.test.ts`, `tests/skirmish.test.ts` | fatto (client) |
| 30 | Performance 60 FPS misurati | I1/I8 | `BALANCING.md`, debug HUD | pendente (device fisici) |
| 31 | Documentazione viva | tutte | `docs/` | in corso |
| 32 | Test sistematici, nessun test indebolito | tutte | `tests/`, `AGENTS.md` | in corso (240 test verdi) |
| 35 | Flusso di sessione hub → partita, AFK non aggirabile, warm-up isolato | I3c/I3d | `core/session.ts`, `core/discipline.ts`, `session/localSession.ts`, `session/lease.ts`, `ui/sessionScreens.ts`, `sim/pvp.ts` | fatto (client locale; server e ripresa non implementati) |
| 33 | Roadmap a fasi verificabili | tutte | `ROADMAP.md` | fatto |
| 34 | Regole operative, niente simulazioni | tutte | `AGENTS.md`, `DECISIONS.md` | fatto |

## Requisiti trasversali permanenti

| Requisito | Verifica attuale |
| --- | --- |
| Nessun pay-to-win | Nessuna economia implementata; il vincolo è registrato in `GAME_DESIGN.md` e va testato quando arriveranno shop e sblocchi. |
| Nessuna funzionalità finta | Pannello personaggio con controlli reali; nessun pulsante decorativo; le modalità non pronte non sono mostrate. |
| Mira manuale | `input/input.ts` non ha alcun codice di selezione del bersaglio; nessun test di assistenza perché non esiste assistenza. |
| Campi visivi uguali | `tests/viewport.test.ts`: 16:9 identico su 11 formati; nero solo in partita. |
| Nessuna banda fuori partita | La scena usa `--scene-*` a tutto display quando `fillsApp()` è vero; screenshot 16:9/18:9/19,5:9/20:9/21:9/16:10/4:3 in `docs/shots/`. |
| Accesso solo da app installata (mobile) | `tests/startup.test.ts`, `tests/pwa.test.ts`; `fullscreen` del browser non conta. |
| Materiali condivisi | `tests/contracts.test.ts` vieta materiali fuori da `materials.ts`. |
| Personaggio non scalato | `tests/contracts.test.ts` confronta le superfici maschile e femminile. |
| Acconciature geometriche | `tests/contracts.test.ts` confronta le firme dei vertici. |
| Nessun nemico visto attraverso muri/cespugli nei bot | `tests/map.test.ts`, `tests/skirmish.test.ts`; spawn ciechi, bush e LoS verificati. |
| AFK non aggirabile da menu, rotazione o reload | `tests/afk.test.ts`, `tests/session.test.ts`, `tests/discipline.test.ts`; browser: timer 4 → 3 s con menu aperto e uscita AFK con un solo strike. |
| Warm-up senza effetti competitivi | `tests/warmup.test.ts`: zero crediti/punteggio/statistiche/bomba; reset completo prima del round 1. |
| Mappa percorribile e bilanciata | `tests/map.test.ts`: 0 celle orfane, corsie < 20% di scarto, siti con ≥ 2 ingressi. |
