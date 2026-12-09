# Direzione artistica — ProjectGame

Identità: **chibi cartoon fantasy notturno**, luminoso e leggibile, con materiali opachi e bordi
dorati. Il founder ha indicato **XP Hero** come riferimento di stile per personaggi, armi e
ambientazione: da lì prendiamo il linguaggio (proporzioni, saturazione, notte viola, oro, magia
colorata), **non** asset, personaggi, icone o UI copiati. Il gioco resta originale.

Vincolo competitivo: lo stile non può ridurre la lettura del combattimento. Sagoma, tinta di
squadra e telegraph restano più importanti del dettaglio.

> **Nota di stato — 8 dicembre 2026.** La presentazione in build è quella **chiara e satura** di
> `PRESENTATION` (cielo, prato, volumi pieni): è la direzione artistica attuale e questa
> stabilizzazione non la tocca. La palette notturna descritta sotto è il riferimento storico della
> prima identità; l'allineamento tra testo e build è una decisione da prendere con il founder, non una
> modifica da fare in questa task. Materiali, bordi dorati, proporzioni chibi e telegraph restano
> validi in entrambi i casi.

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
- **Emberhold**: muri a blocchi con cornice scura e lastra superiore chiara, cespugli a masse,
  pavimenti tinti per zona, talismani ai siti, braciere a mid, anello perimetrale basso.
  I volumi restano chunky e leggibili; nessun muro decorativo che non collida.
- **Muri senza fessure:** ogni rettangolo ha base e corpo sullo stesso perimetro, cornice scura e
  lastra superiore a tutta impronta. Le lastre adiacenti si toccano: nessuna fenditura scura che si
  legga come un foro. Niente scanalature decorative sulla sommità.
- **Cespugli pieni:** una gonna opaca riempie l'impronta e nove corone si sovrappongono. Non si vede
  il pavimento attraverso il fogliame, e la sagoma visibile coincide con l'area di occultamento.

## 2. Palette

| Ruolo | Colori | Uso |
| --- | --- | --- |
| Notte e pietra | `#3f4a6e`, `#364063`, `#4a5578` | Lastricato, mura, torri |
| Zone Emberhold | A terracotta, B blu-verde, mid ardesia, spawn ciano/rosso | Pavimenti: informazione prima della minimappa |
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
- ACES tone mapping, esposizione dal profilo (PvE 1.02, PvP 1.0), ombre PCFSoft. Una luce ambientale
  minima solleva le facce in ombra, così i lati dei muri restano leggibili invece di diventare neri.
- Camera prospettica fov 42°, distanza fissa, altezza sguardo 1,05 m. PvE: offset 10,8/8,2; PvP:
  13,9/10,8. Nessuno zoom dinamico.
- Nebbia 30–78 m in PvE, 32–82 m in PvP: chiude il fondale senza nascondere il campo.
- A mid un punto luce caldo sotto la fiamma del santuario: landmark senza cambiare la camera.
- L'unica camera che si muove è quella dell'hub (inquadratura d'ingresso con orbita lenta, fuori
  partita). In match la distanza resta identica per tutti i giocatori.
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

- Armi da fuoco sovradimensionate e chunky: silhouette per classe (pistola/SMG/shotgun/fucile/cecchino),
  lunghezza 0,5–1,9 m, accent emissivo per identità.
  di 1,7 m, spessore visibile, bisello largo.
- Guardia dorata con gemma colorata; nucleo magico emissivo sulla lama, coerente con la magia
  dell'arena.
- Impugnatura leggibile: mani grandi, presa netta, nessuna lama che attraversa il corpo.
- Anticipazione dell'attacco leggibile in silhouette anche in `compact`; il glow non può coprire il
  telegraph.
- Colore e gemma sono cosme­tici: non cambiano statistica, portata o hitbox.

## 7. Interfaccia

- Pannelli scuri indaco, linee sottili, oro per lo stato attivo, tipografia serif per i titoli.
- HUD essenziale: pannello del giocatore in alto a sinistra (vita e stamina numeriche, fase
d'attacco), chip callout/occultamento sotto il pannello, minimappa in alto a destra, azioni touch a
destra, centro libero.
- Nessun colore acceso fuori da oro, pergamena, magia e tinte di squadra.
- Transizioni brevi (120–220 ms).

## 8. PvE e PvP: due presentazioni

Stessa geometria e stessa simulazione, due profili (`PRESENTATION` in `src/core/config.ts`):

- **PvP — leggibilità. Profilo predefinito.** Camera competitiva fissa, ambiente più controllato,
  glow decorativo spento, rim ridotto. Restano luminosi solo gli elementi che danno informazione:
  anello del giocatore, cristalli dei siti, braciere di mid, telegraph e indicatori di squadra.
- **PvE — spettacolo.** Camera più vicina (il personaggio legge più grande), esposizione e
  saturazione alte, cristalli magici accesi, pareti magenta e ghiaccio, rim colorato. Si apre con
  `?mode=pve`; non è il default competitivo.
- In PvP l'ambiente non può usare oro, ciano o magenta come tinta **emissiva dominante** vicino ai
  combattimenti: quelle tinte restano riservate a squadre, pericolo e abilità. Le tinte dei pavimenti
  sono ocra/terracotta/blu desaturati, non gli stessi valori dei telegraph; il bordo dorato è un
  accento sottile, non una superficie di gioco.
- Il profilo non cambia hitbox, velocità, collisioni o campo visivo fra giocatori.

## 9. Vietato

- Personaggi fatti di sfere e cilindri visibili; stile Roblox.
- Testa gigante senza corpo: il chibi deve avere spalle, mani e piedi coerenti.
- Occhi a palla che escono dal viso o sclera abbagliante senza iride.
- Palette grigio-verde "medievale realistico": la notte è viola/blu con accenti caldi.
- Glow usato per nascondere geometria povera.
- UI da browser game amatoriale o da pannello amministrativo.
- Particelle che coprono telegraph o riducono la lettura del combattimento.

## 11. Linguaggio dei telegraphi

Un solo linguaggio per tutte le fazioni; cambia il colore, mai la forma o il tempo.

- **Geometria** — arco a terra costruito dalla portata e dall'angolo della simulazione. Se il
  disegno e l'hitbox divergono è un bug, non una scelta artistica.
- **Carica** — area scura completa, riempimento luminoso che cresce verso la portata.
- **Colpo** — area piena e bordo chiaro: nel frame attivo il telegraph è l'elemento più luminoso
dello schermo.
- **Recupero** — resta solo l'area scura, più ampia e piatta: si legge come "ora è scoperto".
- **Colori di fazione** — oro `#e8b866` per il giocatore, menta `#6fe3b4` per gli alleati, rosso
  brace `#e0614f` per i nemici. Sono gli stessi colori di minimappa e piastre; nessuna abilità può
  usare queste tre tinte come colore dominante.
- **Niente trasparenza additiva** — il telegraph è geometria emissiva opaca: resta leggibile anche
  con bloom, particelle o sfondi chiari, e non dipende dal blending.

## 12. Carta dell'Eco e talismani dei siti

L'obiettivo è vestito come oggetto arcano, non come una bomba: una lastra tecnologica con cornice
metallica scura, banda runica dorata e una scheggia luminosa che ruota. In mano al portatore resta
piccola e leggibile dall'alto; a terra ruota lentamente sul piano.

- **Talismano A — del Sole:** plinto a gradoni, disco metallico sostenuto da tre artigli, dodici
  denti di corona e un anello emissivo. Palette calda (oro), coerente con il sito A.
- **Talismano B — della Luna:** due corna crescenti in metallo attorno a una scheggia sospesa, con
  placca lunare sul plinto. Palette fredda (viola/blu), coerente con il sito B.
- **Sei stati, una sola lettura:** inattivo (luce bassa, respiro lento), inserimento (ambra che accelera
  con il progresso), attivato (oro che pulsa), imminente (rosso, pulsazione rapida), disinnescato
  (menta stabile), detonato (corpo spento, bagliore collassato).
- **Anello del sito = stato del talismano:** l'anello a terra dell'area prende la stessa tinta e la
  stessa cadenza del dispositivo (`TALISMAN_TINT`, condivisa), così l'urgenza si legge anche da
  lontano, senza guardare l'HUD. La lettera A/B è un badge traslucido sul bordo dell'area, mai sopra
  il talismano: due marcatori sovrapposti nascondevano il dispositivo (era il cristallo flottante del
  sito, ora rimosso).
- **Camera inclinata:** i volumi verticali si leggono, quelli orizzontali diventano righe. Il disco
  solare è quindi un sigillo in piedi (asse Z), non una piastra appoggiata; le corna lunari sono archi
  in piedi attorno alla scheggia.
- **Cespuglio = stato sul corpo:** dentro le foglie il corpo locale scende a opacità 0,5 e resta
  leggibile; fuori torna pieno. Il nemico occultato invece non viene inviato al client.
- **Talismano sgombro:** nessun prop solido entro 2,6 m dal centro del sito. L'altare di A è una
  pedana bassa sul bordo nord, non un blocco sotto il dispositivo.
- **Regola di leggibilità:** luce e particelle non coprono mai il telegraph di un colpo né il corpo di
  un combattente. L'onda d'urto è geometria emissiva bassa e larga, non un muro di fumo.
- **Suono:** spaziale, attenuato con la distanza e pannato rispetto alla visuale; le bande e la
  cadenza vengono dalla stessa funzione della luce (40–25 s, 25–10 s, ultimi 10 s, detonazione).

## 10. Criteri di qualità e limite dichiarato

La pipeline è procedurale e parametrica: volumi loft, volti a piani, capelli a masse, skinning e
blend shape. Il livello di uno sculpting manuale in Blender **non è raggiunto e non viene
dichiarato raggiunto**. Il piano per colmare il divario è in
[`CHARACTER_SYSTEM.md`](CHARACTER_SYSTEM.md) §7.

L'accettazione artistica è del founder. Un test verde non è un giudizio estetico.
