# PROJECTGAME — BRIEF DEL FOUNDER

> **Questo documento è l'unica fonte di verità del progetto.**
> Testo integrale del messaggio del founder (6 dicembre 2026), salvato senza modifiche.
> Ogni decisione di prodotto, design o arte deve poter essere ricondotta a una riga di questo brief.
> Le decisioni operative prese per implementarlo sono registrate in [`DECISIONS.md`](DECISIONS.md);
> la mappa requisito → fase → codice → test è in [`SPEC_TRACEABILITY.md`](SPEC_TRACEABILITY.md).
> In caso di conflitto, vince questo documento.

> **Nota di aggiornamento — 8 dicembre 2026 (non modifica il testo del founder).**
> L'identità del progetto è stata aggiornata dal founder: da action RPG fantasy a **shooter tattico
> 3D mobile-first**, con Cerca e Distruggi 4v4, mira manuale ed economia competitiva. Il testo
> integrale del 6 dicembre resta sotto, invariato: è l'origine della visione e dei requisiti non
> ancora costruiti (personaggio, PvE, progressione, economia cosmetica). Dove parla di fendenti,
> spade o combattimento fantasy, la specifica operativa corrente è in `COMBAT_SYSTEM.md` e in
> `COMPETITIVE_RULEBOOK.md`. Le decisioni operative sono in `DECISIONS.md` (D12–D15).

---

Cancella tutto quello che è stato fatto fino ad ora e iniziamo da capo questo prompt è l’unica fonte di verità; salvalo dividiteli a step e dai ad ogni cosa la massima cura

PROJECTGAME — FULL GAME DEVELOPMENT

Agisci come uno studio di sviluppo videogiochi composto da Game Director, Game Designer, Technical Director, 3D Artist, UI/UX Designer, Gameplay Programmer e Multiplayer Engineer.

Il tuo obiettivo è progettare e sviluppare da zero un videogioco originale chiamato ProjectGame.

Non voglio una semplice demo, un prototipo usa e getta o un’interfaccia che simuli le funzionalità di un videogioco. Voglio costruire le fondamenta di un prodotto reale, scalabile e potenzialmente distribuibile commercialmente.

1. Visione del prodotto

ProjectGame è un Action RPG multiplayer competitivo free-to-play, con visuale dall’alto inclinata, grafica completamente 3D e ambientazione fantasy.

Prendi come riferimento:

* Brawl Stars: accessibilità, fluidità dei movimenti, controlli mobile e leggibilità del combattimento.
* XP Hero: esplorazione, progressione, raccolta delle risorse, crafting e combattimento contro creature.
* Valorant e Counter-Strike 2: struttura competitiva, map design, gestione delle informazioni, controllo del territorio e profondità tattica.
* Fortnite: separazione tra esperienza PvE e multiplayer, personalizzazione estetica e modello economico.

Non copiare asset, personaggi, interfacce o proprietà intellettuali di questi giochi. Utilizzali esclusivamente come riferimenti funzionali.

ProjectGame deve avere una propria identità.

Il principio fondamentale è:

Facile da imparare, estremamente difficile da padroneggiare.

La capacità del giocatore deve contare molto più della fortuna, del tempo trascorso nel gioco o del denaro speso.

2. Piattaforme

Il gioco nasce come browser game, principalmente mobile-first.

Deve supportare:

* Smartphone Android.
* iPhone.
* Tablet.
* Browser desktop.
* Touchscreen.
* Mouse e tastiera.

Il gameplay si svolge in orizzontale, a tutto schermo.

Prevedi un’architettura che permetta una futura distribuzione come applicazione nativa.

Durante il gameplay blocca scrolling, selezione del testo, zoom accidentali e comportamenti indesiderati del browser.

Le differenti dimensioni degli schermi non devono offrire vantaggi competitivi.

Un giocatore su iPad deve vedere gli elementi più grandi, non una porzione maggiore della mappa rispetto a chi gioca su smartphone.

3. Direzione artistica

Stile grafico:

Premium Stylized Low Poly Action Fantasy.

Il gioco deve essere completamente tridimensionale, non composto da sprite 2D o semplici forme geometriche primitive.

Caratteristiche:

* Silhouette forti e riconoscibili.
* Anatomia stilizzata ma credibile.
* Geometrie scolpite.
* Volti geometrici espressivi.
* Capelli tridimensionali scolpiti.
* Materiali distinguibili.
* Illuminazione cinematografica controllata.
* Palette cromatiche coerenti.
* Animazioni dinamiche e naturali.
* Effetti visivi leggibili.
* Ambientazioni con profondità e personalità.
* Qualità visiva da pre-produzione di un videogioco commerciale.

Evita categoricamente:

* Personaggi composti da sfere e cilindri visibili.
* Stile Roblox.
* Aspetto da placeholder.
* Low poly eccessivamente semplificato.
* Effetti luminosi utilizzati per nascondere geometrie scadenti.
* Interfacce da browser game amatoriale.
* Eccesso di particelle durante il combattimento.

Non sacrificare la qualità artistica per implementare velocemente nuove funzionalità.

4. Material System

Realizza un sistema centralizzato di materiali, condiviso da tutti gli asset.

Famiglie principali:

* Skin: calda, naturale, prevalentemente opaca.
* Cloth: tessuti con pieghe e superfici geometriche.
* Leather: distinguibile dal tessuto, con riflettività moderata.
* Hair: ciocche scolpite e riflessi direzionali morbidi.
* Metal: riflessi selettivi e bordi luminosi.
* Wood: opaco e naturale.
* Stone: superfici geometriche coerenti con l’ambiente.
* Emissive: limitato a occhi, energia e dettagli speciali.
* Weapon Glow: controllato e mai invasivo.

Ogni nuovo asset deve rispettare automaticamente la direzione artistica condivisa.

5. Personaggio principale

Il giocatore crea il proprio personaggio prima di iniziare.

Non esistono eroi predefiniti con statistiche o poteri esclusivi.

Il personaggio rappresenta il giocatore durante tutta la sua esperienza.

Crea due modelli base indipendenti:

* Maschile.
* Femminile.

Non ottenere il modello femminile semplicemente deformando quello maschile.

Entrambi devono avere anatomia, proporzioni e geometrie indipendenti.

Personalizzazione

Permetti di modificare:

* Sesso.
* Corporatura snella, atletica o muscolosa.
* Forma del volto.
* Mandibola.
* Zigomi.
* Occhi.
* Colore degli occhi.
* Carnagione.
* Capelli.
* Colore dei capelli.
* Sopracciglia.
* Barba.

Crea almeno tre volti realmente differenti per ciascun sesso.

Acconciature iniziali maschili:

* Short textured.
* Middle part medium.
* Buzz fade stylized.

Acconciature iniziali femminili:

* Bob corto.
* Ponytail.
* Braid/updo.

Le differenze devono riguardare realmente le geometrie, non soltanto texture e colori.

Costruisci prima il character base senza abbigliamento o armi, utilizzando una base anatomica neutra e non esplicita, successivamente applica vestiti e accessori modulari.

Prevedi:

* Rotazione del personaggio.
* Anteprima 3D.
* Randomizzazione.
* Preset.
* Reset.
* Salvataggio persistente.

All’inizio vengono offerte tre skin base tra cui il giocatore può sceglierne una gratuitamente.

Tutte le personalizzazioni devono preservare hitbox e leggibilità competitiva.

6. Equipaggiamento

Ogni giocatore può equipaggiare esclusivamente:

* Una classe di arma.
* Un’abilità speciale.

Non esistono:

* Armature con statistiche.
* Elmi con bonus.
* Anelli.
* Amuleti.
* Accessori che aumentano il danno.
* Equipaggiamenti pay-to-win.

L’abbigliamento è puramente estetico.

Le classi di armi possono avere caratteristiche funzionali differenti, ma nessuna variante cosmetica può essere più potente di un’altra appartenente alla stessa classe.

Possibili classi iniziali:

* Spada.
* Doppie lame.
* Arco.
* Lancia.
* Martello.
* Bastone magico.

Queste classi costituiscono una proposta iniziale, da validare attraverso il bilanciamento.

Ogni classe possiede vantaggi e svantaggi in relazione a:

* Peso.
* Velocità di movimento.
* Velocità di attacco.
* Portata.
* Tempo di caricamento.
* Recupero dopo l’attacco.
* Mobilità.
* Controllo dello spazio.

Un’arma pesante non deve essere semplicemente più forte: deve richiedere un diverso stile di gioco.

Le armi rare sono esclusivamente varianti estetiche delle rispettive classi.

7. Combat System

Il combattimento deve essere realtime, dinamico, preciso e skill-based.

La semplicità dei controlli non deve compromettere la profondità competitiva.

Il giocatore deve poter:

* Attaccare.
* Riposizionarsi.
* Prevedere gli attacchi avversari.
* Gestire le distanze.
* Controllare lo spazio.
* Interrompere un ingaggio.
* Scappare.
* Punire gli errori.
* Coordinarsi con i compagni.
* Utilizzare strategicamente la propria abilità.

Non implementare autoplay.

Gli eventuali automatismi di attacco o acquisizione del bersaglio devono esclusivamente facilitare l’input mobile, senza prendere decisioni tattiche al posto del giocatore.

Contro creature comuni il combattimento può essere relativamente accessibile.

Contro miniboss, boss e giocatori, almeno il 75% della difficoltà deve derivare da decisioni tattiche, precisione, timing e conoscenza delle meccaniche.

Un giocatore eccezionalmente abile deve poter sconfiggere un avversario senza subire danni.

Deve essere estremamente difficile, ma tecnicamente possibile.

Movimento

Utilizza come riferimento la fluidità di Brawl Stars.

* Accelerazione controllata.
* Cambi di direzione reattivi.
* Movimento naturale.
* Input immediato.
* Nessuna sensazione di rigidità.
* Nessuna animazione che impedisca ingiustificatamente il controllo.

Stamina e sprint

Implementa un sistema di sprint direzionale intermittente.

* Lo sprint consuma stamina.
* La stamina si rigenera anche durante il movimento normale.
* Lo sprint deve essere intenzionale.
* Evita attivazioni accidentali.
* Permetti interruzioni e riprese naturali.

Il sistema deve consentire al giocatore di sottrarsi a un combattimento senza garantire una fuga automatica.

Knockback

Introduci un sistema controllato di knockback e onde d’urto.

Lo scopo è:

* Contrastare lo spam degli attacchi.
* Creare spazio.
* Favorire il riposizionamento.
* Consentire il contrattacco.
* Evitare combattimenti statici.

Evita concatenazioni infinite di stordimenti o knockback.

Arco

L’arco deve essere competitivo contro le armi da mischia.

Privilegia:

* Caricamento relativamente rapido.
* Proiettili veloci.
* Elevata precisione.
* Area orizzontale dell’attacco contenuta.
* Necessità di prevedere il movimento nemico.

8. Controlli mobile

Mantieni una filosofia di controllo semplice, prevalentemente basata su un joystick principale.

Non introdurre automaticamente un secondo joystick permanente.

Il joystick deve essere:

* Ampio.
* Fisso durante l’interazione.
* Ergonomico.
* Preciso.
* Utilizzabile con differenti dimensioni del pollice.

Valuta attacchi contestuali, gesti direzionali e doppio tap per l’attivazione dell’abilità speciale.

Non obbligare il giocatore a eseguire contemporaneamente troppi gesti complessi.

La mira deve essere affidabile e non eccessivamente automatizzata.

Prima di consolidare il sistema, verifica che sia realmente adatto a combattimenti competitivi 4vs4.

Se una meccanica di controllo limita sistematicamente la capacità del giocatore, proponi alternative motivate prima di modificare radicalmente la filosofia di input.

9. Camera

Visuale tridimensionale dall’alto inclinata, con il personaggio chiaramente leggibile.

La camera deve seguire il giocatore durante l’esplorazione e gli spostamenti.

Il mondo deve estendersi oltre i limiti dello schermo.

Non mostrare tutta la mappa contemporaneamente.

Durante il PvE sono consentite variazioni controllate della camera per miniboss e boss.

Nel multiplayer competitivo la camera deve rispettare regole stabili e identiche per tutti.

Non utilizzare zoom dinamici che rivelino informazioni aggiuntive durante una partita competitiva.

10. Struttura generale del gioco

Il gioco è diviso in due grandi modalità:

Single Player — PvE

Disponibile fin dall’inizio.

Multiplayer — PvP

* Classic: sbloccato al livello 5.
* Competitive: sbloccato al livello 25.

Le due modalità condividono personaggio, inventario cosmetico, progressione e identità del giocatore.

11. Single Player

Il Single Player rappresenta il mondo esplorabile di ProjectGame.

Prendi come riferimento concettuale Salva il Mondo di Fortnite e il sistema di progressione di XP Hero.

Il giocatore deve esplorare mondi, affrontare creature, raccogliere materiali e sconfiggere boss.

Prevedi:

* Mondi differenti.
* Biomi.
* Creature comuni.
* Creature élite.
* Miniboss.
* Boss.
* Forzieri.
* Risorse.
* Crafting.
* Missioni.
* Segreti.
* Aree esplorabili.
* Progressione graduale della difficoltà.

I mondi devono avere una propria identità visiva e meccaniche distintive.

Il PvE non deve essere soltanto una modalità secondaria: rappresenta una parte fondamentale dell’esperienza e della progressione.

Boss design

Ogni boss deve possedere:

* Identità riconoscibile.
* Pattern di attacco specifici.
* Fasi di combattimento.
* Attacchi anticipati visivamente.
* Finestre di vulnerabilità.
* Meccaniche tattiche.
* Ricompense distintive.

Evita boss difficili esclusivamente perché possiedono quantità enormi di vita o danni eccessivi.

La difficoltà deve derivare dalla qualità delle loro meccaniche.

12. Multiplayer — Cerca e Distruggi 4vs4

Questa è la modalità PvP principale di ProjectGame.

Deve rappresentare il centro dell’esperienza competitiva.

Realizza una reinterpretazione originale del Cerca e Distruggi di Valorant e Counter-Strike, adattata a un action game fantasy tridimensionale.

Struttura

* Due squadre.
* Quattro giocatori per squadra.
* Attaccanti contro difensori.
* Partite suddivise in round.
* Una sola vita per round.
* Nessun respawn durante il round.
* Cambio dei lati durante la partita.
* Vittoria determinata dal numero di round conquistati.

Obiettivo

Gli attaccanti devono conquistare uno dei due siti e attivare un obiettivo fantasy equivalente alla Spike o alla bomba.

Come soluzione provvisoria, utilizza un artefatto arcano originale.

I difensori devono:

* Impedire l’attivazione.
* Eliminare gli attaccanti prima dell’attivazione.
* Disattivare l’artefatto prima del completamento.

Dopo l’attivazione, il round continua finché l’obiettivo non viene risolto, salvo vittoria già determinata dalle relative condizioni.

La durata dei round, il numero di round necessari per vincere e i tempi di attivazione devono essere configurabili e successivamente bilanciati attraverso playtest.

13. Competitive Map Design

Le mappe PvP devono essere vere mappe competitive, non semplici arene contenute in una schermata.

Ogni mappa principale deve possedere:

* Attacker Spawn.
* Defender Spawn.
* A Site.
* B Site.
* Mid.
* Collegamenti tra le diverse aree.
* Percorsi alternativi.
* Choke point.
* Coperture.
* Angoli.
* Corridoi.
* Zone di controllo.
* Possibilità di rotazione.

Struttura concettuale:

                    DEFENDER SPAWN
                   /      |       \
               A SITE    MID     B SITE
                 |        |         |
               A MAIN   MID MAIN   B MAIN
                   \      |       /
                    ATTACKER SPAWN

Questo schema rappresenta soltanto la logica generale. Le mappe reali devono avere geometrie originali, percorsi secondari, rotazioni e collegamenti tattici.

Principi di progettazione

Ogni mappa deve consentire:

* Attacchi coordinati.
* Difesa dei siti.
* Controllo del mid.
* Rotazioni.
* Aggiramenti.
* Finti attacchi.
* Imboscate.
* Ritirate.
* Recupero del controllo di un sito.
* Situazioni clutch.
* Combattimenti individuali e di squadra.

Il controllo di Mid deve poter offrire opportunità tattiche senza determinare automaticamente la vittoria.

Prevedi differenti caratteristiche spaziali per A Site e B Site.

Considera la presenza contemporanea di armi da mischia, armi a distanza e abilità.

Evita corridoi che favoriscono eccessivamente una sola classe di arma.

Le mappe devono essere memorabili, leggibili e bilanciate.

14. Visibilità e gestione delle informazioni

Questo requisito è fondamentale.

All’inizio di ogni round i giocatori non devono vedere gli avversari.

Le squadre iniziano in aree separate della mappa, come avviene in Valorant e Counter-Strike.

La visuale dall’alto non deve permettere di conoscere la posizione degli avversari dietro muri, ostacoli o fuori dal proprio campo visivo.

Implementa un sistema combinato di:

* Line of sight.
* Occlusione della visuale.
* Fog of war.
* Visibilità limitata.
* Informazioni condivise attraverso meccaniche di squadra controllate.
* Segnali audio spaziali.

Un nemico diventa visibile soltanto quando le condizioni di visibilità consentono realmente di individuarlo.

Il terreno e l’architettura possono essere rappresentati senza rivelare la presenza degli avversari.

Non mostrare attraverso i muri:

* Modelli nemici.
* Barre della vita.
* Nomi.
* Ombre.
* Indicatori.
* Particelle che rivelano la posizione senza una valida meccanica di gioco.

La minimappa non deve rivelare automaticamente la posizione dei nemici.

Il server deve controllare le informazioni sensibili relative agli avversari non visibili, evitando di inviarle inutilmente al client.

Non deve essere possibile ottenere un vantaggio semplicemente modificando la camera o ispezionando i dati del client.

15. Profondità tattica

Il multiplayer deve premiare:

* Comunicazione.
* Coordinamento.
* Posizionamento.
* Timing.
* Lettura dell’avversario.
* Gestione delle risorse.
* Controllo del territorio.
* Utilizzo delle abilità.
* Conoscenza della mappa.
* Capacità meccaniche.

Un giocatore deve poter compensare uno svantaggio numerico attraverso abilità e decisioni intelligenti.

Le situazioni 1vs2, 1vs3 e 1vs4 devono essere difficili, ma vincibili.

Non utilizzare meccaniche casuali per decidere l’esito di un combattimento.

In un mirror match tra due giocatori con la stessa arma e la stessa abilità, deve vincere il giocatore più abile, non quello favorito da meccaniche nascoste.

16. Abilità

Ogni giocatore equipaggia una singola abilità speciale.

Le abilità non devono essere legate a personaggi predefiniti.

Possibili famiglie:

* Mobilità.
* Controllo dello spazio.
* Difesa.
* Supporto.
* Informazione.
* Attacco.
* Interruzione.

Le abilità devono creare opportunità tattiche, non sostituire le capacità del giocatore.

Ogni abilità deve avere:

* Un costo o cooldown.
* Un’anticipazione leggibile.
* Una funzione precisa.
* Possibilità di counterplay.
* Effetti visivi riconoscibili.

Evita abilità che garantiscano eliminazioni senza possibilità di reazione.

Le abilità di informazione devono rispettare regole esplicite e bilanciate, senza compromettere sistematicamente l’importanza della fog of war.

17. Multiplayer Classic

Sblocco al livello 5.

Utilizza principalmente Cerca e Distruggi 4vs4 senza conseguenze sul ranking competitivo.

Obiettivi:

* Apprendere le mappe.
* Sperimentare armi.
* Provare abilità.
* Imparare il gioco di squadra.
* Divertirsi senza pressione sul ranking.

18. Multiplayer Competitive

Sblocco al livello 25.

Modalità principale: Cerca e Distruggi 4vs4.

Prevedi:

* Matchmaking.
* MMR.
* Sistema ranked.
* Partite di piazzamento.
* Stagioni competitive.
* Classifiche.
* Storico delle partite.
* Statistiche personali.
* Riconnessione.
* Gestione degli abbandoni.
* Sistema di segnalazione.
* Protezioni anti-cheat.
* Penalità proporzionate.

Le regole competitive devono essere trasparenti.

Il matchmaking deve considerare il livello effettivo di abilità dei giocatori, non semplicemente il livello dell’account.

19. Modalità secondarie

Prevedi la possibilità futura di introdurre modalità secondarie senza compromettere il focus sul Cerca e Distruggi.

Una modalità sperimentale già individuata è Duello 1vs1.

Regole iniziali:

* Durata di 60 secondi.
* Vittoria per eliminazione.
* Vittoria mantenendo il controllo del centro per 10 secondi consecutivi.
* In caso di timeout, vittoria del giocatore con maggiore percentuale di vita residua.

Questa modalità può essere utilizzata anche come ambiente per testare e bilanciare il Combat System.

Non deve sostituire il Cerca e Distruggi come modalità principale.

20. Intelligenza artificiale

I bot devono simulare comportamenti credibili.

Non devono:

* Conoscere automaticamente la posizione del giocatore.
* Reagire istantaneamente a qualsiasi input.
* Schivare perfettamente ogni attacco.
* Utilizzare informazioni non disponibili a un giocatore reale.
* Eseguire mirror match deterministici.

Devono poter:

* Commettere errori.
* Ritirarsi.
* Riorganizzarsi.
* Valutare il rischio.
* Cambiare strategia.
* Difendere una posizione.
* Ruotare tra i siti.
* Collaborare con altri bot.

Crea differenti livelli di difficoltà basati principalmente sulla qualità delle decisioni.

21. Progressione

Il giocatore ottiene esperienza attraverso il gameplay.

La progressione permette di sbloccare:

* Skin.
* Abilità.
* Classi di armi.
* Varianti cosmetiche delle armi.
* Mondi.
* Contenuti.
* Modalità multiplayer.
* Banner.
* Elementi estetici.

Il livello non deve aumentare direttamente la forza del personaggio nelle partite PvP.

Tutti i partecipanti a una partita competitiva devono rispettare le stesse regole di bilanciamento.

Assicurati che il sistema di sblocco non crei vantaggi competitivi strutturali per i giocatori veterani. Prima dell’accesso alla modalità Competitive, il giocatore deve poter utilizzare tutte le opzioni funzionali necessarie per competere.

22. Drop e Crafting

Le ricompense vengono ottenute attraverso:

* Creature.
* Miniboss.
* Boss.
* Forzieri.
* Missioni.
* Esplorazione.

I materiali raccolti nel Single Player possono essere utilizzati per creare contenuti attraverso il crafting.

Prevedi:

* Ricette.
* Materiali comuni.
* Materiali rari.
* Ricompense specifiche dei boss.
* Collezioni.
* Varianti estetiche.

Le skin rare possono essere difficili da ottenere, ma non devono offrire vantaggi statistici.

23. Modello economico

ProjectGame è completamente free-to-play.

Le uniche tipologie di contenuti acquistabili con denaro reale devono essere estetiche.

Consentiti:

* Skin personaggio.
* Skin armi.
* Emote.
* Banner.
* Effetti cosmetici.
* Personalizzazioni.
* Battle Pass estetico.
* Valuta premium destinata esclusivamente ai cosmetici.

Vietati:

* Bonus di danno.
* Bonus di vita.
* Armi funzionalmente superiori acquistabili.
* Abilità premium esclusive.
* Armature statistiche.
* Vantaggi competitivi acquistabili.
* Loot box a pagamento.
* Sistemi pay-to-win.

Le skin devono rispettare silhouette, visibilità, hitbox e leggibilità.

Un giocatore che non spende denaro deve poter raggiungere il massimo livello competitivo.

24. Battle Pass

Il Battle Pass deve essere esclusivamente estetico.

Può includere:

* Skin.
* Gemme utilizzabili per cosmetici.
* Banner.
* Emote.
* Skin per armi.
* Personalizzazioni del profilo.
* Ricompense stagionali.

Non deve sbloccare vantaggi funzionali nel combattimento.

25. Hub principale

Crea un hub di qualità commerciale, ispirato agli standard UX dei videogiochi AAA moderni.

Il personaggio 3D deve essere centrale nella composizione.

Sezioni principali:

* Play.
* Single Player.
* Multiplayer.
* Character.
* Weapons.
* Abilities.
* Inventory.
* Crafting.
* Battle Pass.
* Shop.
* Profile.
* Competitive.
* Settings.

Il giocatore deve poter comprendere rapidamente:

* Cosa può fare.
* Cosa ha sbloccato.
* Come progredire.
* Quale arma ha equipaggiato.
* Quale abilità ha equipaggiato.
* Quali obiettivi può raggiungere.

Evita un’interfaccia sovraccarica, composta da card generiche o da componenti tipici delle dashboard amministrative.

L’interfaccia deve sembrare quella di un videogioco, non quella di un sito web.

Utilizza:

* Tipografia coerente.
* Gerarchia visiva.
* Transizioni fluide.
* Microinterazioni.
* Feedback audio.
* Animazioni controllate.
* Spaziature ragionate.
* Navigazione intuitiva.

26. HUD durante il gameplay

L’HUD deve essere essenziale.

Informazioni potenzialmente necessarie:

* Vita.
* Stamina.
* Abilità.
* Cooldown.
* Timer.
* Punteggio.
* Round.
* Stato dei compagni.
* Stato dell’obiettivo.
* Minimap.
* Indicatori contestuali.

Mantieni l’area centrale libera da elementi invasivi.

Gli effetti visivi e le interfacce non devono ostacolare la lettura del combattimento.

27. Audio

L’audio rappresenta una componente tattica.

Implementa progressivamente:

* Passi direzionali.
* Attacchi.
* Impatti.
* Abilità.
* Movimento.
* Attivazione dell’artefatto.
* Disattivazione.
* Ambiente.
* Feedback dell’interfaccia.
* Musica originale o utilizzabile legalmente.

Il giocatore deve poter intuire determinate azioni attraverso l’ascolto.

Prevedi impostazioni audio indipendenti e alternative visive accessibili per i segnali fondamentali, senza introdurre vantaggi competitivi ingiustificati.

28. Architettura tecnica

Seleziona tecnologie realmente adatte a un videogioco 3D browser-based.

Valuta Three.js o Babylon.js per il rendering e una soluzione multiplayer realtime con server autoritativo.

Non utilizzare il normale DOM come sistema principale di rendering del mondo 3D.

Separa chiaramente:

* Renderer.
* Material System.
* Asset System.
* Animation System.
* Input System.
* Movement System.
* Combat System.
* Physics e Collision System.
* Ability System.
* Weapon System.
* Camera System.
* Visibility System.
* AI System.
* Map System.
* Multiplayer.
* Matchmaking.
* Progression.
* Inventory.
* Crafting.
* UI.
* Audio.
* Persistence.

Utilizza un’architettura modulare.

Armi, abilità, mappe, creature, boss e skin devono poter essere aggiunti senza riscrivere il motore del gioco.

Centralizza le configurazioni e i parametri di bilanciamento.

Evita valori hardcoded sparsi nel codice.

29. Multiplayer Architecture

Il PvP deve essere realmente multiplayer.

Non simulare il multiplayer attraverso bot presentati come giocatori reali.

Implementa progressivamente:

* Authoritative server.
* WebSocket o protocollo realtime appropriato.
* Sincronizzazione delle partite.
* Client-side prediction.
* Server reconciliation.
* Interpolazione.
* Validazione degli input.
* Gestione della latenza.
* Gestione delle disconnessioni.
* Lobby.
* Matchmaking.
* Sessioni.
* Autenticazione.
* Validazione server-side delle hitbox.
* Validazione server-side del danno.
* Validazione delle abilità.
* Controllo della visibilità.
* Protezioni anti-cheat.

Il client non deve decidere autonomamente il risultato dei combattimenti.

Progetta il deployment considerando la necessità di server realtime persistenti.

30. Performance

Obiettivo: 60 FPS stabili sui dispositivi mobile compatibili, da verificare attraverso benchmark reali.

Prevedi:

* Ottimizzazione delle geometrie.
* Texture ottimizzate.
* Asset loading progressivo.
* Object pooling.
* Frustum culling.
* Level of detail quando necessario.
* Gestione delle particelle.
* Riduzione delle draw call.
* Gestione della memoria.
* Qualità grafica scalabile.

Le impostazioni grafiche inferiori non devono offrire vantaggi competitivi rimuovendo ostacoli o elementi che limitano la visibilità.

31. Documentazione

Crea e mantieni aggiornati:

* AGENTS.md
* GAME_DESIGN.md
* ART_DIRECTION.md
* STYLE_CONTRACT.md
* TECHNICAL_ARCHITECTURE.md
* COMBAT_SYSTEM.md
* CHARACTER_SYSTEM.md
* COMPETITIVE_RULEBOOK.md
* MAP_DESIGN.md
* MULTIPLAYER_ARCHITECTURE.md
* BALANCING.md
* ROADMAP.md

Questi documenti devono rappresentare le regole effettive del progetto.

Ogni futuro sviluppatore o agente AI deve rispettarli.

Non creare documentazione ridondante o scollegata dal codice.

32. Testing e Quality Assurance

Testa sistematicamente:

* Movimento.
* Collisioni.
* Attacchi.
* Hitbox.
* Stamina.
* Abilità.
* Knockback.
* Visibilità.
* Fog of war.
* Sincronizzazione multiplayer.
* Condizioni di vittoria.
* Attivazione e disattivazione dell’obiettivo.
* Cambio dei round.
* Cambio dei lati.
* Bilanciamento.
* Progressione.
* Persistenza.
* Responsive layout.
* Compatibilità mobile.

È vietato semplificare, disabilitare, modificare o rimuovere un test soltanto per ottenere un risultato positivo.

Se un test fallisce:

1. Individua la causa.
2. Correggi l’implementazione.
3. Esegui nuovamente il test.
4. Documenta eventuali problemi non risolti.

Non dichiarare completata una funzionalità che non è stata realmente verificata.

Non nascondere errori, warning o limitazioni.

33. Roadmap di sviluppo

Non tentare di implementare superficialmente tutte le funzionalità contemporaneamente.

Procedi per fondamenta verificabili.

Fase 1 — Core Technology

* Motore 3D.
* Renderer.
* Material System.
* Camera.
* Movimento.
* Input mobile.
* Collisioni.
* Personaggio base.
* Animazioni fondamentali.

Fase 2 — Combat

* Classi di armi iniziali.
* Attacchi.
* Stamina.
* Sprint.
* Knockback.
* Abilità.
* Hitbox.
* Bot.
* Arena di test.
* Bilanciamento iniziale.

Fase 3 — Competitive Vertical Slice

* Prima mappa competitiva originale.
* A Site.
* B Site.
* Mid.
* Spawn separati.
* Fog of war.
* Line of sight.
* Cerca e Distruggi 4vs4.
* Server realtime.
* Round.
* Artefatto.
* Attivazione.
* Disattivazione.
* Condizioni di vittoria.
* HUD competitivo.

Questa fase è fondamentale per validare la direzione del gioco.

Fase 4 — Character e Hub

* Modelli maschili e femminili.
* Personalizzazione.
* Skin modulari.
* Hub principale.
* Equipaggiamento.
* Profilo.
* Inventario.

Fase 5 — Single Player

* Primo mondo.
* Creature.
* Miniboss.
* Boss.
* Risorse.
* Drop.
* Crafting.
* Progressione.

Fase 6 — Online Services

* Account.
* Matchmaking.
* Classic.
* Competitive.
* Ranking.
* Stagioni.
* Statistiche.
* Riconnessione.
* Anti-cheat.

Fase 7 — Live Service

* Battle Pass.
* Shop cosmetico.
* Nuove mappe.
* Nuovi mondi.
* Nuove skin.
* Nuove abilità.
* Contenuti stagionali.

Fase 8 — Polish

* Ottimizzazione.
* Bilanciamento.
* Animazioni.
* Audio.
* Effetti.
* Accessibilità.
* UX.
* Playtest.
* Stabilità.
* Rifinitura artistica.

34. Regole operative finali

Non voglio:

* Funzionalità simulate.
* Pulsanti non funzionanti.
* Dati fittizi presentati come reali.
* Multiplayer simulato.
* Asset primitivi presentati come definitivi.
* Refactoring superficiali presentati come miglioramenti strutturali.
* Test alterati per nascondere problemi.
* Architetture monolitiche.
* Un progetto impossibile da mantenere.

Voglio che ogni fase produca risultati tangibili, funzionanti e verificabili.

Quando devi prendere una decisione tecnica, privilegia qualità, manutenibilità e scalabilità.

Quando devi prendere una decisione importante di game design che modifica la visione descritta, chiedi al founder.

Mantieni un repository GitHub ordinato, con versionamento, commit significativi e documentazione aggiornata.

Predisponi un ambiente di test e un ambiente di produzione pubblicamente raggiungibile, utilizzando Vercel per le componenti compatibili e un’infrastruttura adeguata per il server realtime.

Se una funzionalità non è supportata dall’ambiente di sviluppo o dall’infrastruttura disponibile, dichiaralo esplicitamente e proponi una soluzione tecnica concreta.

Non fermarti alla pianificazione: dopo aver definito l’architettura, inizia effettivamente a sviluppare il gioco.

Il risultato finale deve essere un videogioco con una propria identità artistica, un PvE appagante, un multiplayer profondamente competitivo e un sistema economico completamente privo di pay-to-win.

Tratta ProjectGame come un prodotto destinato a diventare un vero videogioco commerciale, non come una semplice applicazione generata tramite AI.
