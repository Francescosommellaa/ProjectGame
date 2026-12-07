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
- [ ] Tenere il stick fuori dal centro: il fendente si ripete automaticamente.
- [ ] Riportare il stick al centro: l’attacco si ferma, nessun fendente con facing vecchio.
- [ ] Toccare solo il centro dello stick: nessun attacco parte.
- [ ] Il primo fendente usa la direzione del primo trascinamento, non la direzione precedente.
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

## Prestazioni

- [ ] Misurare FPS durante movimento + attacco continuo per almeno 30 secondi.
- [ ] Annotare dispositivo, browser, FPS medi e picchi di frame time.
- [ ] Verificare assenza di scatti durante il primo tocco e il primo attacco.
- [ ] Verificare che il telefono non diventi eccessivamente caldo.

## Esito

- [ ] Tutti i punti critici (movimento, mira, attacco, due stick, persistenza) passano.
- [ ] Eventuali problemi annotati con dispositivo, browser, passi di riproduzione e screenshot.
