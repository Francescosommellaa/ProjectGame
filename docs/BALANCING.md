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
passo dei bot in ingaggio e ritirata, layout dei due stick, determinismo). Suite completa: 67 test
verdi su 6 file.

## 3.1 Movimento in attacco, copertura e pressione dei bot (implementato, playtest 7 dic)

Il fondatore ha giocato la build e ha riportato: attaccare quasi ferma il personaggio, i bot sono
velocissimi e reagiscono all'istante, non c'è via di fuga, i muri non parano i colpi. Le cause erano
numeriche, non di sensazione:

| Problema | Causa misurata | Correzione |
| --- | --- | --- |
| Attacco che radica | mobilità 0,45 / 0,2 / 0,55 | 0,85 / 0,78 / 0,95: l'arco impegna il colpo, non i piedi |
| Nessuna fuga | attacco lento + bot a 0,9 di throttle e inseguimento continuo | bot a 0,82 (~4,2 m/s contro 5,1) e memoria limitata |
| Bot onniscienti | targeting su tutta la lista, senza linea di vista né raggio | `DRILL.sight` 9 m + `hasLineOfSight`, memoria 1,3 s |
| Reazione istantanea | mira riscritta ogni frame e commit sulla posizione viva | `DRILL.reaction` 0,45 s, mira a cadenza `DRILL.track` 0,18 s, `think` 1,05–1,55 s |
| Muri che non parano | il test dell'arco ignorava gli ostacoli | copertura ≥ `ATTACK.coverHeight` (1,2 m) ferma il colpo; le casse basse no |

Copertura: la stessa linea di vista decide percezione dei bot e fendente, quindi un muro è
protezione e informazione insieme. Il peek funziona: si esce, si colpisce, si rientra.

Misure headless del 7 dic (simulazione, non playtest umano):

- Duello 1v1 contro una sentinella, 12 s: 6 fendenti, 93% a segno su un bersaglio fermo, 83% su uno
  che strafea. I bot colpiscono ancora; non sono passivi.
- Drill completo, giocatore fermo: primo fendente a 1,28 s, primo colpo subito a 1,55 s, una morte
  in 20 s (con l'attacco che radicava il tempo di vita era di pochi secondi).
- Drill completo, giocatore dietro il muro ovest: zero colpi subiti in 20 s.

Calibrazione aperta: se in pollice i bot risultano troppo passivi si alza `sight` o `botThrottle`,
non la mira istantanea; se il fendente sembra troppo gratuito si abbassa `windupMobility`, non la
velocità di corsa. La sensazione reale con due pollici resta da verificare su hardware.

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
