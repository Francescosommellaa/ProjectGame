# ProjectGame

Prototipo browser 0.5 — hub e progressione locale. Aprire `index.html` da un server statico (es. Vercel, Framework Preset: Other). Orientamento orizzontale.

- Creazione avatar, tre skin iniziali fra cui sceglierne una, armeria, inventario, abilità, Battle Pass gratuito e shop solo cosmetico.
- Una sola arma per classe (pugnali, spadone, arco), una sola abilità equipaggiata. La rarità è solo estetica; nessuna skin altera i parametri di combattimento.
- PvE: tre fasce di mondo, farming, mini-boss e boss derivati dalle arene esistenti, drop cosmetici e crafting. Classico al livello 5, Competitive al 25: entrambi simulati contro bot.
- Calibrazione sperimentale entro ±10%, con compromessi fra danno e tempi, portata e mobilità.
- Progressi in localStorage. Non esistono backend, account, matchmaking, acquisti reali o anti-cheat. Non usare il salvataggio locale come economia di produzione.
- Laboratorio combattimento precedente: aggiungere `?lab=1` all'URL. Controlli touch: joystick sinistro movimento, destro mira, pulsanti schivata e abilità. Campo competitivo fisso 16:9.

Le quantità di XP, le percentuali di drop e i prezzi sono provvisori. Le varianti dei mondi e i cosmetici usano gli asset esistenti; non sono contenuti grafici definitivi.

## Sviluppo e coerenza visiva

Leggere [AGENTS.md](AGENTS.md), [Art direction](art/ART_DIRECTION.md) e [Style contract](art/STYLE_CONTRACT.md). Il catalogo condiviso è `art/style.js`. Eseguire `node --test tests/art-contract.test.cjs` prima di ogni modifica ai contenuti.
