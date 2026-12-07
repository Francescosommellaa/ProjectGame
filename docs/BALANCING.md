# Balancing

**Stato: solo movimento, sprint e stamina.** Il combattimento non esiste ancora; i valori sotto sono
gli unici in gioco e sono centralizzati in `src/core/config.ts`.

## 1. Metodo

1. Ogni numero regolabile vive in un unico modulo dati, mai nel sistema che lo usa.
2. Nessun bilanciamento "a sensazione": si misura con simulazioni headless ripetibili
   (in I2: duelli bot contro bot, 1.000+ per matchup) e con playtest umani.
3. Criteri di accettazione:
   - Nessun matchup oltre il 60/40 a pari abilità.
   - Mirror match deterministico solo nell'input, non nell'esito: due bot identici non devono
     produrre sempre lo stesso vincitore.
   - Il tempo medio di eliminazione resta in una banda dichiarata.
4. Le correzioni si registrano qui con la data e il motivo. I test che verificano un invariante di
   bilanciamento non si indeboliscono per farli passare.

## 2. Movimento (implementato)

Modello "fusione": l'intenzione diventa moto nello stesso step fisico. Non c'è deriva tra stick e
corpo, e una superficie non combatte mai il giocatore. I valori sotto sono centralizzati in
`MOVEMENT` (`src/core/config.ts`).

| Parametro | Valore | Nota |
| --- | --- | --- |
| Velocità di corsa | 5,1 m/s | riferimento Brawl Stars, da misurare in gioco |
| Velocità di sprint | 8,0 m/s | raffica, non modalità continua |
| Accelerazione | 90 m/s² | ~60 ms a velocità piena: intento e corpo coincidono |
| Decelerazione | 145 m/s² | stop in ~35 ms |
| Contro-accelerazione | 210 m/s² | inversione di 180° in ~50 ms |
| Virata senza mira | 15 rad/s | il corpo segue la corsa quando non c'è mira manuale |
| Flusso sulle superfici | 1,0 | la componente bloccata viene rimossa, quella tangente resta a velocità piena |
| Soglia di contatto frontale | 0,18 | sotto questa quota tangente il muro ferma, non devia |
| Raggio attore | 0,34 m | hitbox di movimento |
| Arena di prova | 30 × 20 m | banco, non mappa competitiva |

Il flusso non sceglie una direzione: rimuove solo la parte del vettore del giocatore che spinge nel
muro. Su uno spigolo convesso il contatto usa la faccia che il moto sta sfiorando, non la normale
diagonale, così il corpo gira intorno allo spigolo invece di incastrarsi.

## 3. Passo (implementato)

Il passo è il secondo verbo del movimento: una spinta breve e sterzabile che ogni attore possiede.
Non è un'abilità di combattimento (nessun danno, nessuna invulnerabilità, nessuna selezione del
bersaglio). Tocco = passo, tenuta = scatto: un solo controllo, due intenzioni.

| Parametro | Valore |
| --- | --- |
| Durata | 0,17 s |
| Velocità | 12,4 m/s |
| Sterzata durante il passo | 9 rad/s |
| Accelerazione | 380 m/s² |
| Costo | 18 stamina |
| Cooldown | 0,52 s |
| Stamina minima per partire | 18 |
| Buffer d'input | 0,18 s |

Regole: disponibile da fermo (verso il facing) e in corsa (verso lo stick); sterzabile durante la
durata; rifiutato in `windup` e `active`, consentito in `recovery` come annullamento della finestra
di punizione. Il passo annulla uno sprint in corso ma non aggiunge il cooldown di riposo dello
sprint: tenendo premuto si passa dal passo alla raffica senza stacco.

Le sentinelle del drill usano lo stesso passo attraverso lo stesso gate: lo spendono per entrare in
portata da fuori e per uscire dalla propria banda di ritirata. Costo, cooldown e rifiuto in
carica/colpo sono quelli del giocatore, non una variante per bot.

Verificato da `tests/movement.test.ts` (risposta, inversione, stop, throttle analogico, flusso su
muro e spigolo, nessun guadagno di velocità, passo, cooldown, gate di stamina, finestra di attacco,
passo dei bot in ingaggio e ritirata, layout dei due stick, determinismo). Suite completa: 63 test
verdi su 6 file.

## 4. Stamina (implementato)

| Parametro | Valore |
| --- | --- |
| Massimo | 100 |
| Durata raffica | 0,62 s |
| Costo iniziale | 9 |
| Drain | 26 / s |
| Rigenerazione da fermo | 24 / s |
| Rigenerazione in movimento | 13 / s |
| Ritardo rigenerazione | 0,45 s |
| Cooldown tra raffiche | 0,22 s |
| Soglia minima per partire | 20 |
| Avviso HUD | sotto 25 |

Verificato: nessun valore negativo, rigenerazione anche in movimento, impossibile partire senza
stamina o da fermo, raffica limitata nel tempo.

## 5. Combattimento (proposta, I2)

Non ci sono ancora numeri di danno, portata o recupero. Le classi sono descritte in
`COMBAT_SYSTEM.md`; i valori entreranno in una tabella unica e saranno validati dall'harness.

Target dichiarati:

- Un colpo pesante non deve essere semplicemente più forte: deve costare mobilità e recupero.
- L'arco deve avere carica rapida, proiettile veloce e area contenuta, senza assistenza alla mira.
- Il knockback deve avere rendimenti decrescenti e non togliere il controllo oltre la finestra
  dichiarata.

## 6. Cosa non è stato misurato

- FPS su dispositivi fisici: nessun dato. Il debug HUD misura il frame locale, non un telefono.
- Sensazione del joystick con pollici reali: richiede playtest.
- Passo: durata, costo 18, cooldown 0,52 s e sterzata 9 rad/s sono tarati a ragionamento e verificati
  solo headless. La curva reale va provata con un pollice vero prima di dichiararla definitiva.
- Tempi di rotazione su mappa competitiva: la mappa non esiste.
- Bilanciamento tra classi: il combattimento non esiste.

Questi punti restano aperti e non vanno presentati come risolti.
