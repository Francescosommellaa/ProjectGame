# Character system

Il personaggio ha uno spazio proprio perché il founder lo ha chiesto esplicitamente: geometrie reali,
blend shape, animazioni mixate. File: `src/character/`.

## 1. Principi

1. Due basi anatomiche **indipendenti**. Non esiste una trasformazione che porti la maschile alla
   femminile: cambiano parametri anatomici, proporzioni e superfici.
2. Base neutra non esplicita, poi abbigliamento modulare.
3. Ogni opzione cambia geometria. Nessuna differenza è affidata a texture o colore.
4. La presentazione non tocca la simulazione: l'aspetto non ha statistiche (D5, brief §5).

## 2. Anatomia

Le proporzioni derivano da `buildAnatomy()`:

| Parametro | Maschile atletico | Femminile atletica |
| --- | --- | --- |
| Altezza | 1.79 m | 1.71 m |
| Larghezza spalle | 0.240 m (semi) | 0.208 m |
| Anca | 0.104 m (semi) | 0.117 m |
| Torace (raggio X / Z) | 0.218 / 0.138 | 0.195 / 0.128 |
| Vita (raggio X / Z) | 0.176 / 0.118 | 0.146 / 0.104 |
| Collo | 0.067 | 0.059 |
| Braccio / avambraccio | 0.064 / 0.052 | 0.053 / 0.044 |
| Coscia / polpaccio | 0.088 / 0.073 | 0.091 / 0.071 |

Proporzioni **chibi** (ART_DIRECTION §1): la testa è costruita a scala realistica e poi
ingrandita ×1.6 (×1.08 in larghezza) attorno al pivot del collo, come volume rigido; mani e piedi sono
sovradimensionati. Occhi, iride, pupilla e riflesso sono geometria con bordo scuro; il corpo resta
più compatto (gambe ~39% dell'altezza) per far leggere la testa a distanza.

Corporatura:
- `slim`: larghezze ×0.93, arti ×0.88, vita ×0.93.
- `athletic`: riferimento.
- `muscular`: larghezze ×1.07, arti ×1.14, torace più profondo, collo più grosso.

Volti (tre per sesso, `FACE_SHAPES`): mandibola, zigomi, altezza zigomi, larghezza e profondità del
cranio, lunghezza mento, arcata sopraccigliare, naso, distanza occhi, labbra. La base femminile
attenua mandibola e arcata, non rastrema il cranio.

## 3. Superfici

- **Busto**: 10 anelli superellittici dal bacino al trapezio, con vita stretta, torace ampio e
  raccordo alle spalle. Nessuna sfera.
- **Collo**: 3 anelli con base più larga.
- **Testa**: 9 anelli con mento appuntito, mandibola, zigomo, arcata, fronte, volta cranica; più
  naso, labbra, arcate, orecchie e piani zigomatici fusi nella stessa geometria.
- **Occhi**: sclera, iride e pupilla come ellissoidi separati, agganciati all'osso testa.
- **Braccia**: tubo a 5 sezioni con rigonfiamento del bicipite e dell'avambraccio; palmo, quattro
  dita e pollice come volumi affusolati.
- **Gambe**: tubo a 5 sezioni con coscia, ginocchio e polpaccio; piede dentro lo stivale.
- **Capelli**: calotta cranica, massa posteriore, masse laterali, ciocche di frangia e volumi
  specifici (coda, treccia, ciuffi).
- **Abbigliamento**: tunica, cintura con fibbia, colletto, pauldron, bracciali, stivali con puntale.
  Ogni capo è una superficie sopra la base, non una texture.

## 4. Blend shape

Tre morph target **relativi**, applicati solo al range dei vertici della testa:

| Morph | Effetto | Range influenza |
| --- | --- | --- |
| `jaw` | larghezza mandibola ±12% | −1…+1 |
| `cheek` | larghezza zigomi ±10%, altezza ±5% | −1…+1 |
| `brow` | prominenza arcata ±35% | −1…+1 |

Costruzione: la testa viene rigenerata con il parametro a 1.0, si sottrae la posizione neutra, e la
differenza diventa l'attributo morph. Il valore dello slider 0…1 viene mappato in `(v − 0.5) × 2`.
Nessun altro vertice del corpo è coinvolto.

Limite dichiarato: naso e labbra sono nella stessa geometria e quindi seguono i morph, ma non
esistono blend shape per bocca, palpebre o sguardo. Sono materiale per la fase di sculpting.

## 5. Rig

19 ossa, gerarchia: `hips → spine → chest → neck → head`; `chest → shoulder → upperArm → foreArm →
hand` per lato; `hips → thigh → shin → foot` per lato.

Posizioni articolari derivate dall'altezza:
anca 0.532h, colonna 0.618h, torace 0.702h, spalla 0.796h, collo 0.848h, testa 0.887h,
gomito 0.632h, polso 0.492h, coscia 0.512h, ginocchio 0.287h, caviglia 0.056h.

## 6. Skinning

- Ogni parte dichiara una **catena ammessa** (es. braccio: `shoulder, upperArm, foreArm, hand`).
- Il peso deriva dalla distanza dal segmento osseo con falloff cubico entro 0.42 m.
- Massimo 4 influenze per vertice, normalizzate a 1; se nessuna osso è in range si usa il più vicino.
- Elementi rigidi (fibbia, puntale, occhi, capelli) forzano un singolo osso.
- Test: ogni campione ha pesi normalizzati e indici ossei validi.

Limite dichiarato: non c'è simulazione di tessuto. Gonne e tuniche seguono il rig, non la gravità.

## 7. Animazione

Tre clip autoriali in `rig.ts`:

| Clip | Durata | Contenuto |
| --- | --- | --- |
| `idle` | 3.2 s | respiro, micro-oscillazione di capo e braccia |
| `run` | 0.74 s | falcata, braccia opposte, inclinazione del busto, bob |
| `sprint` | 0.56 s | inclinazione maggiore, falcata più ampia, braccia più decise |

Blending in `character.setLocomotion(speed, sprinting, dt, surge)`: i pesi derivano dal rapporto tra
velocità e velocità di corsa, con transizione smorzata verso lo sprint; il timeScale della corsa
cresce con la velocità. La spinta `surge` del passo alza il peso dello sprint e accelera il suo
ciclo, così la spinta si legge nel corpo e non solo nella posizione. Il mixer usa il delta reale
del frame; l'inclinazione laterale e il pitch del passo sono aggiunti dal renderer, non dalla clip.

## 8. Banco personaggio

`src/ui/lab.ts` + pannello "Personaggio": sesso, corporatura, volto, capelli, carnagione, colore
capelli, colore occhi, tre blend shape, rotazione d'ispezione, casuale, reset e readout di triangoli,
vertici, ossa, draw call e altezza.

Aprendo il banco la camera passa con dissolvenza a un'inquadratura d'ispezione ravvicinata e il
personaggio si gira verso l'obiettivo; alla chiusura torna la camera di gioco. La camera competitiva
resta fissa e identica per tutti: l'ispezione esiste solo fuori dalla partita.

I controlli sono reali: cambiano la geometria. Le modifiche ai soli morph usano `setMorphs` senza
ricostruire tutto.

## 9. Percorso verso lo sculpting (Blender / GLB)

La pipeline è pronta a ricevere asset scultorizzati senza riscrivere il gioco:

1. Export GLB con un solo scheletro, nomi ossei identici a quelli del rig attuale.
2. Vertici in bind pose, massimo 4 influenze, pesi normalizzati.
3. Blend shape con nomi `jaw`, `cheek`, `brow` (o set esteso, registrato).
4. Materiali come slot con nomi di famiglia (`skin`, `cloth`, `leather`, `metal`, `hair`).
5. Socket armi sulle ossa `handL`/`handR`.
6. LOD `master`, `gameplay`, `compact` con la stessa identità cosmetica.

Finché non esistono questi GLB, il personaggio parametrico è la base di produzione: non viene
presentato come scultura definitiva.

## 10. Stato misurato

| Configurazione | Triangoli | Vertici | Ossa | Draw call |
| --- | --- | --- | --- | --- |
| Femminile atletica (default) | 4.268 | 2.646 | 19 | 12 |
| Maschile muscoloso, capelli corti | 4.164 | 2.594 | 19 | 12 |

Tetti: 50.000 (master), 12.000 (gameplay), 1.799 (compact).
