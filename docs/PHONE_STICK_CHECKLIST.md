# Checklist stick su telefono fisico

Da eseguire su un dispositivo reale, in orizzontale, con il browser a tutto schermo.
Il cloud browser (~4 FPS) non è sufficiente per validare sensazione e timing.

## Preparazione

- [ ] Aprire l’URL di preview su telefono Android e iPhone, in landscape.
- [ ] Verificare che non ci siano bordi neri: lo stage deve occupare il massimo spazio possibile e il resto dello schermo deve fondersi con il fondo scuro.
- [ ] Verificare che non compaia la barra di rotazione “Ruota il dispositivo”.
- [ ] Disattivare il risparmio energetico e chiudere le altre app.
- [ ] Aprire gli strumenti di sviluppo remoti se disponibili (Chrome DevTools / Safari Web Inspector) e controllare la console: nessun errore rosso.

## Movimento (stick sinistro)

- [ ] Con stick dinamici, toccare la metà sinistra: lo stick nasce sotto il pollice e il personaggio si muove nella direzione del trascinamento.
- [ ] Rilasciare: il personaggio si ferma e lo stick scompare.
- [ ] Toccare vicino al bordo sinistro: nessun movimento anomalo o salto.
- [ ] Toccare e trascinare rapidamente in più direzioni: nessun jitter visibile.
- [ ] Con stick fissi, il stick resta nella posizione configurata e risponde solo se il tocco parte vicino alla base.

## Mira e attacco (stick destro)

- [ ] Toccare e trascinare a destra: il personaggio punta nella direzione scelta.
- [ ] Tenere il stick fuori dal centro: il colpo si ripete automaticamente al ciclo dell’arma.
- [ ] Riportare il stick al centro: l’attacco si ferma, nessun colpo con facing vecchio.
- [ ] Toccare solo il centro dello stick: nessun attacco parte.
- [ ] Il primo colpo usa la direzione del primo trascinamento, non la direzione precedente.
- [ ] L’arco oro del giocatore è visibile a riposo; durante Carica/Colpo/Recupero usa il telegrafo condiviso.

## Due stick contemporaneamente

- [ ] Muovere con il sinistro mentre si mira/attacca con il destro.
- [ ] Cambiare direzione di movimento durante un attacco senza perdere il colpo.
- [ ] Usare il pulsante Attacco e il pulsante Passo mentre un stick è attivo.
- [ ] Toccare Passo mentre si mira con il destro: scatta il passo, la mira non si perde.
- [ ] Tenere Passo: il passo sfocia nello scatto senza stacco e senza un secondo tocco.
- [ ] Verificare che non ci siano tocchi persi o stick “bloccati” dopo un rilascio rapido.

## Inversione lati

- [ ] Aprire Controlli → Invertiti.
- [ ] Verificare che il stick sinistro diventi mira/attacco e il destro movimento.
- [ ] Le etichette dei stick seguono il ruolo (Muovi / Mira).
- [ ] Tornare a Standard e verificare il ripristino.

## Stick fissi e posizioni

- [ ] Passare a Fissi.
- [ ] Trascinare entrambe le basi nella preview.
- [ ] Usare le frecce da tastiera, se disponibili, per spostare i pad.
- [ ] Ricaricare la pagina: le posizioni restano salvate.
- [ ] Premere “Ripristina posizioni”: tornano ai valori predefiniti.
- [ ] Passare a Dinamici: lo stick nasce sotto il pollice; la posizione salvata resta disponibile per quando si torna a Fissi.

## Deadzone e precisione

- [ ] Piccoli movimenti dentro la zona morta non muovono il personaggio né attaccano.
- [ ] Uscire dalla zona morta produce una risposta progressiva, non un salto.
- [ ] Mira manuale: nessun aggancio automatico al bersaglio.

## Focus e pannelli

- [ ] Aprire Controlli: il focus entra nel pannello.
- [ ] Tab e Shift+Tab restano dentro il pannello.
- [ ] Chiudere con ✕ o Esc: il focus torna al pulsante di apertura.
- [ ] Con il pannello aperto, WASD e Spazio non muovono o attaccano il personaggio.
- [ ] Con il gioco attivo e nessun pannello aperto, WASD e Spazio funzionano.
- [ ] Ripetere per il Banco personaggio.

## Installazione, orientamento e safe area

- [ ] Da browser normale, la partita non parte e compare la richiesta di installazione.
- [ ] Installare l’app dalla home del browser; l’icona è quella 192/512 o maskable, non un’icona vuota.
- [ ] Aprire l’app installata: entra in partita senza chiedere di nuovo l’installazione (fullscreen e standalone sono accettati).
- [ ] Su iPhone, con notch: HUD, stick e pulsanti non finiscono sotto la tacca né sotto l’indicatore home, in entrambi gli orientamenti.
- [ ] Il campo visivo è lo stesso di prima dell’installazione: nessun ritaglio o zoom diverso.
- [ ] Ruotare il telefono durante una partita: nessun layout rotto; l’orientamento consigliato resta orizzontale.
- [ ] Ricaricare l’app installata con la rete assente dopo la prima apertura: l’app shell si apre e la partita mostra un errore onesto, non una schermata bianca.

## Carta, round e acquisti

- [ ] In fase acquisti: nessun colpo parte, nessun tasto dedicato alla carta esiste, non si esce dallo spawn.
- [ ] Entrare nel sito con la carta: l’inserimento parte da solo; uscire o morire lo azzera; un difensore vivo nel sito lo contesta.
- [ ] Restare vicino al talismano attivo: il disinnesco parte da solo; uscire, morire o un attaccante nell’area lo azzera.
- [ ] Il progresso di inserimento e disinnesco è leggibile e non copre gli stick.
- [ ] Il menù acquisti mostra crediti personali e dei compagni, dotazione, prezzi, rimborsi, countdown e minimo del round successivo.
- [ ] Comprare un’arma tenuta: il gioco chiede di venderla prima, senza perdere crediti.
- [ ] Vendere uno scudo danneggiato: il rimborso è proporzionale ai punti rimasti.
- [ ] Aprire il menu di pausa e restare fermi: l’avviso AFK compare sopra il menu e il conto alla rovescia continua.
- [ ] A fine partita si torna all’hub senza attesa di penalità.

## Prestazioni

- [ ] Misurare FPS durante movimento + attacco continuo per almeno 30 secondi.
- [ ] Annotare dispositivo, browser, FPS medi e picchi di frame time.
- [ ] Verificare assenza di scatti durante il primo tocco e il primo attacco.
- [ ] Verificare che il telefono non diventi eccessivamente caldo.

## Esito

- [ ] Tutti i punti critici (movimento, mira, attacco, due stick, persistenza) passano.
- [ ] Eventuali problemi annotati con dispositivo, browser, passi di riproduzione e screenshot.
