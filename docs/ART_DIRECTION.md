# Direzione artistica — ProjectGame

Identità: **chibi cartoon fantasy notturno**, luminoso e leggibile, con materiali opachi e bordi
dorati. Il founder ha indicato **XP Hero** come riferimento di stile per personaggi, armi e
ambientazione: da lì prendiamo il linguaggio (proporzioni, saturazione, notte viola, oro, magia
colorata), **non** asset, personaggi, icone o UI copiati. Il gioco resta originale.

Vincolo competitivo: lo stile non può ridurre la lettura del combattimento. Sagoma, tinta di
squadra e telegraph restano più importanti del dettaglio.

## 1. Linguaggio delle forme

- **Proporzioni chibi**: testa grande (~1/4,5 dell'altezza), occhi grandi con iride ampia, mani e
  piedi sovradimensionati, arti corti e compatti. La testa è un volume unico rigido, costruito su
  scala realistica e ingrandito attorno al collo (`HEAD_SCALE` in `character/build.ts`).
- Volumi **arrotondati e pieni**, mai cilindri nudi: deltoidi, polpacci, guance e ciocche hanno una
  propria curva.
- Silhouette leggibile a 40 px: testa, spalle, vita e capelli devono riconoscersi in controluce.
- Costumi a **strati**: tunica con orlo dorato, cintura, colletto, pauldron, bracciali, stivali.
  L'oro segna i bordi; il colore principale resta saturo e pieno.
- Ambienti con pieni e vuoti: pilastri, casse, muretti, cristalli magici, stendardi.

## 2. Palette

| Ruolo | Colori | Uso |
| --- | --- | --- |
| Notte e pietra | `#3f4a6e`, `#364063`, `#4a5578` | Lastricato, mura, torri |
| Viola profondo | `#2a1b33`, `#5a35b8` | Capelli scuri, tessuti femminili |
| Blu armatura | `#2f4bb5` | Tessuti maschili |
| Oro | `#ffc247`, `#d8b25a` | Orli, fibbie, aste, insegne |
| Brace | `#ffa552`, `#b86a33` | Torce, casse in legno, rim caldo |
| Magia | `#9b6bff`, `#54e0ff` | Cristalli, energia, occhi |
| Pelle | `#e8b48f` → `#5c3a2b` | Personaggi |
| Capelli | `#1d1a20` → `#b9b3ad`, cremisi `#b8323f`, viola `#6a4bbf` | Capelli e sopracciglia |
| Ombra atmosferica | `#0b1230` | Fondo, nebbia |
| Squadra alleata | ciano `#8fe5ef` | Anelli, indicatori alleati |
| Squadra nemica | brace `#e07a55` | Indicatori nemici |
| Allerta | `#d97352` | Vita bassa, pericolo |

Le tinte di squadra sono **riservate**: nessuna skin, arma o ambiente può usarle come colore
dominante.

## 3. Materiali

Famiglie e parametri esatti vivono in [`STYLE_CONTRACT.md`](STYLE_CONTRACT.md) e in
`src/render/materials.ts`. Regole visive:

- Superfici **opache e pulite**, da giocattolo dipinto: pelle, tessuto e pietra senza microdettaglio
  fotografico.
- Rim leggero e controllato su ogni famiglia, più forte su capelli e metallo, per staccare la
  silhouette dalla notte.
- Oro e ottone come **accento**, non come superficie diffusa.
- Emissivo solo per occhi magici, cristalli, bracieri e armi; mai per compensare geometria povera.
- Niente normal map finte: pieghe e orli sono geometria.

## 4. Luce e camera

- Chiave calda da destra-alto (`0xffdcb5`), riempimento blu-violetto da sinistra, rim magenta da
  dietro. Hemisphere indaco per l'ambiente.
- ACES tone mapping, esposizione ~1.08, ombre PCFSoft.
- Camera prospettica fov 42°, distanza fissa, altezza sguardo 1,05 m. Nessuno zoom dinamico.
- Nebbia 26–70 m: chiude il fondale senza nascondere il campo di gioco.
- Il cielo non è visibile con la camera competitiva: la notte si racconta con palette, nebbia e
  luci, non con una luna fuori inquadratura.

## 5. Personaggi

- Due basi anatomiche indipendenti, entrambe chibi: la femminile non è la maschile scalata.
- Testa ingrandita come volume rigido con occhi, iride, pupilla, riflesso e bordo scuro geometrici.
- Capelli a masse e ciocche, con frangia che incornicia il viso.
- Costume: tunica satura con orlo dorato, cintura, colletto, pauldron asimmetrico, bracciali, stivali
  grandi.
- Nessuna sessualizzazione: la sagoma comunica competenza e movimento.
- Identità cosmetica (palette, volumi) invariata a ogni livello di qualità.

## 6. Armi (I2)

Le armi non sono ancora nel build: questa è la grammatica da rispettare quando arriveranno.

- Una sola classe di arma, **sovradimensionata e chunky**: lama lunga 1,3–1,6 m per un personaggio
  di 1,7 m, spessore visibile, bisello largo.
- Guardia dorata con gemma colorata; nucleo magico emissivo sulla lama, coerente con la magia
  dell'arena.
- Impugnatura leggibile: mani grandi, presa netta, nessuna lama che attraversa il corpo.
- Anticipazione dell'attacco leggibile in silhouette anche in `compact`; il glow non può coprire il
  telegraph.
- Colore e gemma sono cosme­tici: non cambiano statistica, portata o hitbox.

## 7. Interfaccia

- Pannelli scuri indaco, linee sottili, oro per lo stato attivo, tipografia serif per i titoli.
- HUD essenziale: vita e stamina in basso a sinistra, azioni a destra, centro libero.
- Nessun colore acceso fuori da oro, pergamena, magia e tinte di squadra.
- Transizioni brevi (120–220 ms).

## 8. PvE e PvP: due presentazioni

Stessa geometria e stessa simulazione, due profili (`PRESENTATION` in `src/core/config.ts`):

- **PvE — spettacolo.** Camera più vicina (il personaggio legge più grande), esposizione e
  saturazione alte, cristalli magici accesi, pareti magenta e ghiaccio, rim colorato. È il profilo
  predefinito finché non esiste una scelta modalità nel gioco.
- **PvP — leggibilità.** Camera competitiva fissa, ambiente desaturato grigio-blu, glow decorativo
  spento, rim ridotto. Nel playfield l'unico elemento luminoso è l'anello del giocatore; in partita
  si aggiungono telegraph e indicatori di squadra.
- In PvP l'ambiente non può usare oro, ciano o magenta come colore dominante vicino ai combattimenti:
  quelle tinte restano riservate a squadre, pericolo e abilità.
- Il profilo non cambia hitbox, velocità, collisioni o campo visivo fra giocatori.

## 9. Vietato

- Personaggi fatti di sfere e cilindri visibili; stile Roblox.
- Testa gigante senza corpo: il chibi deve avere spalle, mani e piedi coerenti.
- Occhi a palla che escono dal viso o sclera abbagliante senza iride.
- Palette grigio-verde "medievale realistico": la notte è viola/blu con accenti caldi.
- Glow usato per nascondere geometria povera.
- UI da browser game amatoriale o da pannello amministrativo.
- Particelle che coprono telegraph o riducono la lettura del combattimento.

## 10. Criteri di qualità e limite dichiarato

La pipeline è procedurale e parametrica: volumi loft, volti a piani, capelli a masse, skinning e
blend shape. Il livello di uno sculpting manuale in Blender **non è raggiunto e non viene
dichiarato raggiunto**. Il piano per colmare il divario è in
[`CHARACTER_SYSTEM.md`](CHARACTER_SYSTEM.md) §7.

L'accettazione artistica è del founder. Un test verde non è un giudizio estetico.
