// EdgeValor live: UN SOLO collegamento a EODHD condiviso da tutti gli utenti (Durable Object "Hub").
// Perche': la chiave EODHD resta nel segreto di Cloudflare (mai nel browser) e i simboli contano una volta sola
// (limite EODHD: 50 simboli per chiave, sommati su tutti i collegamenti).
//  - il browser apre wss://<worker>/ws e riceve subito l'ultima foto dei prezzi, poi gli aggiornamenti
//    raggruppati ogni secondo: {"t":ora,"p":{"EURUSD":[prezzo,variazione%],...}}
//  - GET /prezzi = la stessa foto in JSON (per chi non usa il WebSocket)
//  - il collegamento a EODHD si apre al primo utente e si chiude 2 minuti dopo l'ultimo (meno costi)
import { DurableObject } from "cloudflare:workers";

// simboli seguiti, per flusso EODHD (in tutto restano sotto 50)
const FLUSSI = {
  forex: ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD", "EURGBP", "EURJPY", "GBPJPY", "EURCHF", "AUDJPY", "XAUUSD", "XAGUSD"],
  crypto: ["BTC-USD", "ETH-USD", "SOL-USD", "XRP-USD"],
  us: ["SPY", "QQQ", "DIA", "IWM", "GLD", "SLV", "USO", "UNG", "TLT", "IEF", "UUP", "EEM", "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA"],
};
// siti che possono collegarsi (gli altri ricevono 403)
const ORIGINI = ["https://edgevalor.com", "https://www.edgevalor.com", "http://localhost:8765"];
const CHIUDI_DOPO_MS = 120000;   // senza utenti, dopo 2 minuti si chiude il collegamento a EODHD

const ok = (o) => !o || ORIGINI.includes(o) || o.endsWith(".github.io");
const cors = (o) => ({ "Access-Control-Allow-Origin": ok(o) && o ? o : "https://edgevalor.com", "Vary": "Origin" });

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get("Origin");
    if (!ok(o)) return new Response("origine non ammessa", { status: 403 });
    const hub = env.HUB.getByName("edgevalor");
    if (u.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("serve un WebSocket", { status: 426 });
      return hub.fetch(req);
    }
    if (u.pathname === "/prezzi") {
      const r = await hub.fetch(new Request(u.origin + "/prezzi"));
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(o) } });
    }
    return new Response("EdgeValor live: /ws (WebSocket) e /prezzi (JSON)", { headers: cors(o) });
  },
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.prezzi = {};        // simbolo -> [prezzo, variazione % del giorno o null, ora ms]
    this.nuovi = {};         // aggiornamenti in attesa di essere inviati
    this.su = {};            // flusso -> WebSocket verso EODHD
    this.giro = null;        // timer dell'invio raggruppato
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  // collegamento a un flusso EODHD (si riapre da solo se cade e ci sono utenti)
  async apri(flusso) {
    if (this.su[flusso] || !this.env.EODHD_API_TOKEN) return;
    this.su[flusso] = "in apertura";
    try {
      const r = await fetch(`https://ws.eodhistoricaldata.com/ws/${flusso}?api_token=${this.env.EODHD_API_TOKEN}`, { headers: { Upgrade: "websocket" } });
      const ws = r.webSocket;
      if (!ws) { this.su[flusso] = null; return; }
      ws.accept();
      this.su[flusso] = ws;
      ws.send(JSON.stringify({ action: "subscribe", symbols: FLUSSI[flusso].join(",") }));
      ws.addEventListener("message", (e) => this.arrivo(flusso, e.data));
      const giu = () => { if (this.su[flusso] === ws) this.su[flusso] = null; if (this.utenti() > 0) setTimeout(() => this.apri(flusso), 5000); };
      ws.addEventListener("close", giu);
      ws.addEventListener("error", giu);
    } catch (e) { this.su[flusso] = null; }
  }

  // un messaggio di EODHD: prezzo ultimo (azioni, crypto) o medio tra denaro e lettera (forex)
  arrivo(flusso, dati) {
    let m; try { m = JSON.parse(dati); } catch { return; }
    if (!m || !m.s) return;
    let p = null;
    if (flusso === "forex") { const a = +m.a, b = +m.b; p = a && b ? (a + b) / 2 : (a || b || null); }
    else p = +m.p || null;
    if (!p) return;
    const dc = m.dc != null && m.dc !== "" ? +m.dc : null;
    const v = [p, Number.isFinite(dc) ? dc : null, m.t || Date.now()];
    this.prezzi[m.s] = v; this.nuovi[m.s] = v;
    if (!this.giro) this.giro = setTimeout(() => this.invia(), 1000);
  }

  invia() {
    this.giro = null;
    if (!Object.keys(this.nuovi).length) return;
    const msg = JSON.stringify({ t: Date.now(), p: this.nuovi });
    this.nuovi = {};
    for (const c of this.ctx.getWebSockets()) { try { c.send(msg); } catch { } }
  }

  utenti() { return this.ctx.getWebSockets().length; }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/prezzi") {
      return new Response(JSON.stringify({ t: Date.now(), p: this.prezzi }));
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ t: Date.now(), p: this.prezzi, foto: true }));   // subito l'ultima foto
    for (const f of Object.keys(FLUSSI)) this.apri(f);
    await this.ctx.storage.deleteAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) { /* gli utenti non mandano comandi */ }

  async webSocketClose(ws, code, reason) {
    try { ws.close(code, reason); } catch { }
    if (this.utenti() <= 1) await this.ctx.storage.setAlarm(Date.now() + CHIUDI_DOPO_MS);
  }

  async webSocketError(ws) { if (this.utenti() <= 1) await this.ctx.storage.setAlarm(Date.now() + CHIUDI_DOPO_MS); }

  // nessun utente da 2 minuti: si chiude EODHD (i simboli tornano liberi)
  async alarm() {
    if (this.utenti() > 0) return;
    for (const f of Object.keys(this.su)) { const ws = this.su[f]; if (ws && ws.close) { try { ws.close(1000, "nessun utente"); } catch { } } this.su[f] = null; }
  }
}
