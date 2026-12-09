# Regolamento competitivo — Cerca e Distruggi 4v4

**Stato: implementato nella simulazione locale.** La macchina a stati, la bomba, l'economia e il
formato vivono in `src/sim/pvp.ts`; i numeri in `PVP` e `ECONOMY`
(`src/core/config.ts`, `src/sim/weapons.ts`). Non esiste ancora il match server: la stessa
simulazione è scritta per girarci senza modifiche, ma l'autorità resta locale al client di prova.

Verifiche: `tests/pvp.test.ts` (macchina a stati, vittorie, carta, lati, overtime),
`tests/economy.test.ts` (prezzi founder, pagamenti, equipaggiamento, piani dei bot e scenari di
partita), `tests/buy.test.ts` (economia e finestra acquisti), `tests/buyPhase.test.ts` (isolamento della
preparazione: danni, barriere, carta, bot, timer, transizione, acquisti, ripetizione, input
accodato), `tests/bomb.test.ts` (inserimento e disinnesco automatici, contesa, proprietà, bande di
feedback, spazialità dell'audio) e `tests/balance.test.ts` (TTK). Ogni condizione di vittoria ha un
test dedicato.

## 1. Formato

- Due roster da quattro: **alpha** (giocatore + 3 alleati) e **bravo** (4 avversari).
- Identità di squadra e ruolo sono separati: alpha e bravo si scambiano attacco e difesa, la rosta
  non cambia. Fonte: `src/sim/teams.ts`, `PvpMatch.sides`.
- Una vita per round, nessun respawn.
- **Prima a 5 round**: la partita finisce appena una roster conquista il quinto round (5-0, 5-3…).
- **Cambio lato una sola volta, dopo esattamente 4 round complessivi**, qualunque sia il punteggio
  (2-2 come 4-0).
- Al cambio lato **economia ed equipaggiamento ripartono da zero** per entrambe le roster.
- Il punteggio appartiene alla roster: non cambia quando cambia il lato.
- **4-4 → overtime**: all'ingresso entrambe le roster ricevono 4.500 crediti e un loadout pulito.
  In overtime **si cambia lato dopo ogni round**, ogni round riparte da 4.500 crediti e vince chi
  ottiene **due round di vantaggio** (6-4, 7-5…); un 5-4 non chiude la partita.

| Parametro | Valore | Dove |
| --- | --- | --- |
| Round per vincere | 5 | `PVP.roundsToWin` |
| Cambio lato in regolamentari | dopo 4 round complessivi | `PVP.sideSwitchAfterRounds` |
| Regolamentari massimi | 8 round (4-4 compreso) | `PVP.regulationRounds` |
| Vantaggio che chiude l'overtime | 2 round | `PVP.overtimeWinBy` |
| Durata round | 90 s | `PVP.roundDuration` |
| Preparazione/acquisti | 10 s | `PVP.buyPhase` (`ECONOMY.buyPhaseSeconds`) |
| Barriere di spawn: spessore | 0,6 m | `PVP.spawnBarrierThickness` |
| Barriere di spawn: altezza | 3,2 m | `PVP.spawnBarrierHeight` |
| Inserimento della carta (piantagione) | 3,0 s, automatico | `PVP.plantTime` |
| Inserimento nel talismano | 0,5 s, fusibile fermo | `PVP.cardInsert` |
| Disattivazione (disinnesco) | 5,0 s, automatico | `PVP.defuseTime` |
| Fusibile | 40 s | `PVP.bombFuse` |
| Congelamento fine round | 3 s | `PVP.roundEndSeconds` |
| Congelamento cambio lato | 2,5 s | `PVP.sideSwapSeconds` |
| Fine partita | schermata conclusiva, nessun ritorno automatico | `matchEnd` |

Questi numeri sono la decisione del founder del 9 dicembre 2026 (`DECISIONS.md`, D18; D13 è
**superata**). Sono dati: cambiarli non tocca il motore.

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
2. riporta il timer di round a 90 s e lo fa partire dal tick successivo;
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
| Una roster arriva a 5 round (regolamentari) | Quella roster |
| Una roster ha due round di vantaggio (overtime) | Quella roster |

**Correzione vincolante:** dopo la piantagione, l'eliminazione degli attaccanti **non** assegna il
round ai difensori. Il fusibile continua e i difensori possono vincere solo disinnescando. Questa
riga sostituisce la formulazione precedente del §2, che era ambigua.

Disinnesco: può iniziare all'ultimo secondo; mentre è in corso il fusibile è congelato, quindi un
disinnesco avviato in tempo vince il round anche se si completa oltre il tempo nominale del
fusibile. Il disinnesco è automatico: basta restare nell'area per 5 s consecutivi.

**Contesa:** la presenza di un nemico vivo nell'area interrompe il canale e lo riporta a zero. Un
difensore dentro il sito blocca l'inserimento della carta; un attaccante entro il raggio del
talismano blocca il disinnesco.

## 4. La carta dell'Eco e i talismani

L'obiettivo non è un esplosivo convenzionale: è la **Scheggia dell'Eco**, una carta arcano-tecnica
originale in `src/sim/bomb.ts` (`CARD`). Ogni sito ha un talismano permanente, diverso per forma e
colore (`TALISMANS`), che è l'unico dispositivo capace di attivarla.

- A inizio round la carta è in mano a un attaccante (il giocatore, se il suo roster attacca).
- **Visibile:** la carta è sulla figura del portatore (sopra la testa) e nominata nell'HUD.
- **Proprietà reale e unica:** non si duplica; solo il portatore può inserirla, e solo dentro il
  raggio di un sito.
- **Caduta:** se il portatore muore, la carta cade dove è caduto e il round continua.
- **Raccolta:** automatica per qualunque attaccante vivo che le passi vicino (2 m). I difensori non
  possono raccoglierla.
- **Inserimento (piantagione):** automatico, 3 s consecutivi dentro il sito. Il portatore può muoversi
  e combattere dentro l'area. Uscire, morire o un difensore vivo nel sito azzera l'avanzamento, che
  riparte da zero; la carta resta al portatore se è ancora vivo.
- **Handoff:** al completamento la carta entra nel talismano con una breve animazione (0,5 s) e solo
  dopo parte il fusibile da 40 s.
- **Disinnesco:** automatico, 5 s consecutivi entro 2,5 m dal talismano attivo. Il difensore può
  muoversi e combattere nell'area. Morte, uscita o un attaccante vivo nell'area azzerano
  l'avanzamento. Più difensori presenti non accelerano il disinnesco: un solo canale alla volta. Il
  fusibile resta sospeso durante un canale valido.
- **Nessun pulsante dedicato:** piantagione, raccolta e disinnesco non hanno un comando. Il pulsante
  contestuale e il tasto E sono stati rimossi.
- **Talismano a sei stati** — inattivo, inserimento in corso, attivato, detonazione imminente,
  disinnescato, detonato — con luce pulsante, bagliore del corpo e audio spaziale in
  `src/render/talisman.ts`, `src/render/bombFx.ts`, `src/render/bombAudio.ts`.
- **Bande di feedback** (`src/sim/bomb.ts`): 40–25 s pulsazione moderata e segnale periodico; 25–10 s
  cadenza e tono progressivamente crescenti; ultimi 10 s segnale diverso, più frequente e intenso;
  detonazione con accumulo, flash, onda d'urto, schegge e dissolvenza. Luce, suono e timer leggono la
  stessa funzione, quindi non possono divergere.
- L'HUD mostra nome della carta, stato, portatore e avanzamento del canale; la barra segnala il
  canale contestato.

## 5. Economia

Economia accelerata dal founder per il formato corto, ispirata a Valorant. Tutti i numeri sono in
`ECONOMY` (`src/sim/weapons.ts`), mai duplicati nella UI.

| Voce | Valore |
| --- | --- |
| Crediti iniziali | 800 |
| Tetto | 7.000 |
| Vittoria round | 3.000 a tutti i membri del roster |
| Prima sconfitta consecutiva | 2.400 |
| Seconda e successive | 2.900 |
| Eliminazione | 200 a chi mette KO, una sola volta per bersaglio |
| Piantagione | 300 a **ogni attaccante**, una sola volta per round |
| Disinnesco | 0: la vittoria del round è la ricompensa |
| Sopravvissuto senza obiettivo | 1.000 al posto del bonus sconfitta |
| Overtime | 4.500 crediti e loadout pulito a ogni round |
| Limite abilità possedute | 3 (nessuna abilità è oggi in vendita, §6) |

Regole di equipaggiamento:

- Una sola arma equipaggiata. I sopravvissuti conservano arma, **punti scudo ancora integri** e
  abilità consumabili non usate. Alla morte si perdono arma e scudo; crediti e abilità non usate
  restano.
- La vita base torna a 100 a ogni round; lo scudo non si rigenera. I punti scudo residui si
  vendono in proporzione a quelli ancora integri, mai a prezzo pieno.
- Il rimborso esiste solo nella finestra acquisti corrente. Un'arma tenuta va venduta prima di
  comprarne un'altra: nessun valore viene distrutto da una sostituzione.
- Munizioni e ricarica appartengono all'arma: un acquisto o una vendita resetta il caricatore e
  annulla una ricarica in corso. Nessuna transazione può essere ripetuta.
- Cambio lato e ingresso in overtime azzerano economia, serie di sconfitte ed equipaggiamento.
  La vittoria azzera la serie di sconfitte.

Il founder ha approvato il listino (prezzi in `WEAPONS` e `SHIELDS`): Guardiana 0, Vipera 300,
Mangusta 800, Pompa 850, Fiamma 950, Gheppio 1.000, Tempesta 1.400, Venti 1.800, Falco 2.200,
Lunare 2.500, Boia 2.700, Ciclone 3.900; scudo leggero 400, pesante 800. Le caratteristiche di
combattimento non sono cambiate: `tests/economy.test.ts` verifica il listino, il TTK reale e
l'assenza di armi che dominino un'altra a prezzo inferiore.

### Menù acquisti

Mostra crediti personali, crediti e dotazione dei compagni, prezzi, rimborsi disponibili e
countdown. In fondo indica il minimo garantito del round successivo (1.000 $) e il bonus sconfitta
in corso (2.400 o 2.900 $). In overtime indica i 4.500 $ fissi. Lo stile grafico non cambia.

### Bot

I bot usano gli stessi prezzi, gli stessi crediti e lo stesso tetto del giocatore. La roster sceglie
un piano unico dall'**media dei crediti**: full (≥ 3.300), force (≥ 2.000), half (≥ 1.300), pistol
(≥ 700) o eco. Comprano in modo deterministico nella preparazione, vendono l'arma tenuta prima di
sostituirla e non comprano abilità non simulate.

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
- punteggio finale per roster (es. 5-3, 6-4);
- eliminazioni, morti e assist di ogni giocatore, con i totali di squadra;
- due azioni: **Nuova partita** (reset completo, stessa arena) e **Torna all'hub**.

Nessun round parte automaticamente e non c'è ritorno automatico all'hub. La schermata legge solo
`PvpMatch.scores` e `PvpMatch.stats`: nessun numero è inventato dalla UI.

## 10. Criteri di accettazione I3 — stato

| Criterio | Stato |
| --- | --- |
| Ogni condizione di vittoria ha un test dedicato | fatto (`tests/pvp.test.ts`) |
| Vittoria 5-0 e 5-3; cambio lato sul 2-2 e sul 4-0; punteggio per roster | fatto |
| Overtime su 4-4, prosecuzione su 5-5, vittoria 6-4 e 7-5 | fatto |
| Listino founder, pagamenti, equipaggiamento e piani dei bot | fatto (`tests/economy.test.ts`) |
| Nessun nuovo round dopo la vittoria; ritorno all'hub senza penalità | fatto (stato terminale + `exitRequiresPenalty`) |
| L'attivazione è interrompibile e riprende dallo stato corretto | fatto |
| La detonazione termina il round anche con gli attaccanti eliminati | fatto |
| I tempi sono caricati da configurazione, non scritti nel round | fatto |
| Autorità server su round, obiettivo e statistiche | **non fatto** (multiplayer non implementato) |
