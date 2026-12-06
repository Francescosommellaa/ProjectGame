# Character pipeline — incremento pre-produzione

## Architettura
Il catalogo canonico resta `art/style.js`. `art/character-parts.js` contiene i moduli indicizzati in bind pose: 6 combinazioni corpo/corporatura, 6 combinazioni sesso/volto (3 forme per ciascun modello), 5 acconciature a ciocche, arti, calzature e protezioni. I colori sono separati dai dati dei vertici. I pannelli dell'abito sono adattati alla superficie del torso; occhi, barba, sopracciglia e finiture minori conservano piccoli costruttori locali. Le mesh statiche sono definite nel repository, non modelli GLB scolpiti in Blender da un artista.

Il renderer non costruisce più l'anatomia con loft di primitive a runtime. Un unico kit viene composto e memorizzato in cache, poi animato dal rig gerarchico esistente. `art/mesh-pack.js` fornisce i tre asset arma nuovi (pugnali curvi, spadone con biselli, arco ricurvo), condivisi fra gameplay, anteprima e Canvas; il precedente pacchetto compresso resta compatibilità/emergenza. Nessuna dipendenza aggiuntiva.

## Cambiamenti
- Busto/bacino e arti con proporzioni distinte; spalle, collo, mani, piedi e volumi degli arti differenziati per A/B e build.
- Volto con piani frontali e laterali, naso tridimensionale, orbite, ciocche separate. Glow occhi spento per default, anche nella generazione casuale; il valore esplicito legacy resta valido.
- Pannelli avvolgenti e gilet, fibbia, spallacci, polsini, protezioni e lembi seguono il corpo; materiali/palette indipendenti.
- Risposta luce per pelle, tessuto, cuoio, metallo, capelli, occhi. La magnitudine della normale codifica il materiale (0 emissivo, 1 ambiente legacy, 2–7 carattere); direzione normalizzata per luce e riflessi. Stessa approssimazione in WebGL e Canvas.
- Posa d'ispezione nel creator, posa hero nell'hub, bacino e gambe coordinati, anticipazione/inclinazione visiva durante movimento e sprint. Il renderer legge i progressi di attacco/recovery; nessun nuovo timer di simulazione.
- Nessuna modifica a hitbox, danni, velocità, stamina, collisioni, distanze, comandi, campo visivo, equipaggiamento o regole competitive. Gli anchor arma restano invarianti rispetto alle personalizzazioni.

## Limiti
È un incremento per review, non parità artistica certificata con la reference. I moduli statici sono mesh a piani modellate nel codice, non una scultura professionale con topologia retopologizzata e pesi di skinning. Il rig rimane a parti rigide, mani/giunti non hanno deformazione organica, occhi/iride e alcune finiture sono superfici locali. Le luci non sono un sistema PBR, non esistono shadow map o self-shadow fisiche. Il fallback usa ordinamento dei triangoli, non depth buffer. Le skin condividono parte della struttura; la matrice di intersezioni durante tutte le fasi non è certificata. Per il livello finale servono asset scolpiti/retopologizzati verificati artisticamente, skinning/giunti più raffinati e validazione prestazioni su dispositivi reali, preservando il contratto condiviso. Nessun elemento di concept art è presentato come screenshot di gioco.
