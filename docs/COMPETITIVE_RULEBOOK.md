# Regolamento competitivo — Cerca e Distruggi 4v4

**Stato: implementato nella simulazione locale.** La macchina a stati, la bomba, l'economia e il
formato vivono in `src/sim/pvp.ts`; i numeri in `PVP` e `ECONOMY`
(`src/core/config.ts`, `src/sim/weapons.ts`). Non esiste ancora il match server: la stessa
simulazione è scritta per girarci senza modifiche, ma l'autorità resta locale al client di prova.

Verifiche: `tests/pvp.test.ts` (macchina a stati, vittorie, bomba, lati, overtime),
`tests/buy.test.ts` (economia e finestra acquisti). Ogni condizione di vittoria ha un test dedicato.

## 1. Formato

- Due roster da quattro: **alpha** (giocatore + 3 alleati) e **bravo** (4 avversari).
- Identità di squadra e ruolo sono separati: alpha e bravo si scambiano attacco e difesa, la rosta
  non cambia. Fonte: `src/sim/teams.ts`, `PvpMatch.sides`.
- Una vita per round, nessun respawn.
- Otto round regolamentari in due metà da quattro. Cambio lato esattamente dopo il quarto round.
- Vince chi ha più round alla fine dei regolamentari. Parità: **overtime** a blocchi di sei round
  (due metà da tre), con cambio lato all'ingresso e a metà di ogni blocco. Il blocco decide la
  partita; un blocco in parità ne apre un altro.

| Parametro | Valore | Dove |
| --- | --- | --- |
| Round regolamentari | 8 | `PVP.regulationRounds` |
| Cambio lato | dopo il round 4, poi a ogni metà overtime | `PVP.halftimeAfterRound` |
| Round overtime | 6 per blocco, metà da 3 | `PVP.overtimeRounds`, `PVP.overtimeHalfRounds` |
| Durata round | 120 s | `PVP.roundDuration` |
| Preparazione/acquisti | 10 s | `ECONOMY.buyPhaseSeconds` |
| Piantagione | 4,0 s | `PVP.plantTime` |
| Disattivazione | 5,0 s | `PVP.defuseTime` |
| Fusibile | 50 s | `PVP.bombFuse` |
| Congelamento fine round | 3 s | `PVP.roundEndSeconds` |
| Congelamento cambio lato | 2,5 s | `PVP.sideSwapSeconds` |

Questi numeri sono la lettura corrente del regolamento ed è **una decisione che richiede conferma
del founder** (vedi `DECISIONS.md`, D13). Sono dati: cambiarli non tocca il motore.

## 2. Fasi della partita

La macchina a stati è esplicita (`RoundPhase`): `preparation` → `combat` → `postPlant` →
`roundEnd` → `sideSwap` → `matchEnd`.

| Fase | Regole |
| --- | --- |
| Preparazione | Acquisti attivi. Nessun colpo, nessun danno, nessuna interazione con la bomba. Ogni corpo è confinato nella propria zona di spawn. Nessuno può uscire. |
| Combattimento | Movimento, mira manuale e colpi attivi. La bomba può essere raccolta, trasportata e piantata. |
| Post-plant | Il fusibile sostituisce il timer di round. Il combattimento continua. Solo il disinnesco o la detonazione chiudono il round; anche l'eliminazione dei difensori chiude il round (non possono più disinnescare). |
| Fine round | Freeze di 3 s, punteggio ed economia aggiornati, poi nuovo round o fine partita. |
| Cambio lato | Freeze di 2,5 s; roster scambiati di lato, spawn scambiati, bot riassegnati al nuovo ruolo. |
| Fine partita | Freeze di 6 s con esito, poi ritorno all'hub. Nessuna penalità: la partita è conclusa. |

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
- Una partita portata a termine (`matchEnd`) non è un abbandono e non applica attese.

## 8. Trasparenza nel client

L'HUD mostra round, punteggio per ruolo, fase corrente, timer (acquisti, round o fusibile), stato
dell'oggetto, portatore e progresso. L'esito del round e della partita è mostrato con la causa.
Nessun numero mostrato è decorativo: tutti vengono dalla simulazione.

## 9. Criteri di accettazione I3 — stato

| Criterio | Stato |
| --- | --- |
| Ogni condizione di vittoria ha un test dedicato | fatto (`tests/pvp.test.ts`) |
| Il cambio lato avviene esattamente al round previsto | fatto |
| L'attivazione è interrompibile e riprende dallo stato corretto | fatto |
| La detonazione termina il round anche con gli attaccanti eliminati | fatto |
| I tempi sono caricati da configurazione, non scritti nel round | fatto |
| Autorità server su round e obiettivo | **non fatto** (multiplayer non implementato) |
