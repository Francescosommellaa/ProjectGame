# Competitive rulebook — Cerca e Distruggi 4v4

**Stato: regole vincolanti, non implementate.** La build attuale offre solo la prova 4v4 su
Emberhold con respawn 3 s: niente artefatto, timer, round o cambio lato. I tempi sotto sono
**proposte** configurabili, da validare in playtest (vedi `DECISIONS.md`, decisioni aperte).

## 1. Formato

- Due squadre da 4: attaccanti e difensori.
- Una vita per round, nessun respawn.
- Partita a round; cambio di lato a metà partita.
- Vittoria: numero di round conquistati.

## 2. Obiettivo

Gli attaccanti devono prendere A o B e **attivare l'artefatto arcano** (equivalente funzionale della
spike, non copia estetica). I difensori devono impedire l'attivazione, eliminare gli attaccanti prima
dell'attivazione, oppure disattivare l'artefatto prima del completamento.

Dopo l'attivazione il round continua: gli attaccanti devono proteggere l'artefatto fino alla
detonazione; i difensori possono ancora vincerlo disattivandolo o eliminando la squadra attaccante
secondo le condizioni dichiarate.

## 3. Tempi proposti (configurabili)

| Parametro | Proposta | Note |
| --- | --- | --- |
| Durata round | 120 s | tempo massimo senza piantagione; difensori vincono allo scadere |
| Piantagione artefatto | 4,0 s | interrompibile dal movimento |
| Disattivazione | 5,0 s | puo iniziare all'ultimo secondo e vincere lo stesso |
| Detonazione (fusibile) | 50 s | sostituisce il timer di round una volta piantata |
| Round per vittoria | 7 | cambio lato dopo 3 o 4 round |
| Piazzamento artefatto | a terra, area del sito | nessun inventario |

Nessun valore è definitivo: vanno provati con due squadre reali.

## 4. Round

1. Preparazione: spawn separati, nessuna visione degli avversari.
2. Inizio: gli attaccanti escono, i difensori prendono posizione.
3. Incontro: combattimento, informazioni, rotazioni.
4. Esito: tutti gli attaccanti eliminati → difensori; tutti i difensori eliminati → attaccanti;
   artefatto detonato → attaccanti; artefatto disattivato e difensori vivi → difensori.
5. Tempo scaduto senza attivazione → difensori.

## 5. Cambio lato e pareggio

- Cambio lato a metà partita con reset di economia, abilità e stato artefatto.
- Parità al termine dei round regolamentari: overtime con le stesse regole, fino a uno scarto di due
  round, oppure un round singolo con condizioni dichiarate. La scelta è da approvare.

## 6. Abbandoni, AFK e penalità

- Riconnessione consentita entro il round; il giocatore rientra con lo stato corrente.
- Squadra incompleta: nessun bot sostitutivo in Competitive. La partita può essere annullata con
  criteri dichiarati (da definire in I6).
- Uscita volontaria: sempre confermata nel menu partita. La conferma dichiara l'attesa che verrà
  applicata; non esiste un'uscita silenziosa.
- Penalità AFK/abbandono, implementata (`src/core/penalties.ts`, registro per profilo): 1° abbandono
  nessuna attesa, 2° 5 min, 3° 10 min, 4° 20 min, poi raddoppio (40, 80, ...).
- AFK: dopo 60 s senza input compare un avviso con conto alla rovescia di 20 s; alla scadenza la
  partita viene lasciata e si applica la stessa penalità di un abbandono.
- Il blocco è reale, non un avviso: il pulsante di avvio resta disabilitato con il tempo residuo
  finché l'attesa non scade. Quando il match server esisterà, il registro si sposta lato Worker e il
  client ne diventa lo specchio.

## 7. Trasparenza

L'HUD mostra round, punteggio, timer e stato artefatto. Le regole di punteggio e le penalità devono
essere leggibili nel client, non solo nella documentazione.

## 8. Criteri di accettazione I3

- Ogni condizione di vittoria ha un test automatico dedicato.
- Il cambio lato avviene esattamente al round previsto.
- L'attivazione è interrompibile e riprende dallo stato corretto.
- La detonazione termina il round anche se gli attaccanti sono stati eliminati dopo l'attivazione.
- I tempi sono caricati da configurazione, non scritti nel codice del round.
