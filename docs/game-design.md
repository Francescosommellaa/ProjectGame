# ProjectGame — Design di gioco

Registro delle decisioni del fondatore (6 dicembre 2026). Questo documento è un riferimento di
design, non una specifica implementata: le voci **Da definire** restano aperte e non vanno
considerate decise. I vincoli tecnici già attivi sono in [`../AGENTS.md`](../AGENTS.md) e
[`../art/ART_DIRECTION.md`](../art/ART_DIRECTION.md).

## 1. Principi

1. **Competitivo prima di tutto.** Il gioco deve essere leggibile, fluido e giusto in PvP. Nessun
   pay-to-win: armi, stili e abilità si sbloccano **giocando**, non si comprano.
2. **A pagamento solo l'estetica.** Skin e finiture cosmetiche sono l'unico contenuto in vendita.
   Non danno vantaggi: hitbox, campo visivo, telegraph e tempi restano identici per tutti.
3. **Skin base gratuita.** Ogni giocatore possiede la skin base del personaggio e le finiture
   "Originale" di ogni arma, sempre disponibili senza acquisti.
4. **Trasparenza visiva.** Chi compra una skin deve poterla vedere e sfoggiare in tutte le
   schermate, ma mai a scapito della leggibilità dell'avversario.

## 2. Personaggio e personalizzazione

- Personalizzazione **estetica**: corpo, volto, capelli, occhi, carnagione, sopracciglia, barba,
  skin, accessori. Resta libera e non vincolata al combattimento.
- Alcune scelte strutturali (stazza, corporatura e simili) **influenzano anche parametri di
  gioco**: vita, hitbox, velocità e altri valori ancora da definire. Ogni scelta porta con sé
  vantaggi **e** svantaggi, così che il personaggio esprima lo stile di combattimento del
  giocatore invece di essere solo un costume.
- Regola di design: nessuna corporatura deve essere dominante. Il totale dei vantaggi deve
  restare vicino al totale degli svantaggi, e l'hitbox deve corrispondere al volume visibile
  (niente hitbox più piccole di ciò che si vede).

**Stato attuale.** Oggi la corporatura è solo estetica: la simulazione non legge l'aspetto.
Introdurre valori di gioco legati alla stazza richiede una modifica **della simulazione**
(vita, hitbox, velocità), quindi non è un lavoro di presentazione e va progettato e bilanciato a
parte, con test dedicati.

**Da definire:** quali parametri esatti, quanto incidono, se valgono in PvP, in campagna o in
entrambe.

## 3. Armi = stili di combattimento

- **Le classi non esistono.** Esistono le armi: ognuna porta con sé uno stile di combattimento
  (posa, apertura, portata, ritmo, recupero). Cambiare arma significa cambiare stile, non
  cambiare "classe".
- **PvP:** si equipaggia **una sola arma**. I due pugnali contano come una sola scelta (arma
  accoppiata).
- **Campagna:** si possono combinare **più armi** (e più abilità); la formula è ancora da
  definire.
- **Sblocco:** le armi e i loro stili si sbloccano con il tempo/la progressione. Nessuna arma in
  vendita.
- Ogni arma deve avere il proprio contratto visivo registrato in `art/style.js` (mesh, socket,
  profilo di animazione) prima di diventare giocabile.

**Stato attuale:** pugnali, spadone e arco in `art/style.js`; l'hub li presenta ancora in alcuni
testi come "classi" e va allineato alla parola "stile" quando si rifinisce la UI.

## 4. Abilità

- Le abilità sono **separate dalle armi**: sono vere e proprie capacità attive, non estensioni
  dell'arma.
- Esempi indicati dal fondatore: aumento temporaneo della velocità, cura, stamina infinita per un
  tempo limitato, lame avvelenate temporanee, e simili.
- Hanno durata/ricarica e vanno telegrafate in modo leggibile (l'avversario deve capire quando
  sono attive).
- **PvP:** si equipaggia **una sola abilità**.
- **Campagna:** più abilità combinabili insieme alle armi.
- Si sbloccano salendo di livello. Nessuna abilità in vendita.

**Stato attuale:** Cura, Accelerazione e Lama tossica in `art/style.js`, con colori semantici
condivisi (`colors.heal`, `colors.speed`, `colors.poison`).

## 5. Modalità

- **PvP:** da definire in una chat dedicata (formati, mappe, numero di round, ranking, tempi).
  Le decisioni di modalità non vanno anticipate nel codice.
- **Campagna:** molto simile a *XP Hero*: esplorazione, crescita, boss, ricompense; qui si
  combinano più armi e più abilità.
- **Stato attuale:** l'hub offre Singolo giocatore, Classico e Competitive, tutti contro bot e in
  locale. Nessun matchmaking, nessun server, nessuna classifica reale.

## 6. Progressione ed economia

- Progressione a XP e livelli; armi, stili e abilità si sbloccano col tempo.
- Shop e Battle Pass vendono/offrono **solo estetica**.
- Materiali e gemme servono per skin, non per potenza.
- La skin base e le finiture originali delle armi restano sempre possedute.

## 7. Qualità grafica per contesto

Obiettivo del fondatore: **il livello del riferimento in hub e in ogni schermata fuori dal
gameplay**, con una discesa di qualità controllata nel gameplay a favore di FPS e competitività —
senza ridurre il personaggio a un abbozzo illeggibile.

| Contesto | Livello | Cosa deve restare |
| --- | --- | --- |
| Hub, creazione, armeria, collezione, shop | `master` | Dettaglio da primo piano: stratificazione dei vestiti, metalli, volto, capelli |
| Combattimento (arena, PvP, campagna) | `gameplay` | Stessa identità e stessa silhouette: giacca, gonna, stivali, armi, colori della skin |
| Compatibilità / frame lenti | `compact` | Solo ciò che serve a riconoscere il giocatore; gate storico < 1800 triangoli |

- Le skin acquistate devono essere visibili in tutti i livelli: l'identità cosmetica (palette,
  accessori, colore dell'arma) non cambia con il LOD, cambia solo la densità di geometria.
- In PvP la priorità è **fluidità, leggibilità dei telegraph e assenza di rumore visivo**; i
  dettagli piccoli servono da vicino e non devono mai nascondere un attacco.
- Il passaggio di livello è **solo di rendering**: non tocca camera, attori, hitbox, tempi o
  leggibilità. È un vincolo già applicato dal controller di dettaglio in `art/render3d.js`.

**Stato attuale del protagonista** (misurato con `node tools/build-protagonist.cjs`):

| Livello | Triangoli kit | Corpo composto (aspetto predefinito) |
| --- | --- | --- |
| master | 5.654 | 6.208 |
| gameplay | 2.726 | 3.280 |
| compact | 968 | 1.522 |

**Distanza dal riferimento:** la geometria è procedurale e a facce piatte, senza skinning pesato,
tessuti simulati, mappe d'ombra o PBR. La silhouette, la stratificazione e la palette si avvicinano
al riferimento; la resa da primo piano resta sotto un asset scolpito e ritopologizzato.

## 8. Vincoli tecnici già attivi

- Nessuna statistica da armatura o equipaggiamento separato; un'arma e un'abilità in combattimento.
- La presentazione non può modificare timing, danno, movimento, collisioni, stamina o abilità.
- `art/style.js` è il catalogo canonico; `art/render3d.js` l'unica pipeline; nessuna dipendenza
  nuova senza approvazione.
- Copertura competitiva fissa e telegraph leggibili; le skin non possono dare vantaggi di
  visibilità.

## 9. Decisioni aperte

1. Modalità PvP: formati, mappe, regole, ranking (chat dedicata).
2. Campagna: come si combinano più armi e più abilità.
3. Stazza/corporatura: quali parametri, con quale entità, in quali modalità.
4. Progressione: tempi di sblocco di armi, stili e abilità; contenuti stagionali.
