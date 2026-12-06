# Combat system

**Stato: non implementato.** In I1 esistono solo movimento, sprint e stamina. Questo documento fissa
i contratti che l'implementazione di I2 dovrà rispettare; i valori numerici sono proposte da
validare in playtest.

## 1. Principi

1. Realtime, preciso, skill-based. La semplicità dei controlli non deve ridurre la profondità.
2. Nessun autoplay. Nessuna selezione automatica del bersaglio: la mira è manuale (D2).
3. Almeno il 75% della difficoltà contro giocatori, miniboss e boss deriva da decisioni, timing e
   conoscenza. Un giocatore in controllo deve poter chiudere un duello senza subire danni.
4. Nessun esito casuale. Nessun danno critico, nessuna deviazione di proiettile, nessun roll.
5. Ogni attacco ha un'anticipazione visibile e una finestra di punizione.

## 2. Macchina dell'attacco

Ogni attacco attraversa tre fasi dichiarate:

| Fase | Significato | Comportamento |
| --- | --- | --- |
| `windup` | anticipazione | mobilità ridotta; l'avversario può leggere il colpo |
| `active` | hitbox attiva | il colpo può colpire; nessuna nuova decisione |
| `recovery` | recupero | mobilità ridotta; finestra di punizione |

- L'input durante le fasi viene bufferizzato per una finestra breve, non eseguito a sorpresa.
- Il movimento durante l'attacco è moltiplicato per la mobilità della classe.
- Annullare il recupero con lo sprint è consentito a costo di stamina: è una scelta, non un default.
- Le hitbox sono forme dichiarative (arco, cerchio, linea, proiettile) valutate dal server.

## 3. Classi e compensazioni

Nessuna classe è "più forte": ognuna paga ciò che ottiene.

| Classe | Ottiene | Paga |
| --- | --- | --- |
| Spada | equilibrio, portata media | nessun estremo |
| Doppie lame | pressione ravvicinata, colpi rapidi | portata corta, punizione dura |
| Arco | distanza, precisione | necessità di prevedere, mischia fragile |
| Lancia | controllo dello spazio, portata | colpi lenti e lineari |
| Martello | knockback e area | recupero lungo, mobilità bassa |
| Bastone | controllo e utilità | danno diretto contenuto |

L'arco, per contratto, ha carica rapida, proiettili veloci, precisione alta, area orizzontale
contenuta e nessun aiuto alla mira. Deve restare competitivo contro la mischia.

## 4. Stamina e sprint

- Sprint a raffica direzionale, non una modalità da tenere premuta (implementato).
- Costo iniziale, drain, ritardo di rigenerazione, cooldown, soglia minima: `src/core/config.ts`.
- La stamina si rigenera anche in movimento normale (implementato).
- Lo sprint consente di sottrarsi a un ingaggio, non garantisce la fuga: chi insegue può rispondere.

## 5. Knockback

- Impulso direzionale applicato all'impatto, con attrito e tetto di spostamento.
- **Rendimenti decrescenti** entro una finestra: colpi ripetuti spingono sempre meno.
- Dopo un knockback forte il bersaglio ottiene un breve periodo di controllo: niente stun-lock.
- Le onde d'urto creano spazio e favoriscono il riposizionamento, non il loop.

## 6. Abilità

Una sola per giocatore, non legata a un eroe. Sette famiglie. Ogni abilità dichiara: costo/cooldown,
anticipazione, funzione, counterplay, colore semantico e limite. Le abilità di informazione rivelano
solo ciò che una regola esplicita consente, con durata e area dichiarate.

## 7. Bot

- Percezione dalla posizione del bot, non dal server intero; memoria dell'ultima posizione nota.
- Latenza di reazione e di decisione parametrica; errori deliberati.
- Nessuna schivata perfetta, nessuna conoscenza onnisciente, nessun aimbot.
- Difficoltà = qualità delle decisioni, non bonus di statistiche.

## 8. Duello 1v1 (banco di prova)

60 secondi, vittoria per eliminazione, vittoria mantenendo il centro per 10 secondi consecutivi,
timeout al maggiore rapporto di vita. Serve a bilanciare il combattimento; non sostituisce il 4v4.

## 9. Autorità

In I3 l'esito del combattimento è deciso dal server: hitbox, danni, abilità, visibilità e condizioni
di vittoria. Il client predice solo il proprio movimento e mostra correzioni. In I2 il combattimento
gira in locale per validare il feeling, ma la logica vive già in `src/sim/` per poter essere spostata
sul server senza riscritture.

## 10. Criteri di accettazione I2

- Un duello speculare tra due bot di pari livello termina circa al 50%, mai con un vincitore
  deterministico.
- Nessun matchup supera il 60/40 a pari abilità.
- Nessuna concatenazione di knockback rimuove il controllo per più di una finestra dichiarata.
- Ogni attacco ha anticipazione e recupero misurabili.
- Un giocatore in controllo può completare un duello senza subire danni.
