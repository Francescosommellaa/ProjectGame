# Style contract

Regole misurabili. Se una regola non è applicata da codice o test, è dichiarata come linee guida e
non come contratto.

## 1. Materiali

Fonte unica: `src/render/materials.ts`. Il test `tests/contracts.test.ts` fallisce se un file
costruisce un materiale Three.js fuori da lì. Nessuno shader per-asset.

| Famiglia | Base | Roughness | Metalness | Rim | Note |
| --- | --- | --- | --- | --- | --- |
| `skin` | `#c48a63` | 0.72 | 0.00 | 0.075 | Calda, opaca, rim minimo |
| `cloth` | `#6d5a64` | 0.90 | 0.00 | 0.11 | Pieghe geometriche |
| `leather` | `#6b4632` | 0.56 | 0.04 | 0.14 | Più riflettente del tessuto |
| `hair` | `#2b2329` | 0.46 | 0.00 | 0.16 | Sheen direzionale 0.8 |
| `metal` | `#9dabb3` | 0.31 | 0.82 | 0.30 | Riflessi selettivi |
| `wood` | `#83603f` | 0.84 | 0.00 | 0.05 | Facce piatte |
| `stone` | `#8b8d82` | 0.94 | 0.00 | 0.04 | Facce piatte |
| `foliage` | `#6f8a58` | 0.95 | 0.00 | 0.03 | Estensione ambiente, facce piatte |
| `emissive` | `#8fe5ef` | 0.40 | 0.00 | 0.10 | Intensità 0.9, solo dettagli |
| `weaponGlow` | `#9fe8e3` | 0.34 | 0.28 | 0.22 | Intensità 0.22 |
| `eye` | `#eceade` | 0.14 | 0.00 | 0.28 | Sclera/iride/pupilla |

Regole:

1. Il rim è un termine speculare aggiunto dopo il calcolo luci; non può superare 0.35.
2. L'emissivo non può superare intensità 1.0 e non può essere usato per compensare geometria.
3. Le tinte di squadra (`#8fe5ef`, `#e07a55`) sono riservate agli indicatori di gioco.
4. Ogni nuova superficie usa una famiglia esistente. Aggiungere una famiglia è una modifica di
   direzione artistica e richiede approvazione del founder.
5. Il colore per-istanza si ottiene con `materials.get(family, tint)`; nessuna proprietà del
   materiale viene mutata a runtime.

## 2. Budget geometrici

Sono **tetti di revisione**, non obiettivi di poligoni. Il conteggio include solo geometria visibile.

| Contesto | Tetto corpo | Tetto arma |
| --- | --- | --- |
| `master` (creator, hub, armeria) | 50.000 triangoli | 4.000 |
| `gameplay` (PvP, PvE) | 12.000 triangoli | 2.000 |
| `compact` (compatibilità) | 1.799 triangoli | 2.000 |

Stato misurato del personaggio (I1, via banco personaggio e test di contratto):

| Configurazione | Triangoli | Vertici | Ossa | Draw call | Altezza |
| --- | --- | --- | --- | --- | --- |
| Femminile atletica (default) | 5.962 | 3.715 | 19 | 12 | 1.71 m |
| Maschile muscoloso, capelli corti | 5.828 | 3.648 | 19 | 12 | 1.80 m |

Il valore è sotto il tetto `gameplay` e molto sotto `master`: c'è margine per dettaglio, che va
aggiunto con criterio artistico e non per gonfiare il conteggio.

### Mappa

Emberhold è geometria di scena, non un personaggio: 60 × 46 m, 27 rettangoli di muro compilati, 17
cespugli, 25 coperture. Il debug HUD misura il costo reale (triangoli e draw call) e resta la fonte
per la revisione; non esiste ancora un tetto di mappa approvato dal founder. Regola già vincolante:
ogni muro o copertura visibile viene dagli stessi dati usati da collisione e LoS, e nessuna geometria
decorativa blocca il movimento.

## 3. Fairness competitiva

- Campo visivo identico per tutti: stage 16:9, fov 42°, distanza fissa. Test dedicato su 10 formati.
- Nessuno zoom dinamico in partita competitiva.
- Skin e cosmetici non possono cambiare silhouette percepita in modo vantaggioso, colore di squadra
  o visibilità degli attacchi.
- Ogni attacco deve avere un'anticipazione visibile indipendente dalla skin.
- Gli effetti non possono coprire l'anticipazione avversaria.
- La qualità grafica bassa non può rimuovere ostacoli o elementi che limitano la visibilità.
- In PvP vale il profilo controllato: glow decorativi spenti. Possono essere emissivi solo gli
  elementi che danno informazione — anello del giocatore, cristalli dei siti, braciere di mid,
  telegraph e indicatori di squadra; nessun glow ambientale gratuito.
- Oro, ciano e magenta non possono dominare l'ambiente PvP come tinte emissive: sono riservati a
  squadre, pericolo e abilità. I pavimenti usano ocra/terracotta/blu desaturati, distinti dai valori
  dei telegraph; il bordo dorato dei muri è un accento sottile.
- La camera fissa può stare dietro il bordo sud: l'anello perimetrale resta a 0,9 m, sotto la soglia
  di occlusione (1,7 m), quindi non nasconde il giocatore né taglia la LoS.

## 4. Personaggio

- Due basi geometriche indipendenti; il test confronta le superfici maschile e femminile.
- Le differenze di volto, capelli e corporatura sono geometriche, non di texture.
- Blend shape limitati alla testa; possono muovere solo vertici del range testa.
- Lo skinning usa al massimo 4 influenze per vertice, normalizzate a 1.
- Ogni parte dichiara la catena di ossa ammessa: nessun peso che attraversa il corpo per caso.
- Ogni acconciatura deve avere una firma geometrica distinta (test).

## 5. Animazione

- Le clip sono autoriali e dichiarate: `idle`, `run`, `sprint`.
- Il blending è per peso, guidato dalla velocità e dallo stato di sprint; non dalla posizione.
- Le animazioni non possono bloccare il controllo: il movimento resta governato dalla simulazione.
- Il ciclo di corsa deve accelerare con la velocità entro limiti dichiarati.

## 6. Procedura per un nuovo asset

1. Scegliere la famiglia di materiali esistente.
2. Costruire la geometria con volumi, non primitive visibili.
3. Dichiarare catena di skinning o osso rigido.
4. Registrare il contratto visivo (mesh, socket, profilo di animazione) prima di renderlo giocabile.
5. Aggiungere un test di contratto se introduce un invariante nuovo.
6. Ottenere la revisione artistica del founder.

## 7. Divieti applicati

- Materiale fuori dalla libreria → test rosso.
- Materiale che altera timing, danno o movimento → vietato per architettura (presentazione separata).
- Asset senza contratto visivo in un sistema giocabile → vietato da `AGENTS.md` §2.8.
