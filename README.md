# ProjectGame

Action RPG competitivo 3D, browser-first e mobile-first. Visuale dall'alto inclinata, ambientazione
fantasy originale, Cerca e Distruggi 4v4 come nucleo competitivo.

**Stato: I1 — Core Technology.** C'è un gioco 3D giocabile con movimento, sprint a stamina,
collisioni, camera competitiva e un personaggio parametrico con blend shape e animazioni mixate.
**Non** esistono ancora combattimento, multiplayer, account, PvE, shop o Battle Pass: non sono
simulati e non vengono mostrati.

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
- Movimento con accelerazione, cambio direzione, sprint a raffica con stamina e recupero.
- Input: joystick touch fisso, trascinamento manuale per mirare, WASD, mouse, Shift.
  **Nessuna mira automatica.**
- Personaggio: due basi anatomiche indipendenti, tre volti per sesso, tre acconciature per sesso,
  capelli a masse e ciocche, tre blend shape facciali, rig a 19 ossa, skinning pesato, tre clip
  blendate per velocità.
- Banco personaggio (pulsante "Personaggio" o `C`): sesso, corporatura, volto, capelli, carnagione,
  colori, blend shape, rotazione, casuale, reset, readout geometrico.

## Controlli

| Azione | Touch | Desktop |
| --- | --- | --- |
| Movimento | joystick sinistro | WASD / frecce |
| Mira | trascina sul lato destro | mouse |
| Scatto | pulsante Scatto | Shift |
| Banco personaggio | pulsante Personaggio | `C` |
| Debug | — | `F3` o `?debug=1` |

## Struttura

```
src/core/        matematica, configurazione, viewport competitivo
src/sim/         simulazione pura (movimento, stamina, collisioni)
src/render/      renderer, materiali, mondo e camera
src/character/   geometria scultorea, rig, animazione, blend shape
src/input/       tastiera, mouse, touch
src/ui/          HUD e banco personaggio
tests/           contratti e simulazione
docs/            brief, decisioni, architettura, arte, personaggio, roadmap
```

## Verifiche

- `npm run typecheck` pulito.
- `npm test`: 24 test (viewport su 10 formati, movimento/stamina/collisioni/determinismo, contratti
  materiali, contratti personaggio).
- `npm run build`: build di produzione riuscita (611 kB JS, 157 kB gzip).

## Limiti dichiarati

- Nessun benchmark su smartphone fisico: i 60 FPS mobile non sono verificati.
- Nessun server, nessun account, nessuna partita online.
- Il personaggio è parametrico: non è una scultura manuale e non viene presentato come tale.
- L'arena è un banco di prova, non una mappa competitiva.
- L'audio non è ancora implementato.
