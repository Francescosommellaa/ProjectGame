# Game design

Fonte: `BRIEF.md`. Questo documento traduce il brief in regole operative. Se una regola qui non è
nel brief, è una proposta ed è marcata come tale.

## 1. Identità

Shooter tattico multiplayer competitivo, free-to-play, 3D, visuale dall'alto inclinata,
ambientazione fantasy originale. Il combattimento è a armi da fuoco con mira manuale; il fantasy
resta scenario, non modello di combattimento.
Principio: **facile da imparare, estremamente difficile da padroneggiare**. La capacità del giocatore
conta più della fortuna, del tempo speso o del denaro.

Pilastri:

1. **Leggibilità.** Ogni attacco ha un'anticipazione; ogni stato è comprensibile a colpo d'occhio.
2. **Controllo.** Il giocatore decide direzione, distanza, timing. Nessun automatismo tattico.
3. **Informazione.** Ciò che non puoi vedere non lo sai, e non lo sa nemmeno il tuo client.
4. **Onestà.** Nessun vantaggio acquistabile, nessun esito casuale in combattimento.
5. **Identità.** Il personaggio è del giocatore; le skin non alterano la competizione.

## 2. Loop

Loop attuale, implementato: hub → partita Cerca e Distruggi 4v4 contro bot → round, economia e
obiettivo → ritorno all'hub. È il nucleo competitivo, e non viene presentato come multiplayer.

Loop pianificato: PvE (esplorazione, creature, boss, materiali) → progressi cosmetici e sblocchi →
PvP (Classic, poi Competitive) → stagioni. Il PvE non è un tutorial: produce materiali, crafting e
varianti estetiche. Non esiste ancora e non viene mostrato.

## 3. Modalità e sblocchi

| Modalità | Sblocco | Ruolo |
| --- | --- | --- |
| Single Player (PvE) | da subito | mondo, creature, boss, materiali |
| Classic (4v4) | livello 5 | apprendimento, senza impatto sul rank |
| Competitive (4v4) | livello 25 | esperienza principale, MMR e stagioni |
| Duello 1v1 | sperimentale | banco di prova del combattimento |

Prima del 25 il giocatore deve poter usare tutte le opzioni **funzionali** necessarie a competere:
armi e abilità non sono bloccate dietro il rank.

## 4. Cerca e Distruggi 4v4

Due squadre da quattro, attaccanti contro difensori, round a una vita, cambio lati, vittoria per
round conquistati. Gli attaccanti conquistano A o B e attivano un **artefatto arcano**; i difensori
impediscono, eliminano o disattivano. Dopo l'attivazione il round continua finché l'obiettivo non è
risolto.

Stato: **implementato** in `src/sim/pvp.ts` (macchina a stati, bomba, economia, lati, overtime) e
giocabile contro bot. Formato mobile: prima a 5 round, cambio lato dopo 4, overtime sul 4-4 con
cambio lato a ogni round, 4.500 crediti per round overtime e vittoria a +2. La regola corretta è
che dopo la piantagione l'eliminazione degli
attaccanti non assegna il round ai difensori. Dettaglio in
[`COMPETITIVE_RULEBOOK.md`](COMPETITIVE_RULEBOOK.md).

## 5. Armi = stili

Una sola arma equipaggiata. Roster attuale: 12 armi da fuoco (hitscan) in 6 classi — pistola
(Guardiana, Vipera, Mangusta), SMG (Fiamma, Tempesta), shotgun (Pompa), fucile (Venti, Lunare,
Boia), tiratore (Gheppio), cecchino (Falco, Ciclone). Ogni arma è un modo di giocare: danno,
portata, cono d'aim, cadenza, mobilità, ricarica e falloff si compensano. Il danno scala con la
distanza. Nessuna variante cosmetica è più forte di un'altra della stessa classe. Il bilanciamento
si valida con duelli simulati (vedi `BALANCING.md`).

## 6. Abilità

Una sola abilità equipaggiata, non legata a un eroe. Famiglie: mobilità, controllo dello spazio,
difesa, supporto, informazione, attacco, interruzione. Ogni abilità ha costo/cooldown, anticipazione
leggibile, funzione precisa, counterplay e un effetto visivo riconoscibile. Nessuna abilità garantisce
un'eliminazione senza reazione.

Stato: le sei abilità previste sono **pianificate, non simulate**. Il negozio le mostra come «In
arrivo» e non le vende: nessun effetto viene dichiarato finché non esiste (regola «no fake systems»).
Quando una abilità avrà un effetto reale, `implemented` passa a `true` e il test di vendita cambia con
essa.

## 7. Personaggio

Creazione con sesso, corporatura, volto, capelli, carnagione, colori, blend shape. Tre skin iniziali
gratuite, una scelta. L'abbigliamento è estetico: nessuna statistica. Le personalizzazioni
preservano hitbox e leggibilità (oggi la corporatura è **solo estetica**, vedi decisione aperta D3).

## 8. Progressione

XP dal gioco sblocca skin, abilità, classi, varianti, mondi, banner e modalità. Il livello **non**
aumenta la potenza in PvP. In partita competitiva tutti hanno le stesse regole di bilanciamento.
Nessun vantaggio strutturale per i veterani.

## 9. Economia

Free-to-play. Solo estetica: skin personaggio e armi, emote, banner, effetti, personalizzazioni,
Battle Pass estetico, valuta premium spendibile solo in cosmetici. Vietati bonus di danno o vita,
armi superiori, abilità premium, armature con statistiche, loot box a pagamento. Chi non spende può
raggiungere il massimo livello competitivo.

## 10. PvE

Mondi con biomi distinti, creature comuni ed élite, miniboss, boss con fasi, anticipazioni,
vulnerabilità e ricompense. Difficoltà da meccaniche, non da vita o danno gonfiati. Risorse,
forzieri, crafting, ricette, materiali comuni e rari, ricompense specifiche dei boss.

## 11. Hub

Sezioni: Play, Single Player, Multiplayer, Character, Weapons, Abilities, Inventory, Crafting,
Battle Pass, Shop, Profile, Competitive, Settings. Personaggio 3D centrale, gerarchia chiara,
transizioni brevi, feedback audio. Deve sembrare un videogioco, non un sito.

Stato implementato: ingresso con l'eroe sul dais, camera d'ingresso con orbita lenta, avvio della
partita 4v4, Banco personaggio, Armeria, Controlli, installazione PWA. Le sezioni dell'elenco non
ancora costruite non vengono mostrate.

A fine partita la schermata conclusiva mostra esito, punteggio e statistiche individuali (K/D/A) e
di squadra, con «Nuova partita» e «Torna all'hub». Non è una schermata di progressione: non assegna
esperienza o valuta, perché quei sistemi non esistono.

## 12. HUD

Vita, stamina, abilità e cooldown, timer, round, stato dei compagni, stato dell'obiettivo, minimap,
indicatori contestuali. Centro dello schermo libero.

Stato implementato: pannello del giocatore con vita, stamina e chip della fase d'attacco (Pronto /
Carica / Colpo / Recupero), callout e occultamento, minimappa con soli attori visibili, piastre dei
combattenti, vignetta di danno. Pannello obiettivo in alto al centro con round, punteggio per ruolo,
fase della partita (Acquisti, Combattimento, Bomba piantata, Fine round, Cambio lato, Fine partita),
stato della bomba, portatore e progresso di piantagione/disinnesco. Timer di round, fusibile e
finestra acquisti sono lo stesso valore che la simulazione usa. Le abilità non compaiono perché non
sono simulate. Il centro resta libero.

## 13. Audio

Tattico: passi direzionali, attacchi, impatti, abilità, movimento, attivazione e disattivazione,
ambiente, feedback UI, musica legale. Volume indipendente per categoria; alternative visive per i
segnali essenziali senza vantaggi ingiusti.

## 14. AI

Bot credibili: percezione limitata, memoria, latenza, errori, ritirata, riorganizzazione, difesa,
rotazione, collaborazione. Difficoltà basata sulla qualità delle decisioni. Mai presentati come
giocatori in una partita multiplayer.

## 15. Non-obiettivi immediati

Battle Pass, shop reale, matchmaking, ranked e PvE completo non esistono ancora e non vengono
mostrati come se esistessero. L'ordine di costruzione è in `ROADMAP.md`.
