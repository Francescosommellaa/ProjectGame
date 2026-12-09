# Map design

**Stato: Emberhold implementata e giocabile contro i bot.** La mappa competitiva esiste come dato in
`src/sim/map.ts`; collisioni, occlusori e navigazione derivano dalla stessa griglia. Bomba/artefatto,
round e cambio lato sono rimandati: questa fase valida spazio, corsie, visibilità e rotazioni con una
prova 4v4 a respawn. L'arena 30 × 20 di I1 è stata rimossa.

## 1. Requisiti di una mappa principale

- Attacker Spawn e Defender Spawn separati, non visibili tra loro all'inizio del round.
- Due siti, A e B, con caratteristiche spaziali differenti.
- Mid con valore tattico ma non decisivo.
- Collegamenti: main di A e B, mid main, percorsi secondari e rotazioni.
- Choke point dichiarati, coperture, angoli ciechi, corridoi e zone di controllo.
- Rotazioni possibili in tempi confrontabili: nessun lato deve arrivare gratis.
- Copertura per mischia, distanza e abilità: nessun corridoio che premia una sola classe.

## 2. Emberhold — schema reale

```
                    DIFENSORI (nord)
                 A link        B link
                    |            |
              A SITE — MID — B SITE
                 |       |       |
            A lunga   mid main   B tunnel
                 \       |       /
                 ATTACCANTI (sud)
```

- **Dimensioni**: 60 × 46 m, griglia autoriale 2 m (30 × 23 celle). Il piano di gioco è 56 × 42 m.
- **A ovest**: piazza ampia e aperta, pavimento terracotta, quattro ingressi reali; A lunga scende a
  sud-ovest, A short arriva da mid, A link dal retro difensore.
- **B est**: cortile compatto e coperto; B tunnel scende a sud-est, B finestra arriva da mid, B link
  dal retro difensore.
- **Mid**: santuario che spezza la linea centrale; mid main collega i due siti ma non porta
  direttamente a B tunnel. Il corridoio difensore dietro il santuario è l'accesso rapido al mid.
- **Spawn**: attaccanti a sud (hub a `0, 19.5`), difensori a nord (`0, -19.5`). La linea di vista tra
  ogni coppia di spawn è bloccata: 16/16 coppie verificate.
- **Bordo**: anello perimetrale basso (0,9 m), sotto la soglia di occlusione e sotto la camera fissa.
  Ferma il corpo, non lo sguardo; il muro alto resta all'interno.

## 3. Misure verificate

Valori calcolati dalla griglia di navigazione (cella 1 m, raggio 0,45 m) e asseriti da
`tests/map.test.ts`:

| Voce | Valore |
| --- | --- |
| Celle percorribili (griglia 2 m) | 385 |
| Celle di navigazione percorribili | 1.337 |
| Celle orfane | 0 |
| Ingressi sito A | 4 |
| Ingressi sito B | 3 |
| Spawn attaccanti → centro A | 30 m |
| Spawn attaccanti → centro B | 35 m |
| Spawn difensori → centro A | 26 m |
| Spawn difensori → centro B | 22 m |
| Rotazione difensore A ↔ B | 24 m |
| Scarto corsie attaccanti | 14,3% (soglia test < 20%) |
| Scarto rotazioni difensori | 15,4% (soglia test < 25%) |

La corsia B è più lunga della A, ma la rotazione difensiva su B è più corta: B è leggermente
difensiva, A leggermente offensiva. È un'asimmetria voluta, non un caso.

## 4. Cespugli e line of sight

- 17 patch di cespugli, tutte fuori dagli spawn e non sovrapposte a geometria alta.
- L'area di occultamento segue la sagoma arrotondata del fogliame con un margine di **0,20 m**
  (`BUSH.footprintPad`), non il rettangolo autore: tutto ciò che si vede come foglie nasconde, e il
  primo passo fuori espone subito.
- Un corpo **dentro** un cespuglio è occultato: il nemico non viene inviato al client, non compare in
  minimappa e non entra nella percezione dei bot. Il corpo locale resta semitrasparente (opacità
  0,5) con anello verde e chip "Occultato": il giocatore vede quando è nascosto e quando torna
  visibile.
- Si rivela se un nemico è entro **2,1 m**, se attacca (**0,85 s**) o se subisce danno (**1,3 s**).
- I cespugli coprono almeno cinque callout diversi (siti, mid, corsie, hall): non sono decorazione.
- La LoS è calcolata dalla posa dell'attore, mai dalla camera. Bloccano solo volumi alti almeno
  **1,7 m**. L'altare di A (1,0 m, sul bordo nord del sito) ferma il corpo ma non lo sguardo; il
  santuario di mid (3,4 m) blocca la linea centrale. L'altare non copre il talismano: nessun prop
  solido sta entro 2,6 m dal centro di un sito.
- La minimappa mostra pavimento, muri, coperture, cespugli, siti, spawn e solo gli attori visibili.

## 5. Bot come validatori della mappa

Prova 4v4: il giocatore + 3 alleati contro 4 difensori (`src/sim/skirmish.ts`).

- **Attaccanti**: due entry su A, una su B. Il giocatore è il quarto attaccante e non riceve input
  automatici: resta fermo se non gioca.
- **Difensori**: un anchor e un lurker per sito; i lurker sono i rotatori designati.
- **Percezione**: solo `visibleEnemies` con LoS e cespugli. Nessun bot conosce un nemico dietro un
  muro o in un cespuglio non rivelato.
- **Decisioni**: hold point, pattugliamento, ingaggio entro 13 m, strafe laterale, arretramento sotto
  portata, memoria breve dell'ultimo bersaglio, reagibilità ritardata (0,32 s + spread).
- **Rotazioni**: quando un sito ha più nemici visibili dell'altro, i lurker ruotano dopo un ritardo;
  non attraversano il mid allo scoperto per magia.
- **Respawn 3 s**: solo nel drill della mappa. La partita competitiva è a una vita per round, senza
  respawn.
- **Round e bomba**: usano gli stessi dati della mappa — `SITES` con raggio di piantagione e zona di
  disinnesco, `SPAWNS` come zona chiusa della fase acquisti, `lineClear` per interrompere piantagione
  e disinnesco quando un muro si frappone.

Test dedicati: `tests/skirmish.test.ts` verifica roster, nessun nemico visibile dagli spawn,
determinismo, assenza di clipping, raggiungimento di A e B, almeno un combattimento reale e
spostamento dei bot.

## 6. Formato dati (implementato)

La mappa è dato, non geometria scritta a mano nel renderer:

- `GRID`: 23 righe di 30 caratteri (`#`, `.`, `A`, `B`, `M`, `S`, `D`).
- `compileWalls()` fonde le celle bloccate in `WallRect` con altezza: 3,2 m per i muri interni,
  0,9 m per l'anello perimetrale.
- `PROPS`: coperture solide con `kind`, `w`, `d`, `h`; l'altezza decide anche l'occlusione.
- `SITES`, `SPAWNS`, `CALLOUTS`, `HOLD_POINTS`: dati di gioco e presentazione.
- `NavGrid`: griglia 1 m con BFS e string-pulling; `findPath`, `distance`, `lineClear`.
- `TacticalMap` espone `isFree`, `bushAt`, `siteAt`, `calloutAt`, `sightBlocked`, `spawnPoint`.

Il renderer (`src/render/mapView.ts`) legge gli stessi `walls`/`props`/`bushes`/`sites`: ciò che si
vede è ciò che collide. Nessuna geometria decorativa entra nella simulazione.

## 7. Criteri di revisione

Verificati ora:

- Due attacchi coordinati su A e B sono possibili con tre attaccanti bot.
- Un difensore può recuperare un sito senza attraversare tutta la mappa: la rotazione A ↔ B è 24 m.
- I tempi di rotazione sono misurati e testati (tabella §3).
- Ogni sito ha almeno tre landmark riconoscibili: A altare, torre, statua; B cristallo, pilastri,
  low wall/tunnel.
- Nessun prop dentro uno spawn, nessuno spawn in un cespuglio, nessuna cella di navigazione orfana.

Non verificati (richiedono playtest umano o server):

- Bilanciamento reale fra squadre diverse da quella di bot.
- Tenuta del ritmo con bomba, timer e round.
- Latenza e riconciliazione del multiplayer.

## 8. Bomba e round: rinviati

Non sono implementati artefatto, piazzamento, attivazione, detonazione, timer di round, cambio lato o
condizioni di vittoria. Le regole restano proposte in `COMPETITIVE_RULEBOOK.md`; la mappa è pronta ad
accoglierle con i siti A/B e le relative aree di piazzamento, ma non le simula e non le mostra.
