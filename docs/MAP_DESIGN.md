# Map design

**Stato: nessuna mappa competitiva implementata.** L'arena di I1 è un banco di prova per movimento,
collisioni, materiali e camera. Questo documento fissa la grammatica che la prima mappa (I3) dovrà
rispettare.

## 1. Requisiti di una mappa principale

- Attacker Spawn e Defender Spawn separati, non visibili tra loro all'inizio del round.
- Due siti, A e B, con caratteristiche spaziali differenti.
- Mid con valore tattico ma non decisivo.
- Collegamenti: main di A e B, mid main, percorsi secondari e rotazioni.
- Choke point dichiarati, coperture, angoli ciechi, corridoi e zone di controllo.
- Rotazioni possibili in tempi confrontabili: nessun lato deve arrivare gratis.
- Copertura per mischia, distanza e abilità: nessun corridoio che premia una sola classe.

## 2. Schema logico

```
                 DEFENDER SPAWN
                /      |       \
            A SITE    MID     B SITE
              |        |         |
            A MAIN   MID MAIN   B MAIN
                \      |       /
                 ATTACKER SPAWN
```

Lo schema è logica, non geometria: la mappa reale deve avere forma originale, percorsi alternativi e
incroci tattici.

## 3. Regole spaziali

1. **Tempi**: dalla spawn attaccante a ciascun sito, il percorso più veloce deve essere comparabile;
   le rotazioni difensive devono costare più di un riposizionamento breve.
2. **Visibilità**: ogni sito ha almeno due angoli ciechi reali e almeno un punto di osservazione
   contestabile. Nessuna linea di tiro lunga e sicura che domini un sito.
3. **Copertura**: ogni area di combattimento ha copertura bassa (movimento) e alta (riparo), con
   altezze dichiarate; le hitbox coincidono con la geometria visibile.
4. **Mid**: chi lo controlla ottiene rotazioni più rapide e informazione, non la vittoria.
5. **Clutch**: devono esistere posti dove un giocatore può vincere un 1v2 usando spazio e timing.
6. **Leggibilità**: materiali e palette distinguono sito, main, mid e spawn senza minimappa.

## 4. Formato dati (previsto I3)

La mappa è dato, non codice:

```ts
interface MapDefinition {
  id: string;
  bounds: { halfWidth: number; halfDepth: number };
  spawns: { attackers: Vec2[]; defenders: Vec2[] };
  sites: { id: 'A' | 'B'; plantZone: { x: number; z: number; r: number } }[];
  props: { kind: PropKind; x: number; z: number; w: number; d: number; h: number }[];
  occluders: { x: number; z: number; w: number; d: number; h: number }[];
  lighting: { key: string; fill: string; exposure: number };
}
```

Il compilatore produce geometria, collisioni e volumi di occlusione dagli stessi dati. Un validatore
verifica: siti raggiungibili, spawn non visibili, nessun prop dentro uno spawn, nessun corridoio
senza uscita.

## 5. Occlusione e LoS

- Gli occludenti sono volumi, non texture.
- Il server calcola la linea di vista dalla posizione dell'attore, mai dalla camera.
- Il terreno è sempre visibile; gli avversari no.
- La minimappa mostra solo informazione legittima: mappa, alleati, obiettivo, segnali di squadra.

## 6. Criteri di revisione

- Due attacchi coordinati su siti diversi devono essere possibili.
- Un difensore deve poter recuperare un sito senza attraversare l'intera mappa allo scoperto.
- I tempi di rotazione devono essere misurati e documentati nella mappa.
- La mappa deve essere memorizzabile: tre landmark riconoscibili per sito.

## 7. Arenas di test

L'arena I1 usa la stessa tabella per collisioni e geometria (`ARENA_PROPS` in
`src/core/config.ts`): pilastri, casse e muretti. Serve a verificare che ciò che si vede blocchi
davvero, non a rappresentare una mappa competitiva.
