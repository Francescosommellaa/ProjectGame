# Regolamento competitivo — Cerca e Distruggi 4v4

**Stato: implementato nella simulazione locale.** La macchina a stati, la bomba, l'economia e il
formato vivono in `src/sim/pvp.ts`; i numeri in `PVP` e `ECONOMY`
(`src/core/config.ts`, `src/sim/weapons.ts`). Non esiste ancora il match server: la stessa
simulazione è scritta per girarci senza modifiche, ma l'autorità resta locale al client di prova.

Verifiche: `tests/pvp.test.ts` (macchina a stati, vittorie, bomba, lati, overtime),
`tests/buy.test.ts` (economia e finestra acquisti), `tests/buyPhase.test.ts` (isolamento della
preparazione: danni, barriere, bomba, bot, timer, transizione, acquisti, ripetizione, input
accodato). Ogni condizione di vittoria ha un test dedicato.

## 1. Formato

- Due roster da quattro: **alpha** (giocatore + 3 alleati) e **bravo** (4 avversari).
- Identità di squadra e ruolo sono separati: alpha e bravo si scambiano attacco e difesa, la rosta
  non cambia. Fonte: `src/sim/teams.ts`, `PvpMatch.sides`.
- Una vita per round, nessun respawn.
- **Prima a 7 round**: la partita finisce appena una roster conquista il settimo round (7-0, 7-5…).
- **Cambio lato una sola volta, dopo esattamente 6 round complessivi**, qualunque sia il punteggio
  (3-3 come 6-0).
- Al cambio lato **economia ed equipaggiamento ripartono da zero** per entrambe le roster.
- Il punteggio appartiene alla roster: non cambia quando cambia il lato.
- **6-6 → overtime**: all'ingresso entrambe le roster ricevono la stessa disponibilità economica e
  un loadout pulito. In overtime **si cambia lato dopo ogni round** e vince chi ottiene **due round
  di vantaggio** (8-6, 9-7…); un 7-6 non chiude la partita.

| Parametro | Valore | Dove |
| --- | --- | --- |
| Round per vincere | 7 | `PVP.roundsToWin` |
| Cambio lato in regolamentari | dopo 6 round complessivi | `PVP.sideSwitchAfterRounds` |
| Regolamentari massimi | 12 round (6-6 compreso) | `PVP.regulationRounds` |
| Vantaggio che chiude l'overtime | 2 round | `PVP.overtimeWinBy` |
| Durata round | 120 s | `PVP.roundDuration` |
| Preparazione/acquisti | 10 s | `ECONOMY.buyPhaseSeconds` |
| Barriere di spawn: spessore | 0,6 m | `PVP.spawnBarrierThickness` |
| Barriere di spawn: altezza | 3,2 m | `PVP.spawnBarrierHeight` |
| Piantagione | 4,0 s | `PVP.plantTime` |
| Disattivazione | 5,0 s | `PVP.defuseTime` |
| Fusibile | 50 s | `PVP.bombFuse` |
| Congelamento fine round | 3 s | `PVP.roundEndSeconds` |
| Congelamento cambio lato | 2,5 s | `PVP.sideSwapSeconds` |
| Fine partita | schermata conclusiva, nessun ritorno automatico | `matchEnd` |

Questi numeri sono la lettura corrente del regolamento ed è **una decisione che richiede conferma
del founder** (vedi `DECISIONS.md`, D13). Sono dati: cambiarli non tocca il motore.

## 2. Fasi della partita

La macchina a stati è esplicita (`RoundPhase`): `preparation` → `combat` → `postPlant` →
`roundEnd` → `sideSwap` → `matchEnd`.

| Fase | Regole |
| --- | --- |
| Preparazione | Acquisti attivi, movimento libero dentro lo spawn, menu apribile e chiudibile. Nessun colpo, nessun danno, nessuna abilità, nessuna interazione con la bomba e nessuna informazione sugli avversari. Un anello di barriere con collisione reale chiude ogni uscita dello spawn, per giocatori e bot. |
| Combattimento | Movimento, mira manuale e colpi attivi. La bomba può essere raccolta, trasportata e piantata. |
| Post-plant | Il fusibile sostituisce il timer di round. Il combattimento continua. Solo il disinnesco o la detonazione chiudono il round; anche l'eliminazione dei difensori chiude il round (non possono più disinnescare). |
| Fine round | Freeze di 3 s, punteggio ed economia aggiornati, poi nuovo round o fine partita. |
| Cambio lato | Freeze di 2,5 s; roster scambiati di lato, spawn scambiati, bot riassegnati al nuovo ruolo. A metà regolamentari azzera anche economia ed equipaggiamento. |
| Fine partita | Stato terminale: la simulazione non avanza più, nessun round riparte. La schermata conclusiva resta finché il giocatore sceglie «Nuova partita» o «Torna all'hub». Nessuna penalità: la partita è conclusa. |

### Barriere di preparazione e transizione

La preparazione è uno stato della simulazione, non un menu con un countdown. `src/sim/pvp.ts`
costruisce un anello di quattro lastre per ciascuno spawn dai dati di `SPAWNS` e le inserisce nel
mondo di collisione dello skirmish (`Skirmish.world`, non solo `map.world`) per tutta la durata del
buy. Il corpo risolve contro le stesse lastre di un muro: sprint, passo e separazione non le
attraversano, e non esiste un clamp di riserva che possa mascherare un errore di geometria.

Allo scadere del countdown `beginCombat` esegue, nello stesso tick e prima di qualunque passo dei
corpi:

1. chiude la finestra acquisti (`buyRemaining = 0`, fase `combat`);
2. riporta il timer di round a 120 s e lo fa partire dal tick successivo;
3. rimuove le barriere dal mondo di collisione;
4. arma combattimento, abilità e interazioni con la bomba;
5. azzera i buffer di attacco (`match.buffer`, `skirmish.buffer`) e le canalizzazioni;
6. lascia alla presentazione il compito di chiudere il pannello e mostrare il cue «Combattimento».

Intel: durante la preparazione la simulazione nega l'informazione sugli avversari
(`enemyIntelAllowed`). I bot non eseguono nemmeno la percezione e restano nel proprio spawn, quindi
non possono vedere né inseguire nessuno; HUD e minimappa usano la stessa regola. La preparazione si
ripete identica a ogni round, dopo il cambio lato e in overtime, perché nasce da `beginRound`.

## 3. Obiettivo e condizioni di vittoria

Gli attaccanti devono portare l'artefatto su A o B e piantarlo. I difensori lo impediscono,
eliminano gli attaccanti prima della piantagione o disinnescano.

| Condizione | Vincitore |
| --- | --- |
| Tutti gli attaccanti eliminati **prima** della piantagione | Difensori |
| Tutti i difensori eliminati | Attaccanti |
| Timer di round scaduto senza piantagione | Difensori |
| Bomba detonata | Attaccanti |
| Bomba disinnescata | Difensori |
| Una roster arriva a 7 round (regolamentari) | Quella roster |
| Una roster ha due round di vantaggio (overtime) | Quella roster |

**Correzione vincolante:** dopo la piantagione, l'eliminazione degli attaccanti **non** assegna il
round ai difensori. Il fusibile continua e i difensori possono vincere solo disinnescando. Questa
riga sostituisce la formulazione precedente del §2, che era ambigua.

Disinnesco: può iniziare all'ultimo secondo; mentre è in corso il fusibile è congelato, quindi un
disinnesco avviato in tempo vince il round anche se si completa oltre il tempo nominale del
fusibile.

## 4. Bomba

- A inizio round la bomba è in mano a un attaccante (il giocatore, se il suo roster attacca).
- **Proprietà reale:** solo il portatore può piantare, e solo dentro il raggio di un sito.
- **Caduta:** se il portatore muore, la bomba cade dove è caduto e il round continua.
- **Raccolta:** i bot la raccolgono attraversandola; il giocatore deve tenere premuta l'azione
  contestuale. Nessuna interazione automatica viene eseguita al posto del giocatore.
- **Piantagione:** 4 s, interrotta da movimento, morte, uscita dal sito o rilascio dell'azione.
  Interromperla non fa perdere la bomba.
- **Disinnesco:** 5 s entro 2,5 m dalla bomba, interrotto da morte, allontanamento, movimento o
  rilascio.
- La bomba non è un inventario e non viene mostrata come tale: lo stato è leggibile nell'HUD
  (`Bomba: …`, portatore, progresso di piantagione/disinnesco).

## 5. Economia

| Voce | Valore |
| --- | --- |
| Denaro iniziale (partita e round) | 800 |
| Tetto | 9.000 |
| Vittoria round | 3.000 a tutti i membri del roster |
| Sconfitta | 1.400, +500 per sconfitta consecutiva, massimo 3.400 |
| Eliminazione | 300 a chi mette KO il bersaglio, una sola volta per bersaglio |
| Piantagione | 300 al portatore |
| Disinnesco | 300 a chi disinnesca |
| Limite abilità possedute | 3 (nessuna abilità è oggi in vendita, §6) |

- Il denaro non si perde mai. Chi muore perde arma, scudo e abilità acquistate; chi sopravvive le
  porta al round successivo.
- Una partita nuova (ingresso in arena, ritorno all'hub) riporta denaro, arma, munizioni, scudo,
  abilità e vita ai valori iniziali.
- Lo scudo si compra una volta per round (bisogna venderlo per sostituirlo): evita di pagare due
  volte gli stessi punti vita.
- Cambiare arma in acquisto ricarica il caricatore nuovo e annulla una ricarica in corso.

## 6. Abilità

Le sei abilità in `ABILITIES` sono contenuto **pianificato**: nessuna ha ancora un effetto nella
simulazione (`implemented: false`). Il negozio le mostra come «In arrivo» e non le vende. Il limite
di tre resta nel modello dati per quando saranno implementate. Vedi `DECISIONS.md` D14: è una
decisione che richiede conferma del founder.

## 7. Abbandoni, AFK e penalità

- Uscita volontaria: sempre confermata nel menu partita, con l'attesa dichiarata.
- Il **menu di pausa non sospende il controllo AFK**: la simulazione si ferma, il cronometro no.
  Solo l'input conta come attività.
- Dopo 60 s senza input compare l'avviso con conto alla rovescia di 20 s; alla scadenza la partita
  viene lasciata e si applica la stessa penalità di un abbandono. L'avviso è sopra il menu di pausa.
- Progressione: 1° abbandono gratis, poi 5, 10, 20 minuti, poi raddoppio.
- Il registro è locale (`src/core/penalties.ts`). Quando esisterà il match server, il registro si
  sposta lato server e il client ne diventa lo specchio: **oggi non è autoritativo**.
- Una partita portata a termine (`matchEnd`) non è un abbandono e non applica attese: il controllo
  AFK si ferma a partita conclusa e le due azioni della schermata finale sono gratuite.

## 8. Trasparenza nel client

L'HUD mostra round, punteggio per ruolo, fase corrente, timer (acquisti, round o fusibile), stato
dell'oggetto, portatore e progresso. L'esito del round e della partita è mostrato con la causa.
Nessun numero mostrato è decorativo: tutti vengono dalla simulazione.

## 9. Risultato e schermata conclusiva

Una partita decisa produce un risultato immutabile (`PvpMatch.result`) e una schermata che mostra:

- esito: **Vittoria** o **Sconfitta** dal punto di vista della roster del giocatore;
- punteggio finale per roster (es. 7-5, 8-6);
- eliminazioni, morti e assist di ogni giocatore, con i totali di squadra;
- due azioni: **Nuova partita** (reset completo, stessa arena) e **Torna all'hub**.

Nessun round parte automaticamente e non c'è ritorno automatico all'hub. La schermata legge solo
`PvpMatch.scores` e `PvpMatch.stats`: nessun numero è inventato dalla UI.

## 10. Criteri di accettazione I3 — stato

| Criterio | Stato |
| --- | --- |
| Ogni condizione di vittoria ha un test dedicato | fatto (`tests/pvp.test.ts`) |
| Vittoria 7-0 e 7-5; cambio lato sul 3-3 e sul 6-0; punteggio per roster | fatto |
| Overtime su 6-6, prosecuzione su 7-7, vittoria 8-6 e 9-7 | fatto |
| Nessun nuovo round dopo la vittoria; ritorno all'hub senza penalità | fatto (stato terminale + `exitRequiresPenalty`) |
| L'attivazione è interrompibile e riprende dallo stato corretto | fatto |
| La detonazione termina il round anche con gli attaccanti eliminati | fatto |
| I tempi sono caricati da configurazione, non scritti nel round | fatto |
| Autorità server su round, obiettivo e statistiche | **non fatto** (multiplayer non implementato) |
