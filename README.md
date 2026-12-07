# ProjectGame

Action RPG competitivo 3D, browser-first e mobile-first. Visuale dall'alto inclinata, ambientazione
fantasy originale, Cerca e Distruggi 4v4 come nucleo competitivo.

**Stato: I1 + prima verticale di mappa.** C'è un gioco 3D giocabile con movimento, sprint a stamina,
collisioni, un fendente con telegraph, camera competitiva, personaggio parametrico e **Emberhold**:
una mappa 4v4 completa con due siti, mid, corsie, cespugli, linea di vista e sette bot (tre alleati
e quattro avversari).
La bomba/artefatto, il round e il multiplayer non esistono ancora: non sono simulati e non vengono
mostrati.

Il brief del founder è l'unica fonte di verità: [`docs/BRIEF.md`](docs/BRIEF.md).

## Comandi

```bash
npm install
npm run dev        # http://localhost:3001
npm run typecheck
npm test
npm run build
```

La presentazione predefinita è **PvP** (leggibilità competitiva). `?mode=pve` apre il profilo
spettacolare PvE; `?mode=pvp` resta disponibile per i link diretti.

## Cosa c'è

- Renderer Three.js con tone mapping ACES, ombre PCFSoft e materiali condivisi.
- **Emberhold**, mappa originale 60 × 46 m su griglia autoriale 2 m: spawn attaccanti a sud,
  difensori a nord, sito A a ovest, sito B a est, mid conteso, A lunga, B tunnel, A short, B finestra,
  link difensori e hold point. Collisioni, occlusori e griglia di navigazione derivano dagli stessi
  dati.
- **Cespugli**: un corpo dentro un cespuglio non viene disegnato né conosciuto dai bot; si rivela
  stando entro 2,1 m, attaccando (0,85 s) o subendo danno (1,3 s).
- **Visibilità**: la linea di vista è bloccata solo da geometria alta almeno 1,7 m; i muri bassi
  fermano il corpo, non lo sguardo. La minimappa mostra solo attori visibili.
- **Prova bot 4v4**: il giocatore + 3 alleati contro 4 difensori. I bot percorrono le corsie,
  tengono gli angoli, si nascondono nei cespugli, ruotano quando un sito è sotto pressione e
  reagiscono con ritardo; non vedono attraverso i muri.
- Camera fissa: fov 42°, distanza costante, stage 16:9. Ogni dispositivo vede lo stesso campo.
- Movimento con accelerazione, cambio direzione, flusso tangenziale su muri e spigoli, sprint a
  raffica con stamina e recupero, passo direzionale sterzabile su ogni attore.
- Fendente che non radica: si attacca in corsa; i muri alti fermano i colpi, i bot vedono solo con
  linea di vista e con un tempo di reazione, quindi cover e peek sono reali.
- Input: due stick touch (sinistro movimento, destro mira + attacco), dinamici o fissi,
  invertibili e riposizionabili dal pannello Controlli; WASD, mouse, Shift. L'attacco si ripete in
  tenuta; sul controllo di traversata la pressione è il passo e la tenuta lo scatto. **Nessuna mira
  automatica.**
- Personaggio: due basi anatomiche indipendenti, tre volti per sesso, tre acconciature per sesso,
  capelli a masse e ciocche, tre blend shape facciali, rig a 19 ossa, skinning pesato, tre clip
  blendate per velocità.
- Banco personaggio (pulsante "Personaggio" o `C`): sesso, corporatura, volto, capelli, carnagione,
  colori, blend shape, rotazione, casuale, reset, readout geometrico.
- Pannello Controlli (topbar o hub): modalità stick, inversione, posizioni trascinabili, reset;
  layout persistente nel browser.

## Controlli

| Azione | Touch | Desktop |
| --- | --- | --- |
| Movimento | stick sinistro (destro se invertiti) | WASD / frecce |
| Mira + attacco | stick destro (sinistro se invertiti), puntalo e tienilo così | mouse, Spazio o J in tenuta |
| Passo / Scatto | pulsante Passo: tocca = passo, tieni = scatto | Shift: tocca = passo, tieni = scatto |
| Controlli | pulsante Controlli o azione hub | pulsante Controlli o azione hub |
| Banco personaggio | pulsante Personaggio | `C` |
| Debug | — | `F3` o `?debug=1` |

## Struttura

```
src/core/        matematica, configurazione, viewport competitivo
src/sim/         simulazione pura (movimento, stamina, combattimento, mappa, visibilità, bot)
src/render/      renderer, materiali, mondo, mappa, telegraph e camera
src/character/   geometria scultorea, rig, animazione, blend shape
src/input/       layout stick, tastiera, mouse, touch
src/ui/          HUD, minimappa, pannello controlli e banco personaggio
tests/           contratti e simulazione
docs/            brief, decisioni, architettura, arte, personaggio, roadmap
```

## Verifiche

- `npm run typecheck` pulito.
- `npm test`: 84 test (viewport su 10 formati, movimento/passo/stamina/collisioni/determinismo,
  combattimento e ripetizione in tenuta, mobilità in attacco, copertura e linea di vista, layout
  stick, percezione e reazione dei bot, connettività mappa, spawn, LoS, cespugli, corsie e skirmish
  bot, contratti materiali e personaggio).
- `npm run build`: build di produzione riuscita (warning chunk >500 kB noto).

## Limiti dichiarati

- Nessun benchmark su smartphone fisico: i 60 FPS mobile non sono verificati. La prova visiva in
  questo ambiente gira su rendering software e non è una misura di performance.
- Nessun server, nessun account, nessuna partita online. La visibilità è applicata nel client di
  prova; l'autorità server arriva con il multiplayer.
- Bomba/artefatto, timer di round, cambio lato e condizioni di vittoria **non implementati**: la
  prova bot usa respawn a 3 s per testare la mappa.
- Il personaggio è parametrico: non è una scultura manuale e non viene presentato come tale.
- L'audio non è ancora implementato.
