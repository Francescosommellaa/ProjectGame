# Combat system

**Stato: implementato in simulazione locale, non ancora autoritativo.** Armi da fuoco hitscan con
cono di mira manuale, tre fasi d'attacco, munizioni e ricarica, falloff per distanza, knockback,
copertura reale e bot con percezione limitata. Restano fuori: abilità con effetto, duello 1v1 e
autorità server (I3). Valori in `src/sim/weapons.ts` e `src/core/config.ts`; implementazione in
`src/sim/combat.ts` e `src/sim/skirmish.ts`; contratti in `tests/combat.test.ts`,
`tests/weapons.test.ts`, `tests/movement.test.ts`.

Il combattimento non è più a fendenti: il modello a arco in mischia descritto nelle prime versioni
di questo documento è stato sostituito da colpi a distanza con cono di mira.

## 1. Principi

1. Realtime, preciso, skill-based. La semplicità dei controlli non riduce la profondità.
2. Nessun autoplay e nessuna selezione automatica del bersaglio: la mira è manuale (D2). Nessun aim
   assist, nessuna magnetizzazione.
3. Almeno il 75% della difficoltà contro giocatori deriva da decisioni, timing e conoscenza.
4. Nessun esito casuale: nessun critico, nessuna deviazione di proiettile oltre al cono dichiarato,
   nessun roll.
5. Ogni colpo ha un'anticipazione visibile e una finestra di punizione.

## 2. Macchina dell'attacco

Ogni colpo attraversa tre fasi dichiarate, con tempi per arma:

| Fase | Significato | Comportamento |
| --- | --- | --- |
| `windup` | anticipazione | l'avversario legge il colpo; mobilità ridotta dall'arma |
| `active` | finestra di colpo | la simulazione risolve il colpo; il facing è impegnato |
| `recovery` | recupero | finestra di punizione; si può ancora muovere |

- L'input durante le fasi viene bufferizzato per una finestra breve (`ATTACK.buffer`, 0,20 s), non
  eseguito a sorpresa.
- Il facing è impegnato al commit: durante `windup` e `active` non si ruota il cono. È ciò che rende
  la telegrafia onesta.
- Un colpo colpisce ogni bersaglio una sola volta per swing (`attack.hitIds`).
- Il colpo consuma un proiettile nella finestra attiva; con il caricatore vuoto parte la ricarica.
- Il tempo reale tra due colpi è il **ciclo completo** `windup + active + recovery + cooldown`, non
  il solo cooldown. L'armeria e il negozio pubblicano questo valore (`fireCycleSeconds`), così il
  numero mostrato è quello che la simulazione esegue.
- Attaccare non radica: la mobilità resta dichiarata per arma (0,82–1,0 circa), quindi un ingaggio ha
  sempre una via d'uscita. Il passo è rifiutato in carica e nel colpo perché sposterebbe la
  telegrafia, consentito in recupero.
- **La copertura para il colpo.** La linea di vista è valutata con gli stessi ostacoli della
  simulazione: un ostacolo alto almeno `coverHeight` ferma il colpo, una cassa bassa no. La stessa
  funzione governa la percezione dei bot, quindi un muro è protezione e informazione insieme.

## 3. Classi e compensazioni

Tutte le armi sono da fuoco (hitscan). Il danno resta pieno fino al 35% della portata e poi scende
(falloff per arma); il cono d'aim (`halfAngle`) decide se il bersaglio è colpito. Lo shotgun risolve
per pallini con spread, contati contro il raggio del corpo (`ATTACK.bodyRadius`, 0,45 m): a bruciapelo
entra tutto il carico, a distanza solo i pallini che coprono la sagoma. La letalità è tarata per
classe (3–4 colpi pistola, 4–5 SMG, 1–2 shotgun, 2–3 fucile, 2 tiratore, 1–2 cecchino) e verificata
contro la simulazione in `tests/balance.test.ts`, con e senza scudo. Lo scudo è un buffer di 15 o 25
punti, non una seconda barra di vita: non deve allungare un duello oltre 1,25 s dal primo colpo.

| Classe | Ottiene | Paga |
| --- | --- | --- |
| Pistola | equilibrio, mobilità alta | danno contenuto, portata media |
| SMG | cadenza elevata, movimento | portata corta, spread, ricarica frequente |
| Shotgun | danno a bruciapelo, knockback | portata corta, cono largo, ricarica lenta |
| Fucile | equilibrio medio-lungo raggio | mobilità ridotta, carica più lenta |
| Tiratore | precisione e portata | cadenza bassa, mobilità bassa |
| Cecchino | danno massimo, portata estrema | cadenza bassissima, mobilità bassa |

Roster: 12 armi in queste 6 classi (`WEAPONS`). Le statistiche pubblicate (danno, portata, cadenza,
mobilità, munizioni, ricarica, falloff) sono le stesse che la simulazione usa; `tests/weapons.test.ts`
verifica che cadenza e falloff mostrati coincidano con il modello.

## 4. Stamina, sprint e passo

- Sprint a raffica direzionale, non una modalità da tenere premuta (implementato).
- Costo iniziale, drain, ritardo di rigenerazione, cooldown, soglia minima in `STAMINA`.
- Lo sprint consente di sottrarsi a un ingaggio, non garantisce la fuga.
- Il passo (0,15 s, 13,5 m/s, sterzata 16 rad/s) è il verbo di movimento che rende la schivata una
  decisione: costo 18, cooldown 0,52 s, buffer 0,18 s. Non infligge danno e non dà invulnerabilità.
- Il passo è disponibile in idle e in recupero, rifiutato in carica e nel colpo.
- La prontezza del passo nell'HUD usa lo stesso gate dell'input (`canStepNow`).

## 5. Knockback

- Impulso direzionale applicato all'impatto, con decadimento (`knockbackForce`, `knockbackTime` per
  arma).
- Crea spazio e favorisce il riposizionamento: non è uno stun.
- Il rinculo non sposta il facing né interrompe una fase: un colpo subito non cancella la mira.

## 6. Abilità

Le sei abilità in `ABILITIES` sono contenuto pianificato: nessuna ha un effetto nella simulazione
(`implemented: false`). Ogni voce dichiara comunque costo, famiglia e counterplay previsto.

Regola applicata: **il negozio non vende un'abilità che la simulazione non esegue.** Le abilità
compaiono come «In arrivo» e il pulsante di acquisto è disabilitato. Il limite di tre possedute resta
nel modello per quando saranno implementate. Vedi `DECISIONS.md` D14 (decisione da confermare).

## 7. Bot

- Percezione dalla posizione del bot, non dal server intero: raggio `SKIRMISH.engageRange` (9 m) e
  linea di vista. Un muro nasconde il corpo: il bot non lo insegue e non ci spara attraverso.
- Memoria dell'ultima posizione nota, poi ritorno al punto di hold. Non è onnisciente.
- Latenza di reazione (`SKIRMISH.reaction`, 0,32 s + spread), percezione a cadenza
  (`SKIRMISH.think`, 0,55 s + spread), non un servo per frame.
- I bot usano la stessa simulazione di movimento, attacco, munizioni e stamina del giocatore.
- Durante la fase acquisti i bot non percepiscono, non hanno target e non ingaggiano: restano nel
  proprio spawn, dietro le stesse barriere collidibili del giocatore, senza ricevere alcuna
  informazione sulla posizione degli avversari.
- Un bot che sta piantando o disinnescando è fermo (`holding`) e non spara: la canalizzazione possiede
  il corpo, esattamente come per il giocatore. Il giocatore, invece, può muoversi e combattere dentro
  l'area: il canale si azzera solo uscendo, morendo o sotto contesa.
- **Obiettivo:** i bot leggono una vista in sola lettura della carta e del talismano
  (`Skirmish.objective`). Il portatore cammina verso il sito; gli attaccanti scortano il portatore,
  presidiano il talismano attivo e convergono sul difensore che sta disinnescando; i difensori
  convergono sul talismano attivo per disinnescarlo. Le posizioni sono conoscenza di squadra, non
  intel nemico: nessun bot vede un avversario dietro un muro.
- Difficoltà = qualità delle decisioni, non bonus di statistiche. La maggiore letalità non è
  compensata con mira o onniscienza: i bot usano gli stessi tempi, la stessa carica e la stessa
  copertura del giocatore.

## 8. Duello 1v1 (banco di prova, pianificato)

Non implementato. Il banco di prova attuale è il 4v4 contro bot.

## 9. Autorità

La logica vive in `src/sim/`, senza DOM, Three.js, timer o randomness: la stessa simulazione potrà
girare sul match server. Oggi l'esito è calcolato nel client di prova; l'autorità server arriva con
I3 e non viene dichiarata acquisita.

## 10. Criteri di accettazione

- Nessun matchup oltre il 60/40 a pari abilità (playtest e duelli simulati, non ancora misurati).
- Nessuna concatenazione di knockback toglie il controllo oltre la finestra dichiarata.
- Ogni colpo ha anticipazione e recupero misurabili.
- Un giocatore in controllo può chiudere un duello senza subire danni (test headless, da costruire
  con il duello).

## 11. Copertura dei test

`tests/combat.test.ts`: ordine e durata delle fasi, commit del facing, un colpo per bersaglio, bordo
del cono, nessun fuoco amico, morte e respawn, ripristino di vita e stamina, mobilità ridotta,
determinismo del drill, buffer che non ripete il colpo, immobilizzazione durante il respawn,
ripetizione in tenuta senza ri-mirare durante il commit, colpo fermato dalla copertura alta e non
dalle casse basse.

`tests/weapons.test.ts`: roster e prezzi, ciclo di fuoco reale, danno a distanza, mobilità applicata
alla locomozione, nessuna abilità vendibile.

`tests/movement.test.ts`: gate di fase dei bot, battito di reazione, invisibilità dietro copertura.
