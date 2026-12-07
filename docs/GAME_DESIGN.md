# Game design

Fonte: `BRIEF.md`. Questo documento traduce il brief in regole operative. Se una regola qui non è
nel brief, è una proposta ed è marcata come tale.

## 1. Identità

Action RPG multiplayer competitivo, free-to-play, 3D, visuale dall'alto inclinata, fantasy originale.
Principio: **facile da imparare, estremamente difficile da padroneggiare**. La capacità del giocatore
conta più della fortuna, del tempo speso o del denaro.

Pilastri:

1. **Leggibilità.** Ogni attacco ha un'anticipazione; ogni stato è comprensibile a colpo d'occhio.
2. **Controllo.** Il giocatore decide direzione, distanza, timing. Nessun automatismo tattico.
3. **Informazione.** Ciò che non puoi vedere non lo sai, e non lo sa nemmeno il tuo client.
4. **Onestà.** Nessun vantaggio acquistabile, nessun esito casuale in combattimento.
5. **Identità.** Il personaggio è del giocatore; le skin non alterano la competizione.

## 2. Loop

PvE (esplorazione, creature, boss, materiali) → progressi cosmetici e sblocchi → PvP (Classic, poi
Competitive) → stagioni. Il PvE non è un tutorial: produce materiali, crafting e varianti estetiche.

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
risolto. Dettaglio in [`COMPETITIVE_RULEBOOK.md`](COMPETITIVE_RULEBOOK.md).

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

Stato implementato (I1/I1b): ingresso con l'eroe sul dais, camera d'ingresso con orbita lenta e
scelta della presentazione PvP (default) / PvE. Le azioni reali sono tre: Entra in Emberhold,
Personaggio, cambio profilo. La prova 4v4 contro i bot parte da qui. Le altre sezioni dell'elenco
non sono ancora costruite e non vengono mostrate.

## 12. HUD

Vita, stamina, abilità e cooldown, timer, round, stato dei compagni, stato dell'obiettivo, minimap,
indicatori contestuali. Centro dello schermo libero.

Stato implementato (I1/I1b): pannello del giocatore in alto a sinistra con vita e stamina numeriche,
chip della fase d'attacco (Pronto / Carica / Colpo / Recupero), callout corrente e occultamento sotto
il pannello, minimappa in alto a destra con ostacoli, siti, cespugli, spawn e soli attori visibili,
piastre sopra alleati e nemici con vita e fase, vignetta sui danni e avviso di rientro. Il centro
resta libero. Timer, round, obiettivo e abilità non esistono ancora e non sono mostrati.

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
