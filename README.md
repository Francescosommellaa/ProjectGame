# ProjectGame

Action RPG competitivo 3D, browser-first e mobile-first. Visuale dall'alto inclinata, ambientazione
fantasy originale, Cerca e Distruggi 4v4 come nucleo competitivo.

**Stato: I1 — Core Technology.** C'è un gioco 3D giocabile con movimento, sprint a stamina,
collisioni, un fendente con telegraph in un drill PvE, camera competitiva e un personaggio
parametrico con blend shape e animazioni mixate. **Non** esistono ancora multiplayer, account,
PvE completo, shop o Battle Pass: non sono simulati e non vengono mostrati.

Il brief del founder è l'unica fonte di verità: [`docs/BRIEF.md`](docs/BRIEF.md).

## Comandi

```bash
npm install
npm run dev        # http://localhost:3001
npm run typecheck
npm test
npm run build
```

## Cosa c'è

- Renderer Three.js con tone mapping ACES, ombre PCFSoft e materiali condivisi.
- Arena 30×20 m con collisioni che coincidono con la geometria visibile.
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
src/sim/         simulazione pura (movimento, stamina, collisioni, combattimento, drill)
src/render/      renderer, materiali, mondo, telegraph e camera
src/character/   geometria scultorea, rig, animazione, blend shape
src/input/       layout stick, tastiera, mouse, touch
src/ui/          HUD, pannello controlli e banco personaggio
tests/           contratti e simulazione
docs/            brief, decisioni, architettura, arte, personaggio, roadmap
```

## Verifiche

- `npm run typecheck` pulito.
- `npm test`: 67 test (viewport su 10 formati, movimento/passo/stamina/collisioni/determinismo,
  combattimento e ripetizione in tenuta, mobilità in attacco, copertura e linea di vista, layout
  stick, percezione e reazione dei bot, contratti materiali e personaggio).
- `npm run build`: build di produzione riuscita (650 kB JS, 170 kB gzip).

## Limiti dichiarati

- Nessun benchmark su smartphone fisico: i 60 FPS mobile non sono verificati.
- Nessun server, nessun account, nessuna partita online.
- Il personaggio è parametrico: non è una scultura manuale e non viene presentato come tale.
- L'arena è un banco di prova, non una mappa competitiva.
- L'audio non è ancora implementato.
