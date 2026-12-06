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

| Parametro | Valore | Nota |
| --- | --- | --- |
| Velocità di corsa | 5,1 m/s | riferimento Brawl Stars, da misurare in gioco |
| Velocità di sprint | 8,0 m/s | raffica, non modalità continua |
| Accelerazione | 34 m/s² | risposta immediata senza scatti istantanei |
| Decelerazione | 44 m/s² | stop leggibile |
| Contro-accelerazione | 52 m/s² | cambio direzione reattivo |
| Raggio attore | 0,34 m | hitbox di movimento |
| Arena di prova | 30 × 20 m | banco, non mappa competitiva |

## 3. Stamina (implementato)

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

## 4. Combattimento (proposta, I2)

Non ci sono ancora numeri di danno, portata o recupero. Le classi sono descritte in
`COMBAT_SYSTEM.md`; i valori entreranno in una tabella unica e saranno validati dall'harness.

Target dichiarati:

- Un colpo pesante non deve essere semplicemente più forte: deve costare mobilità e recupero.
- L'arco deve avere carica rapida, proiettile veloce e area contenuta, senza assistenza alla mira.
- Il knockback deve avere rendimenti decrescenti e non togliere il controllo oltre la finestra
  dichiarata.

## 5. Cosa non è stato misurato

- FPS su dispositivi fisici: nessun dato. Il debug HUD misura il frame locale, non un telefono.
- Sensazione del joystick con pollici reali: richiede playtest.
- Tempi di rotazione su mappa competitiva: la mappa non esiste.
- Bilanciamento tra classi: il combattimento non esiste.

Questi punti restano aperti e non vanno presentati come risolti.
