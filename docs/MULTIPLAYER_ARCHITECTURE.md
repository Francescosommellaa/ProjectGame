# Multiplayer architecture

**Stato: non implementato.** Nessuna lobby, nessuna partita online, nessun bot presentato come
giocatore. Questo documento fissa il contratto che I3 dovrà realizzare e i vincoli infrastrutturali
già accertati.

Nota — 8 dicembre 2026: la parte di regolamento che il server dovrà possedere esiste già come
simulazione pura (`src/sim/pvp.ts`: round, bomba, economia, lati, overtime) e non dipende da DOM,
Three.js o tempo reale. Mancano trasporto, sessione, riconciliazione e autorità: nessuna di queste
viene dichiarata disponibile.

## 1. Principio

Il client **non decide** l'esito del combattimento. Server autoritativo per movimento, hitbox,
danni, abilità, visibilità, round e obiettivo. Il client predice il proprio attore e si riconcilia.

## 2. Topologia

```
Client (Three.js) ── wss ──► Match server (Node 22 + ws) ──► risultati partita
        │                          │
        └── https ──► Worker API ──┘  (account, profilo, classifiche, ticket di sessione)
                          │
                        D1 / R2
```

- Worker: identità, profilo, inventario, statistiche, classifiche.
- Match server: stanze, tick, simulazione, visibilità, validazione. Nessun dato persistente
  dell'account.
- Sessione: il Worker emette un ticket firmato a breve scadenza; il match server lo verifica con la
  chiave pubblica. Nessuna chiave dell'account viaggia verso il gioco.

## 3. Tick e sincronizzazione

| Elemento | Valore previsto |
| --- | --- |
| Tick simulazione server | 60 Hz |
| Snapshot | 20 Hz, delta compresso |
| Input client | 60 Hz con sequence number |
| Buffer interpolazione remoti | ~100 ms |
| Timeout disconnessione | 5 s, con riconnessione entro il round |

- Il client invia input (vettore movimento, sprint, mira, azione) senza posizioni autorevoli.
- Il server valida velocità massima, accelerazione, cooldown, stamina, portata e linea di vista.
- Lo stato predetto viene corretto con lo snapshot; le correzioni superiori a una soglia
  dichiarata vengono registrate per il debug e per l'anti-cheat.

## 4. Visibilità e informazioni

Requisito critico del brief §14.

**Stato attuale (I1b):** le regole di LoS e cespugli sono implementate in `src/sim/visibility.ts` e
usate dai bot e dal client della prova. Non esiste ancora uno snapshot server: la garanzia
architetturale descritta sotto arriva con I3. La build non dichiara multiplayer online.

- Il server calcola la linea di vista per ogni giocatore dall'**attore**, non dalla camera.
- Un nemico non visibile **non compare** nello snapshot: niente modello, barra, nome, ombra,
  particella o indicatore.
- Il client riceve solo: mappa/terreno, alleati, se stesso, obiettivo, nemici visibili, segnali
  audio spaziali consentiti.
- La minimappa è costruita da informazione legittima; nessuna posizione nemica automatica.
- Un client modificato non può dedurre posizioni non ricevute. Il controllo non è nel renderer.

## 5. Riconnessione e abbandoni

- Riconnessione entro il round: lo stato viene riallineato dallo snapshot.
- Se il round termina durante l'assenza, il giocatore non riceve ricompense di vittoria.
- Abbandono ripetuto: penalità proporzionate, registrate dal Worker.
- Il match server dichiara gli esiti solo a partita conclusa; il client non può auto-assegnarsi
  vittorie.

## 6. Anti-cheat

- Validazione server-side di movimento, hitbox, danno, abilità e visibilità.
- Rate limit sugli input e rifiuto di sequenze impossibili.
- Nessuna informazione nascosta inviata al client: la difesa principale è architetturale.
- Log di correzioni e telemetria per revisione manuale.

## 7. Hosting: vincoli reali

1. Cloudflare Workers **non** esegue un game loop persistente.
2. D1/R2 sono binding dei Worker: un Node esterno non li raggiunge direttamente.
3. Serve un host per processi persistenti (Fly.io, Railway o Hetzner), con un account del founder.
4. Il client statico può vivere su Sites o Vercel; il game server espone `wss://` con TLS.

Finché l'host non è disponibile, I3 resta testabile in locale con più client reali contro un server
locale: è multiplayer vero, non simulato.

## 8. Criteri di accettazione I3

- Due client reali: il client B non riceve mai la posizione di A quando A è fuori dalla linea di
  vista di B (ispezione del traffico).
- Colpi e danni decisi dal server; un client che invia input illegali viene rifiutato.
- Latenza simulata 120 ms: movimento locale reattivo, correzioni sotto soglia.
- Round, cambio lato, artefatto, disattivazione e vittoria coperti da test di integrazione.
- Riconnessione entro il round senza duplicare il giocatore.
