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

// ---------- v9.642 LINK CONDIVISI CON L'ANTEPRIMA GIUSTA (link.edgevalor.com/s/<SIMBOLO>?e=MM-GG&g=giorni&a=anni&d=data&i=immagine)
// PERCHE' QUI: il sito e' fatto di pagine fisse (GitHub Pages) e Telegram, WhatsApp e X leggono titolo e immagine nel
// momento in cui il link viene incollato. Per mostrare la FINESTRA SCELTA da chi condivide serve una pagina creata al volo.
// COSA FA: risponde con una pagina minima che ha titolo ("Oro: 21 mar → 13 giu"), descrizione e immagine della finestra,
// e porta subito la persona su edgevalor.com/stagionalita/<SIMBOLO>/ (la pagina vera, con i numeri).
//   - nome dello strumento e immagine di riserva: letti dalla pagina fissa dello strumento sul sito (in memoria 1 ora);
//   - immagine della finestra scelta: quella che il terminale ha caricato nello spazio pubblico "istantanee" (parametro i);
//     se non c'e' (o non e' ancora arrivata) resta l'immagine dello strumento.
// SICUREZZA: nessun testo libero nel link (solo simbolo, date e numeri controllati); l'immagine puo' venire solo dallo
// spazio pubblico di EdgeValor; ogni link non valido porta al terminale.
// DEBUG: aprire il link con ?debug=1 in fondo -> la pagina NON reindirizza e mostra i dati letti.
const SITO = "https://edgevalor.com";
const ISTANTANEE = "https://cwwmqujccwzmqougtedh.supabase.co/storage/v1/object/public/istantanee/x/";
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function condivisa(u, leggi = fetch) {
  let percorso = u.pathname;
  try { percorso = decodeURIComponent(percorso); } catch { }
  const m = /^\/s\/([A-Z0-9.\-]{2,20})\/?$/.exec(percorso), q = u.searchParams;
  const e = q.get("e") || "", g = +q.get("g") || 0, a = q.get("a") || "10", d = q.get("d") || "", i = q.get("i") || "";
  if (!m || !/^\d\d-\d\d$/.test(e) || !(g >= 3 && g <= 364) || !/^\d{1,2}$/.test(a) || (d && !/^\d{4}-\d\d-\d\d$/.test(d))) {
    return Response.redirect(SITO + "/terminale/", 302);
  }
  const sym = m[1], pagina = `${SITO}/stagionalita/${sym}/`;
  const dest = `${pagina}?e=${e}&g=${Math.round(g)}&a=${a}` + (d ? `&d=${d}` : "");
  // nome e immagine di riserva dalla pagina fissa dello strumento (titolo "Stagionalità di <nome>")
  let nome = sym, img = `${SITO}/anteprima.jpg`, letta = false;
  try {
    const r = await leggi(pagina, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (r.ok) {
      const h = await r.text();
      const t = /<meta property="og:title" content="Stagionalità di ([^"]+)"/.exec(h), im = /<meta property="og:image" content="(https:\/\/edgevalor\.com\/[^"]+)"/.exec(h);
      if (t) { nome = t[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">"); letta = true; }
      if (im) img = im[1];
    }
  } catch (err) { console.log("[EdgeValor] link condiviso: pagina dello strumento non letta", String(err)); }
  // immagine della finestra scelta, se il terminale l'ha caricata
  let scelta = false;
  if (/^[A-Za-z0-9]{8,24}$/.test(i)) {
    try { const r = await leggi(ISTANTANEE + i + ".png", { method: "HEAD" }); if (r.ok) { img = ISTANTANEE + i + ".png"; scelta = true; } }
    catch (err) { console.log("[EdgeValor] link condiviso: immagine non controllata", String(err)); }
  }
  // date della finestra: uscita = entrata + giorni (anno di riferimento non bisestile: il 29 febbraio non esiste)
  const ent = new Date(Date.UTC(2023, +e.slice(0, 2) - 1, +e.slice(3, 5), 12)), usc = new Date(ent.getTime() + Math.round(g) * 864e5);
  const gm = (x) => x.getUTCDate() + " " + MESI[x.getUTCMonth()];
  const titolo = `${nome}: ${gm(ent)} → ${gm(usc)}`;
  const desc = `Finestra stagionale di ${Math.round(g)} giorni negli ultimi ${+a} anni: quante volte è andata così e quanto ha reso.`;
  const debug = q.get("debug") === "1";
  console.log("[EdgeValor] link condiviso", sym, e, g, a, "nome letto:", letta, "immagine scelta:", scelta);
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titolo)} · EdgeValor</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">
<link rel="canonical" href="${esc(dest)}">
<meta property="og:site_name" content="EdgeValor"><meta property="og:type" content="article"><meta property="og:url" content="${esc(dest)}">
<meta property="og:title" content="${esc(titolo)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(titolo)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
${debug ? "" : `<meta http-equiv="refresh" content="0;url=${esc(dest)}">`}
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090d16;color:#e8eef8;font:16px system-ui,sans-serif}a{color:#2ec4b6}</style></head>
<body><p><a href="${esc(dest)}">Apri la stagionalità su EdgeValor</a>${debug ? `<br><small>${esc(JSON.stringify({ sym, nome, letta, scelta, img }))}</small>` : ""}</p>
${debug ? "" : `<script>location.replace(${JSON.stringify(dest).replace(/</g, "\\u003c")});</script>`}</body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get("Origin");
    // v9.642 link condivisi: prima del controllo dell'origine (li aprono le persone e i lettori di anteprime)
    if (u.pathname.startsWith("/s/")) return condivisa(u);
    if (u.hostname === "link.edgevalor.com" && u.pathname === "/") return Response.redirect(SITO + "/", 302);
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
