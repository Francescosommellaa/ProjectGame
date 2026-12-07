# Combat system

**Stato: parziale.** In I1 esistono movimento, sprint, stamina, la macchina dell'attacco a tre fasi,
l'area di colpo ad arco, la telegrafia per tutte le fazioni e un drill di addestramento locale
(giocatore, un alleato, due sentinelle). Classi d'arma, proiettili, knockback, abilità, duello 1v1 e
bot completi restano da implementare in I2. I valori numerici sono da validare in playtest;
l'implementazione è elencata in §11.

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
| `windup` | anticipazione | mobilità 0,85; l'avversario può leggere il colpo |
| `active` | hitbox attiva | mobilità 0,78; il colpo può colpire; nessuna nuova decisione |
| `recovery` | recupero | mobilità 0,95; finestra di punizione |

- L'input durante le fasi viene bufferizzato per una finestra breve, non eseguito a sorpresa.
- Il facing viene impegnato al momento del colpo: durante `windup` e `active` non si può ruotare
  l'area. È ciò che rende la telegrafia onesta.
- Un fendente colpisce ogni bersaglio una sola volta.
- Il fendente impegna l'arco, non i piedi: la mobilità resta 0,85/0,78/0,95. Attaccare non
  radica il personaggio, quindi uno scambio ha una via d'uscita e il footwork resta il verbo
  principale. Il piccolo peso sulle fasi serve a leggere il corpo, non a togliere il controllo.
- Annullare il recupero con il passo è consentito a costo di stamina: è una scelta, non un default.
  In carica e nel colpo il passo è rifiutato, altrimenti la telegrafia si sposterebbe con il corpo.
- **La copertura para il colpo.** L'arco è fermato da qualunque ostacolo alto almeno
  `ATTACK.coverHeight` (1,2 m): muri e pilastri proteggono davvero, le casse basse no. La stessa
  linea di vista decide la percezione dei bot, quindi un muro è sia protezione sia informazione, e
  il peek-and-hit funziona: si esce, si colpisce, si rientra.
- Le hitbox sono forme dichiarative (arco, cerchio, linea, proiettile) valutate dal server.

## 3. Classi e compensazioni

Nessuna classe è "più forte": ognuna paga ciò che ottiene.

| Classe | Ottiene | Paga |
| --- | --- | --- |
| Pistola | equilibrio, mobilità alta | danno contenuto, portata media |
| SMG | cadenza elevata, movimento | portata corta, spread, ricarica frequente |
| Shotgun | danno devastante a bruciapelo, knockback | portata molto corta, cono largo, ricarica lenta |
| Fucile | equilibrio medio-lungo raggio | mobilità ridotta, carica più lenta |
| Tiratore | precisione e portata | cadenza bassa, mobilità bassa |
| Cecchino | danno massimo, portata estrema | cadenza bassima, mobilità bassa, vulnerabile in mischia |

Tutte le armi sono da fuoco (hitscan). Il danno scala con la distanza (falloff per-arma);
il cono d'aim (halfAngle) definisce la dispersione dei colpi. Le pistole/SMG hanno spread
orizzontale ampio; i cecchini hanno cono sottilissimo. Nessun aim assist.

## 4. Stamina, sprint e passo

- Sprint a raffica direzionale, non una modalità da tenere premuta (implementato).
- Costo iniziale, drain, ritardo di rigenerazione, cooldown, soglia minima: `src/core/config.ts`.
- La stamina si rigenera anche in movimento normale (implementato).
- Lo sprint consente di sottrarsi a un ingaggio, non garantisce la fuga: chi insegue può rispondere.
- Il passo (0,17 s, 12,4 m/s, sterzata 9 rad/s) è il verbo di movimento che rende la schivata una
  decisione e non un privilegio di classe: costo 18, cooldown 0,52 s, buffer 0,18 s. È disponibile
  in idle e in recupero, rifiutato in carica e nel colpo. Non infligge danno e non dà invulnerabilità.
- Il passo annulla uno sprint in corso senza aggiungere il cooldown di riposo: tocco e tenuta sullo
  stesso controllo producono una spinta e poi una raffica, senza stacco.
- La prontezza del passo nell'HUD usa lo stesso gate dell'input (`canStepNow`): non è mai pronta in
  carica, nel colpo o a terra, e una pressione rifiutata non viene bufferizzata di nascosto.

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

- Percezione dalla posizione del bot, non dal server intero: raggio `DRILL.sight` (9 m) e linea di
  vista (`hasLineOfSight`). Un muro nasconde il corpo: il bot non lo insegue e non ci spara
  attraverso.
- Memoria dell'ultima posizione nota (`DRILL.memory`, 1,3 s): il bot cammina dove ti ha visto,
  poi torna al suo posto. Non è onnisciente.
- Latenza di reazione e di decisione parametrica: `DRILL.reaction` (0,45 s) prima del primo
  fendente, cadenza di mira `DRILL.track` (0,18 s) invece di un servo per frame, `think` 1,05–1,55 s
  fra due colpi. Il colpo parte con la mira di un istante prima: un sidestep è una schivata vera.
- I bot camminano a `DRILL.botThrottle` (0,82, cioè ~4,2 m/s contro i 5,1 del giocatore):
  disingaggiare è sempre possibile, restare a contatto è una scelta.
- Il passo è lo stesso verbo del giocatore: le sentinelle lo spendono in ingaggio (fuori portata,
  entro 3,6 m) e in ritirata, con gli stessi costi, cooldown e rifiuto in carica/colpo, e solo su un
  bersaglio che vedono.
- Difficoltà = qualità delle decisioni, non bonus di statistiche.

## 8. Duello 1v1 (banco di prova)

60 secondi, vittoria per eliminazione, vittoria mantenendo il centro per 10 secondi consecutivi,
timeout al maggiore rapporto di vita. Serve a bilanciare il combattimento; non sostituisce il 4v4.

## 9. Autorità

In I3 l'esito del combattimento è deciso dal server: hitbox, danni, abilità, visibilità e condizioni
di vittoria. Il client predice solo il proprio movimento e mostra correzioni. In I2 il combattimento
gira in locale per validare il feeling, ma la logica vive già in `src/sim/` per poter essere spostata
sul server senza riscritture.

## 11. Implementato in I1 (anticipo di I2)

Il primo taglio serve a rendere leggibile il combattimento prima di aggiungere armi e abilità.

- **Macchina** — `src/sim/combat.ts`: `windup` 0,28 s, `active` 0,10 s, `recovery` 0,36 s,
  cooldown 0,12 s, buffer d'input 0,20 s. Fasi e tempi vivono in `ATTACK` (`src/core/config.ts`).
- **Area** — arco di 120° (metà angolo π/3) con portata 2,35 m, danno 18, un colpo per bersaglio per
  fendente, nessun fuoco amico. La portata si misura centro-centro: il bordo dell'arco è la linea
  che il giocatore vede.
- **Mobilità** — 0,45 in carica, 0,20 nel colpo, 0,55 nel recupero. Lo sprint non parte durante un
  fendente; il passo è rifiutato in carica e nel colpo, consentito in recupero.
- **Passo e flusso** — passo direzionale sterzabile (0,17 s, 12,4 m/s, costo 18, cooldown 0,52 s,
  buffer 0,18 s) e flusso tangenziale sulle superfici: muri e spigoli vengono carvati, non bloccano
  il corpo. La direzione resta sempre quella del giocatore; il flusso rimuove solo la componente
  bloccata. Contratti in `tests/movement.test.ts`.
- **Telegrafia** — `src/render/telegraph.ts` costruisce l'arco dagli stessi numeri della simulazione.
  Carica: area scura completa + riempimento luminoso che cresce fino alla portata. Colpo: area piena
  più bordo bianco. Recupero: resta solo l'area scura, che è la finestra di punizione. Colori per
  fazione in `ART_DIRECTION.md` §11. Per il giocatore lo stesso arco resta visibile a riposo, in oro
  pieno, e mostra la mira manuale: dove si colpirà se si preme adesso.
- **Lettura dell'interfaccia** — chip di stato attacco del giocatore, piastre sopra alleati e nemici
  con fase nominata, minimappa con aree d'attacco e colori di fazione, vignetta di danno, due stick
  con etichetta Muovi/Mira.
- **Ripetizione in tenuta** — tenere premuto l'attacco (o lo stick di mira fuori dalla deadzone, o
  il pulsante) riaccoda il fendente appena `canSwing` è vero. Lo stick al centro non attacca: il primo
  colpo usa la direzione scelta, mai il facing precedente. Durante una fase impegnata il facing non
  viene più riscritto. Non è autoplay né acquisizione del bersaglio.
- **Drill** — `src/sim/drill.ts`: un giocatore, un alleato, due sentinelle nemiche, respawn 3 s,
  bot deterministici che decidono solo da ciò che vedono; le sentinelle usano il passo in ingaggio e
  in ritirata con lo stesso gate del giocatore. Non è multiplayer simulato e non viene presentato
  come tale.
- **Verifica** — `tests/combat.test.ts`: ordine e durata delle fasi, commit del facing, un colpo per
  bersaglio, bordo dell'arco, nessun fuoco amico, morte e respawn, ripristino di vita e stamina al
  respawn, mobilità ridotta, determinismo del drill, buffer che non ripete il colpo,
  immobilizzazione durante il respawn, ripetizione in tenuta senza ri-mirare durante il commit,
  mobilità mai azzerata in attacco, colpo fermato dalla copertura alta e non dalle casse basse.
  `tests/movement.test.ts` copre il gate di fase dei bot, il battito di reazione e l'invisibilità
  dietro copertura (niente inseguimento, passo o fendente). `tests/controls.test.ts` copre mapping
  dei lati, inversione, clamp e normalizzazione del layout.

**Non ancora implementato:** knockback e rendimenti decrescenti, resa della morte oltre al
rovesciamento, classi d'arma, proiettili, abilità, condizioni di vittoria del duello 1v1, autorità
server (I3). La barra di vita rigenera solo al respawn: nessuna rigenerazione passiva inventata.

## 10. Criteri di accettazione I2

- Un duello speculare tra due bot di pari livello termina circa al 50%, mai con un vincitore
  deterministico.
- Nessun matchup supera il 60/40 a pari abilità.
- Nessuna concatenazione di knockback rimuove il controllo per più di una finestra dichiarata.
- Ogni attacco ha anticipazione e recupero misurabili.
- Un giocatore in controllo può completare un duello senza subire danni.
