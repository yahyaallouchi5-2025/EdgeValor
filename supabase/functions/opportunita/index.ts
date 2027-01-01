// ---------- opportunita (v9.283): NOTIFICHE DELLA CARD "OPPORTUNITA'" DELLA DASHBOARD, per indice seguito ----------
// Ya, 07/12/2026: "notifiche blindate e associate a ogni movimento dell'indicatore, per paese, e un test casuale".
// Parte ogni minuto (pg_cron + pg_net). Legge i livelli del giorno (terminale/livelli_opp.json, file Premium scritto dal
// sito con cot_radar/ritracciamenti.py) e il prezzo in TEMPO REALE degli ETF americani (WebSocket EODHD, come gli alert).
// Per ogni utente Premium (v9.287 public.opp_premium: tutti, senza scelta degli indici):
//   mattina (8-21 ora italiana)  nuova soglia di stasera / rimbalzo in corso (soglia di uscita) / rimbalzo concluso;
//   in seduta (prezzo vero)       a meta' strada dalla soglia; soglia raggiunta;
//   10 minuti prima della chiusura USA, se la soglia e' raggiunta: finestra di chiusura tra pochi minuti.
// v9.341 (Ya, 10/12/2026: "la notifica deve solo incuriosire ... niente linguaggio compra/entra/liquida") TESTI BREVI,
//   SENZA NUMERI: "▲ Rimbalzo rialzista · Svizzera / Soglia raggiunta. Apri EdgeValor per i dettagli.". I numeri
//   (soglia, prezzo, ISIN) stanno solo nella card del terminale.
// MAI DOPPIONI: ogni avviso ha una chiave unica per utente (indice + giorno dei livelli + tipo), la tabella notifiche
//   rifiuta la seconda. Canali: campanella + push (telefono/PC) + Telegram collegato. Niente email (decisione di Ya).
// PROVA: POST {"prova": true} -> un avviso di prova su un indice a caso a ogni utente sempre Premium (fondatore).
// v9.285 (Ya, 07/12/2026) SOLO_FONDATORE = false: avvisi a tutti i Premium.
// v9.287 AVVISO DI CHIUSURA: dalle 16:05 alle 20:00 di New York si legge la chiusura UFFICIALE del giorno (EODHD /eod)
//   e si manda a chi segue l'indice l'esito della condizione. Chiave opp-chiusura-<indice>-<giorno NY>: la stessa
//   dell'avviso "concluso" del mattino dopo, che cosi' non arriva due volte. Se il dato non c'e' si riprova al minuto dopo.
// SEGRETI: EODHD_API_KEY, TELEGRAM_BOT_TOKEN nei secret delle Edge Functions (mai nel codice).
import { chiuso, nostro } from "../_comune/giro.ts";   // v9.799 chi puo' far partire un giro
import webpush from "npm:web-push@3.6.7";

const URL_DB = Deno.env.get("SUPABASE_URL")!;
const CHIAVE_DB = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const EODHD = Deno.env.get("EODHD_API_KEY") || "";
const TG = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
const TERMINALE = "https://edgevalor.com/terminale/";
const OGGI = TERMINALE + "livelli_opp.json";   // v9.799 file protetto del sito (ramo "storico": cifrato con un'altra chiave dalla v9.794)
const SOLO_FONDATORE = false;
const H = { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" };

type Etf = { t: string; n: string; stato: string; c: number; pe: number; px: number; isin: string; etf: string;
  dal?: string; prezzo_in?: number; r?: number };
type Utente = { utente: string; t: string; pref_push: boolean; fondatore: boolean };

async function rpc(nome: string, corpo: Record<string, unknown> = {}) {
  const r = await fetch(`${URL_DB}/rest/v1/rpc/${nome}`, { method: "POST", headers: H, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status} ${await r.text()}`);
  return r.status == 204 ? null : r.json();
}
async function rest(metodo: string, percorso: string, corpo?: unknown, prefer = "return=representation") {
  const r = await fetch(`${URL_DB}/rest/v1/${percorso}`, { method: metodo, headers: { ...H, Prefer: prefer },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${percorso}: HTTP ${r.status} ${await r.text()}`);
  return r.status == 204 ? null : r.json().catch(() => null);
}

// ---------- orari: New York -> ora italiana (cambi d'ora automatici)
function ny() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { giorno: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, feriale: !["Sat", "Sun"].includes(p.weekday) };
}
const oraRoma = () => +new Date().toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false });

// ---------- prezzi in tempo reale (WebSocket EODHD, flusso "us"): {ticker: prezzo}
async function vivi(tick: string[], attesa = 3000): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!EODHD || !tick.length) return out;
  await new Promise<void>((fine) => {
    let fatto = false, ws: WebSocket | null = null;
    const esci = () => { if (fatto) return; fatto = true; try { ws && ws.close(); } catch (_) { /* */ } fine(); };
    try {
      ws = new WebSocket(`wss://ws.eodhistoricaldata.com/ws/us?api_token=${EODHD}`);
      ws.onopen = () => ws!.send(JSON.stringify({ action: "subscribe", symbols: tick.join(",") }));
      ws.onmessage = (ev) => {
        let m: { s?: string; p?: number; status_code?: number };
        try { m = JSON.parse(String(ev.data)); } catch (_) { return; }
        if (m.status_code && m.status_code != 200) return esci();
        const s = String(m.s || "").toUpperCase();
        if (tick.includes(s) && m.p != null && +m.p > 0) out.set(s, +m.p);
        if (tick.every((x) => out.has(x))) esci();
      };
      ws.onerror = esci; ws.onclose = esci;
    } catch (_) { esci(); }
    setTimeout(esci, attesa);
  });
  // chi non ha scambi in questi secondi: ultimo prezzo REST (ritardo di qualche minuto)
  const manca = tick.filter((t) => !out.has(t));
  for (let i = 0; EODHD && i < manca.length; i += 20) {
    const g = manca.slice(i, i + 20).map((t) => t + ".US");
    try {
      const j = await (await fetch(`https://eodhd.com/api/real-time/${g[0]}?api_token=${EODHD}&fmt=json` + (g.length > 1 ? "&s=" + g.slice(1).join(",") : ""))).json();
      for (const x of Array.isArray(j) ? j : [j]) if (x && x.code && +x.close > 0) out.set(String(x.code).replace(".US", ""), +x.close);
    } catch (e) { console.error("[opportunita] EODHD", String(e).slice(0, 120)); }
  }
  return out;
}

// ---------- canali (campanella + push + Telegram)
let VAPID_OK = false;
async function vapid() {
  if (VAPID_OK) return;
  const k = await rpc("allerte_vapid") as { pubblica: string; privata: string } | null;
  if (!k) throw new Error("chiavi VAPID assenti");
  webpush.setVapidDetails("mailto:info@edgevalor.com", k.pubblica, k.privata);
  VAPID_OK = true;
}
async function push(utente: string, titolo: string, corpo: string, tag: string) {
  await vapid();
  const iscr = await rpc("allerte_push_di", { p_utente: utente }) as { endpoint: string; p256dh: string; auth: string }[] || [];
  let ok = 0;
  for (const s of iscr) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ titolo, corpo, url: TERMINALE, tag }), { TTL: 3 * 3600, urgency: "high" });
      ok++;
    } catch (e) {
      const c = (e as { statusCode?: number }).statusCode;
      await rpc("allerte_push_errore", { p_endpoint: s.endpoint, p_togli: c == 404 || c == 410 }).catch(() => {});
    }
  }
  return ok > 0;
}
async function telegram(utente: string, titolo: string, corpo: string) {
  if (!TG) return false;
  const chat = await rpc("telegram_chat_di", { p_utente: utente }) as number | null;
  if (!chat) return false;
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `${titolo}\n${corpo}\n\n${TERMINALE}`, disable_web_page_preview: true }) });
  return r.ok;
}
// la notifica nasce una volta sola (chiave unica per utente): false = c'era gia'
async function notifica(u: Utente, chiave: string, titolo: string, corpo: string, t: string | null, tipo = "evento") {
  const r = await rest("POST", "notifiche?on_conflict=utente,chiave",
    { utente: u.utente, tipo, chiave, titolo, testo: corpo, asset: t, link: TERMINALE }, "return=representation,resolution=ignore-duplicates") as { id: number }[];
  if (!r || !r.length) return false;
  console.log("[opportunita] avviso", chiave, "->", titolo);
  if (u.pref_push && await push(u.utente, titolo, corpo, chiave).catch((e) => { console.error("[opportunita] push", String(e).slice(0, 120)); return false; }))
    await rest("PATCH", `notifiche?id=eq.${r[0].id}`, { push_inviata: new Date().toISOString() }, "return=minimal").catch(() => {});
  await telegram(u.utente, titolo, corpo).catch(() => false);
  return true;
}

// ---------- testi (v9.341: brevi, senza numeri, solo per incuriosire; i dettagli sono nel terminale)
const APRI = "Apri EdgeValor per i dettagli.", ESITO = "Apri EdgeValor per l'esito.";
const T_RIALZO = (n: string) => `▲ Rimbalzo rialzista · ${n}`, T_CORSO = (n: string) => `▲ Rimbalzo in corso · ${n}`,
  T_FINE = (n: string) => `Rimbalzo concluso · ${n}`;
function mattina(x: Etf) {
  if (x.stato == "vicino") return { k: "nuova", titolo: T_RIALZO(x.n), corpo: `Nuova soglia per stasera. ${APRI}` };
  if (x.stato == "posizione") return { k: "mantieni", titolo: T_CORSO(x.n), corpo: `Soglia di uscita aggiornata. ${APRI}` };
  if (x.stato == "chiusa" && x.r != null) return { k: "chiusura", titolo: T_FINE(x.n), corpo: `Uscita verificata alla chiusura. ${ESITO}` };
  return null;
}

const daB64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
type Livelli = { al: string; etf: Etf[] };
async function livelli(): Promise<Livelli | null> {
  const r = await fetch(OGGI + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(`livelli: HTTP ${r.status}`);
  const o = await r.json();
  if (!o || !o.__p) return null;                                       // il sito non scrive mai i livelli in chiaro
  const k = await rpc("chiave_pubblicazione", { pub: o.__p.id }) as string | null;
  if (!k) throw new Error("livelli: chiave della pubblicazione non trovata");
  const K = await crypto.subtle.importKey("raw", daB64(k.replace(/\s+/g, "")), "AES-GCM", false, ["decrypt"]);
  const z = await crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(o.__p.iv) }, K, daB64(o.__p.c));
  return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).text());
}

async function giro(esito: Record<string, number>) {
  let L: Livelli | null;
  try { L = await livelli(); } catch (e) { console.error("[opportunita]", String(e).slice(0, 160)); return; }   // v9.799 il silenzio si vede nei registri
  if (!L || !Array.isArray(L.etf) || !L.etf.length) return;
  // v9.287 ogni Premium (opp_premium) riceve gli avvisi di tutti i segnali del giorno
  let PR = await rpc("opp_premium") as { utente: string; pref_push: boolean; fondatore: boolean }[] || [];
  if (SOLO_FONDATORE) PR = PR.filter((u) => u.fondatore);
  const E = L.etf;
  const U: Utente[] = PR.flatMap((p) => E.map((x) => ({ ...p, t: x.t })));
  if (!E.length) return;
  const n = ny(), h = oraRoma();
  // 1) avvisi del mattino (livelli nuovi della notte)
  if (h >= 8 && h < 21) for (const x of E) {
    const m = mattina(x);
    if (!m) continue;
    // il "concluso" del mattino ha la chiave dell'avviso di chiusura della sera prima: se e' gia' arrivato non si ripete
    for (const u of U.filter((y) => y.t == x.t)) if (await notifica(u, `opp-${m.k}-${x.t}-${L.al}`, m.titolo, m.corpo, x.t).catch(() => false)) esito.inviate++;
  }
  // 1b) v9.287 AVVISO DI CHIUSURA (16:05-20:00 New York, livelli di ieri): chiusura ufficiale del giorno
  if (n.feriale && n.min >= 16 * 60 + 5 && n.min < 20 * 60 && L.al < n.giorno) await chiusura(L, E, U, n.giorno, esito);
  // 2) seduta USA aperta (9:30-16:00 a New York) e livelli di ieri: si guarda il prezzo vero
  if (!n.feriale || n.min < 9 * 60 + 30 || n.min >= 16 * 60 || L.al >= n.giorno) return;
  const attivi = E.filter((x) => x.stato == "vicino" || x.stato == "posizione");
  const P = await vivi(attivi.map((x) => x.t));
  for (const x of attivi) {
    const p = P.get(x.t);
    if (!p || !(x.c > 0)) continue;
    const v = (p / x.c - 1) * 100, liv = x.stato == "vicino" ? x.pe : x.px;
    const prog = liv ? v / liv : 0;                                     // 0 = lontano, 1 = soglia raggiunta
    const tit = x.stato == "vicino" ? T_RIALZO(x.n) : T_CORSO(x.n);
    const ev: { k: string; titolo: string; corpo: string }[] = [];
    if (prog >= 0.5) ev.push({ k: "meta", titolo: tit, corpo: `Prezzo a metà strada dalla soglia. ${APRI}` });
    if (prog >= 1) ev.push({ k: "livello", titolo: tit, corpo: `Soglia raggiunta. ${APRI}` });
    if (prog >= 1 && n.min >= 15 * 60 + 50) ev.push({ k: "decisione", titolo: tit, corpo: `Soglia raggiunta, finestra di chiusura tra pochi minuti. ${APRI}` });
    for (const e of ev) for (const u of U.filter((y) => y.t == x.t))
      if (await notifica(u, `opp-${e.k}-${x.t}-${L.al}`, e.titolo, e.corpo, x.t).catch(() => false)) esito.inviate++;
  }
}

// ---------- v9.287 chiusura ufficiale del giorno (EODHD eod): null se non e' ancora pubblicata
async function chiusuraDi(t: string, giorno: string): Promise<number | null> {
  if (!EODHD) return null;
  try {
    const j = await (await fetch(`https://eodhd.com/api/eod/${t}.US?from=${giorno}&to=${giorno}&fmt=json&api_token=${EODHD}`)).json();
    const r = Array.isArray(j) ? j.find((x: { date?: string }) => x.date == giorno) : null;
    return r && +r.close > 0 ? +r.close : null;
  } catch (e) { console.error("[opportunita] eod", t, String(e).slice(0, 120)); return null; }
}
async function chiusura(L: { al: string; etf: Etf[] }, E: Etf[], U: Utente[], giorno: string, esito: Record<string, number>) {
  for (const x of E.filter((y) => y.stato == "vicino" || y.stato == "posizione")) {
    const chi = U.filter((y) => y.t == x.t);
    if (!chi.length || !(x.c > 0)) continue;
    const chiave = `opp-chiusura-${x.t}-${giorno}`;
    // tutti gli interessati hanno gia' l'avviso: non si chiama EODHD
    const gia = await rest("GET", `notifiche?select=utente&chiave=eq.${encodeURIComponent(chiave)}`).catch(() => []) as { utente: string }[];
    if ((gia || []).length >= chi.length) continue;
    const C = await chiusuraDi(x.t, giorno);
    if (C == null) continue;                                   // non ancora pubblicata: si riprova tra un minuto
    const v = (C / x.c - 1) * 100;
    let titolo: string, corpo: string;
    if (x.stato == "vicino") {
      titolo = T_RIALZO(x.n);
      corpo = v <= x.pe ? `Condizione verificata alla chiusura. ${APRI}` : `Condizione non verificata alla chiusura. ${APRI}`;
    } else if (v >= x.px) { titolo = T_FINE(x.n); corpo = `Uscita verificata alla chiusura. ${ESITO}`; }
    else { titolo = T_CORSO(x.n); corpo = "Uscita non raggiunta alla chiusura. Domattina la nuova soglia."; }
    for (const u of chi) if (await notifica(u, chiave, titolo, corpo, x.t).catch(() => false)) esito.inviate++;
  }
}

// ---------- prova: un avviso finto ma realistico su un indice a caso, solo ai sempre Premium
const PROVA = ["S&P 500", "Italia", "Germania", "Giappone", "Brasile", "India", "Spagna", "Messico"];
async function prova(esito: Record<string, number>) {
  const fond = await rest("GET", "profili?select=id&sempre_premium=is.true") as { id: string }[] || [];
  const nome = PROVA[Math.floor(Math.random() * PROVA.length)];
  const slot = new Date(Math.floor(Date.now() / 6e5) * 6e5).toISOString().slice(0, 16);
  for (const f of fond) {
    const u = { utente: f.id, t: "PROVA", pref_push: true, fondatore: true };
    if (await notifica(u, `opp-prova-${slot}`, `PROVA · ${T_RIALZO(nome)}`, `Soglia raggiunta. ${APRI} Questo è un avviso di prova.`, null, "prova")) esito.inviate++;
  }
}

Deno.serve(async (req) => {
  const esito: Record<string, number> = { inviate: 0 };
  try {
    if (new URL(req.url).searchParams.get("stato")) {      // v9.799 per la sorveglianza: i livelli si leggono? Solo data e quanti, niente invii
      const L = await livelli().catch(() => null);
      return Response.json({ ok: !!L, al: L?.al ?? null, segnali: L?.etf?.length ?? null });
    }
    if (!(await nostro(req))) return chiuso();      // v9.799 solo l'orologio del database
    const corpo = req.method == "POST" ? await req.json().catch(() => ({})) : {};
    if ((corpo as { prova?: boolean }).prova) { await prova(esito); return Response.json({ ...esito, prova: 1 }); }
    await giro(esito);
    return Response.json(esito);
  } catch (e) {
    console.error("[opportunita] errore", String(e).slice(0, 200));
    return Response.json({ ...esito, errore: String(e).slice(0, 200) }, { status: 500 });
  }
});

