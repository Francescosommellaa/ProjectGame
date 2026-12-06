# Protagonista V2 — 6 dicembre 2026

**Stato:** implementazione procedurale di pre-produzione, non approvazione visiva finale.

- Geometria anatomica a sezioni sfaccettate, mandibola/zigomi/naso/occhi e sopracciglia, capelli scolpiti, occhi cyan emissivi. Outfit tessile rosso scuro, pelle, metallo e cinturini; nessuna armatura equipaggiabile.
- Rig gerarchico con spalle/gomiti, gambe/ginocchia, testa, mani e movimento secondario del tessuto. Pose distinte per pugnali, spadone e arco, derivate dagli stati esistenti, senza mutare simulazione o root.
- Stessa geometria, aspetto, socket e proiezione per hub, combattimento WebGL e Canvas; fallback ordinato per profondità approssimata.
- Tre volti, due modelli, tre corporature, tre capelli, sei carnagioni curate. I vecchi colori arbitrari vengono ricondotti alla tonalità più vicina; skin e tinta arma restano solo cosmetiche. Ring di squadra e indicatori indipendenti.

## Provvisorio / distanza dalla reference
Mesh procedurale rigida, non un asset scolpito e skinnato da artista. Dettagli facciali, silhouette, pieghe, materiali, presa dello spadone/arco e animazione richiedono review su schermo reale. Le armi originali nel pack sono mantenute, con geometrie di emergenza solo se la decodifica non è disponibile. Emissione a colore pieno senza bloom; materiali flat-shaded senza PBR. Il Canvas usa un painter sort e non un depth buffer.

Test strutturali e geometrici aggiunti senza rimuovere asserzioni preesistenti. Validazione GPU, mobile landscape, hub e tutte le fasi in combattimento, entrambi i team e fallback forzato: da eseguire con evidenza visiva prima del merge. Nessuna dichiarazione di equivalenza artistica finale o assenza di regressioni runtime senza tali prove.

## Integrazione hub
Integrati i quattro commit contemporanei del nuovo hub: mantenuti layout, camera ritratto, anteprime delle carte (incluse skin bloccate) e fitting delle armi. Il fallback usa la stessa inclinazione in modalità ritratto e tattica.
