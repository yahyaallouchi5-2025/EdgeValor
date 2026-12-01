# edgevalor-live

Prezzi in tempo reale (WebSocket EODHD) condivisi da tutti gli utenti del terminale tramite un Durable Object.

- Deploy: Cloudflare Workers Builds collegato a questo repository, cartella `cloudflare/live-ws`.
- Segreto da impostare nel pannello Cloudflare (Settings > Variables and Secrets): `EODHD_API_TOKEN`.
- Endpoint: `/ws` (WebSocket) e `/prezzi` (JSON).
