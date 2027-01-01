// ---------- allerte (v9.203): ALERT DI PREZZO SULLA WATCHLIST, solo Premium ----------
// Parte ogni minuto (pg_cron + pg_net) e quando il grafico vede il prezzo toccare un alert. Per ogni allerta attiva di un utente ancora Premium
// (public.allerte_da_controllare: vuoto se l'interruttore privato.interruttori 'allerte' e' spento):
//   1) prezzo di adesso: flusso in tempo reale EODHD (lo stesso del grafico); per gli indici giro live o EODHD REST;
//   2) condizione: "sopra" prezzo >= livello, "sotto" prezzo <= livello, "var" variazione del giorno >= livello in %;
//   3) se scatta: l'allerta si spegne (una volta sola, con prezzo e ora), nasce la notifica della campanella,
//      parte l'email (Resend) e la notifica push sul telefono/PC (Web Push, chiavi VAPID generate qui la prima volta).
// MAI DOPPIONI: l'allerta si "prenota" spegnendola solo se e' ancora attiva; la notifica ha una chiave unica per utente.
// SEGRETI (mai nel codice): RESEND_API_KEY, EODHD_API_KEY nei secret delle Edge Functions.
// v9.204 EVENTI MACRO: 30 minuti prima di un dato ad alto impatto sulle valute della watchlist dell'utente
//   (/terminale/eventi.json, scritto dal sito) -> notifica nella campanella + push; niente email (anti-rumore).
//   Dalle 22 alle 7 (ora italiana) solo campanella, senza push. Prima solo il fondatore (SOLO_FONDATORE).
// v9.272 CONTI DELLE AZIENDE NELLA WATCHLIST (Ya, 06/12/2026): il giorno prima "Domani i conti di ..." con la stima;
//   all'uscita utile contro stima e sorpresa. Campanella + email + push (push solo 7-22). Vedi conti().
// PROVA: POST {"prova": true} manda una notifica di prova (campanella, email, push) agli utenti sempre Premium
//   (fondatore), al massimo una volta ogni 10 minuti. POST {"prova_conti": "AAPL"}: i due avvisi dei conti di quel
//   titolo, con i dati veri del suo file, agli utenti sempre Premium (al massimo una volta ogni 10 minuti).
import { chiuso, nostro } from "../_comune/giro.ts";   // v9.799 chi puo' far partire un giro
import webpush from "npm:web-push@3.6.7";

const URL_DB = Deno.env.get("SUPABASE_URL")!;
const CHIAVE_DB = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const EODHD = Deno.env.get("EODHD_API_KEY") || "";
const MITTENTE = "EdgeValor <info@edgevalor.com>";
const TERMINALE = "https://edgevalor.com/terminale/";
const LIVE = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/live/live.json";
const EVENTI = "https://edgevalor.com/terminale/eventi.json";
// v9.725 (31/12/2026) elenco azioni e grossi investitori si leggono dal SITO: nel ramo "azioni" non ci sono piu' e le mosse dei grandi investitori non
//   partivano. La parte Premium si apre con la chiave della pubblicazione (public.chiave_pubblicazione, solo service_role), come in allerte-mercato.
const AZ = "https://edgevalor.com/azioni/";
const UTILI = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/azioni/pubblico/utili/";      // v9.272
const SOLO_FONDATORE = false;                      // v9.206 aperto a tutti i Premium (ok di Ya, 04/12/2026)
const CONTI_SOLO_FONDATORE = false;                // v9.274 avvisi dei conti aperti a tutti i Premium (ok di Ya, 06/12/2026)
const H = { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" };

type Allerta = { id: number; utente: string; chiave: string; simbolo: string; nome: string; tipo: string; livello: number;
  creata: string; email: string; pref_email: boolean; pref_push: boolean };
type Prezzo = { p: number; prev: number | null; t: number };

async function rpc(nome: string, corpo: Record<string, unknown> = {}) {
  const r = await fetch(`${URL_DB}/rest/v1/rpc/${nome}`, { method: "POST", headers: H, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status} ${await r.text()}`);
  return r.status == 204 ? null : r.json();
}
async function rest(metodo: string, percorso: string, corpo?: unknown, prefer = "return=representation") {
  const r = await fetch(`${URL_DB}/rest/v1/${percorso}`, { method: metodo, headers: { ...H, Prefer: prefer },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${percorso}: HTTP ${r.status} ${await r.text()}`);
  return r.status == 204 || r.status == 201 && prefer.includes("minimal") ? null : r.json().catch(() => null);
}

// ---------- prezzi
// v8 (Ya, 05/12/2026: "il prezzo ha passato la linea e l'alert e' ancora li'") il prezzo di adesso si legge dallo STESSO
//   flusso in tempo reale che muove il grafico (WebSocket EODHD: cripto, cambi, azioni USA): il primo prezzo arriva in
//   meno di mezzo secondo. Prima si usava il prezzo "real-time" via REST, che e' la chiusura dell'ultimo minuto: restava
//   indietro fino a 1-2 minuti rispetto al grafico. REST (e giro live) restano per la chiusura di ieri degli alert sulla
//   variazione del giorno e per i simboli senza flusso (indici).
function flusso(s: string): [string, string] | null {
  const m = /^([A-Z]{6})\.FOREX$/.exec(s);
  if (m) return ["forex", m[1]];
  const c = /^([A-Z0-9]{2,10}-USD)\.CC$/.exec(s);
  if (c) return ["crypto", c[1]];
  const u = /^([A-Z]{1,6})\.US$/.exec(s);
  if (u) return ["us", u[1]];
  return null;
}
async function vivi(simboli: string[], attesa = 2500): Promise<Map<string, { p: number; t: number }>> {
  const out = new Map<string, { p: number; t: number }>();
  const per: Record<string, Record<string, string>> = {};
  for (const s of simboli) { const f = flusso(s); if (f) (per[f[0]] ||= {})[f[1]] = s; }
  if (!EODHD) return out;
  await Promise.all(Object.entries(per).map(([fl, mappa]) => new Promise<void>((fine) => {
    const quanti = Object.keys(mappa).length;
    let fatto = false, ws: WebSocket | null = null;
    const esci = () => { if (fatto) return; fatto = true; try { ws && ws.close(); } catch (_) { /* */ } fine(); };
    try {
      ws = new WebSocket(`wss://ws.eodhistoricaldata.com/ws/${fl}?api_token=${EODHD}`);
      ws.onopen = () => ws!.send(JSON.stringify({ action: "subscribe", symbols: Object.keys(mappa).join(",") }));
      ws.onmessage = (ev) => {
        let m: { s?: string; p?: number; a?: number; b?: number; t?: number; status_code?: number };
        try { m = JSON.parse(String(ev.data)); } catch (_) { return; }
        if (m.status_code && m.status_code != 200) return esci();
        const s = m.s && mappa[String(m.s).toUpperCase()];
        if (!s) return;
        const p = m.p != null ? +m.p : (m.a != null && m.b != null ? (+m.a + +m.b) / 2 : NaN);
        if (!(p > 0)) return;
        out.set(s, { p, t: Math.round((+(m.t || 0) || Date.now()) / 1000) });
        if (Object.values(mappa).every((x) => out.has(x))) esci();
      };
      ws.onerror = esci;
      ws.onclose = esci;
    } catch (_) { esci(); }
    setTimeout(esci, quanti > 10 ? attesa + 1000 : attesa);
  })));
  return out;
}
// prezzi(simboli, conIeri): conIeri = simboli che hanno un alert sulla variazione del giorno (serve la chiusura di ieri)
async function prezzi(simboli: string[], conIeri: Set<string>): Promise<Map<string, Prezzo>> {
  const out = new Map<string, Prezzo>();
  const V = await vivi(simboli).catch(() => new Map<string, { p: number; t: number }>());
  const servono = simboli.filter((s) => !V.has(s) || conIeri.has(s));
  if (servono.length) {
    try {
      const j = await (await fetch(LIVE + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } })).json();
      for (const [s, v] of Object.entries((j && j.graf) || {})) {
        const x = v as { p?: number; prev?: number; t?: number };
        if (x && x.p && x.p > 0 && servono.includes(s)) out.set(s, { p: x.p, prev: x.prev || null, t: x.t || 0 });
      }
    } catch (_) { /* live non letto: si usa solo EODHD */ }
    const manca = servono.filter((s) => !out.has(s) || Date.now() / 1000 - out.get(s)!.t > 20 * 60);   // il giro live vale solo se ha meno di 20 minuti
    for (let i = 0; EODHD && i < manca.length; i += 20) {     // EODHD REST: fino a 20 simboli per richiesta
      const g = manca.slice(i, i + 20);
      try {
        const u = `https://eodhd.com/api/real-time/${encodeURIComponent(g[0])}?api_token=${EODHD}&fmt=json` +
          (g.length > 1 ? "&s=" + g.slice(1).map(encodeURIComponent).join(",") : "");
        const j = await (await fetch(u)).json();
        for (const x of Array.isArray(j) ? j : [j]) {
          const p = Number(x && x.close), prev = Number(x && x.previousClose), t = Number(x && x.timestamp);
          if (x && x.code && p > 0) out.set(String(x.code), { p, prev: prev > 0 ? prev : null, t: t > 0 ? t : Date.now() / 1000 });
        }
      } catch (e) { console.error("[allerte] EODHD", String(e).slice(0, 120)); }
    }
  }
  // il prezzo del flusso in tempo reale vince; la chiusura di ieri resta quella letta sopra
  for (const [s, v] of V) out.set(s, { p: v.p, prev: out.get(s)?.prev ?? null, t: v.t });
  return out;
}

// ---------- testi (italiano, numeri con la virgola)
const num = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 6 });
const ora = (t: number) => new Date(t * 1000).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const giorno = (d: string) => new Date(d).toLocaleDateString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit" });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
function testo(a: Allerta, x: Prezzo, v: number | null) {
  const titolo = a.tipo == "sopra" ? `${a.nome} sopra ${num(a.livello)}` : a.tipo == "sotto" ? `${a.nome} sotto ${num(a.livello)}`
    : `${a.nome} ${v! >= 0 ? "+" : "−"}${Math.abs(v!).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% oggi`;   // v7: due decimali (era "3,2742%")
  const corpo = `Prezzo ${num(x.p)} alle ${ora(x.t)} (ora italiana). Alert creato il ${giorno(a.creata)}.`;
  return { titolo, corpo };
}

// ---------- canali
async function email(a: { email: string }, titolo: string, corpo: string, chiave: string, tipo = "") {
  if (!RESEND || !a.email) return false;
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#040b1a;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#040b1a;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#0b1a36;border:1px solid #1f3560;border-radius:14px">
<tr><td style="padding:22px 24px 6px;font-size:13px;font-weight:800;letter-spacing:.5px;color:#2ec4b6">EDGEVALOR · ALERT</td></tr>
<tr><td style="padding:6px 24px 4px"><h1 style="margin:0 0 10px;font-size:20px;color:#f1f5fb">${esc(titolo)}</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#d6e0ee">${esc(corpo)}</p>
<a href="${TERMINALE}" style="display:inline-block;background:#2ec4b6;color:#04211e;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px;text-decoration:none">Apri il terminale</a></td></tr>
<tr><td style="padding:18px 24px 22px;font-size:12px;color:#7d8ba5">${tipo == "evento" ? "Ricevi questa email perché segui questo titolo nella tua watchlist." : "Ricevi questa email perché hai creato questo alert."} Scegli quali avvisi ricevere dalla campanella, in alto nel terminale.</td></tr>
</table></td></tr></table></body></html>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json", "Idempotency-Key": chiave },
    body: JSON.stringify({ from: MITTENTE, to: [a.email], reply_to: "info@edgevalor.com", subject: titolo, html,
      text: `${titolo}\n\n${corpo}\n\nApri il terminale: ${TERMINALE}` }) });
  if (!r.ok) console.error("[allerte] Resend HTTP", r.status);      // mai l'indirizzo nei log
  return r.ok;
}
let VAPID_OK = false;
async function vapid() {
  if (VAPID_OK) return true;
  let k = await rpc("allerte_vapid") as { pubblica: string; privata: string } | null;
  if (!k) {                                          // prima volta: chiavi generate qui e salvate solo nel database
    const g = webpush.generateVAPIDKeys();
    await rpc("allerte_vapid_salva", { p_pubblica: g.publicKey, p_privata: g.privateKey });
    k = await rpc("allerte_vapid") as { pubblica: string; privata: string };
  }
  webpush.setVapidDetails("mailto:info@edgevalor.com", k!.pubblica, k!.privata);
  return VAPID_OK = true;
}
async function push(utente: string, titolo: string, corpo: string, tag: string) {
  await vapid();
  const iscr = await rpc("allerte_push_di", { p_utente: utente }) as { endpoint: string; p256dh: string; auth: string }[] || [];
  if (!iscr.length) return false;
  // v9 numero degli avvisi non letti degli ultimi 7 giorni: diventa il numerino sull'icona dell'app
  const dal = new Date(Date.now() - 7 * 864e5).toISOString();
  const n = ((await rest("GET", `notifiche?select=id&utente=eq.${utente}&letta=is.false&creata=gte.${dal}&limit=99`).catch(() => [])) as unknown[] || []).length;
  let ok = 0;
  for (const s of iscr) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ titolo, corpo, url: TERMINALE, tag, n }), { TTL: 6 * 3600 });
      ok++;
    } catch (e) {
      const c = (e as { statusCode?: number }).statusCode;
      await rpc("allerte_push_errore", { p_endpoint: s.endpoint, p_togli: c == 404 || c == 410 }).catch(() => {});
    }
  }
  return ok > 0;
}
// v9.213 messaggio sul Telegram collegato dall'utente (funzione "telegram"; rpc telegram_chat_di rispetta la preferenza)
const TG = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
async function telegram(utente: string, titolo: string, corpo: string) {
  if (!TG) return false;
  const chat = await rpc("telegram_chat_di", { p_utente: utente }) as number | null;
  if (!chat) return false;
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `🔔 ${titolo}\n${corpo}\n\n${TERMINALE}`, disable_web_page_preview: true }) });
  if (r.status == 403) await rpc("telegram_togli_chat", { p_chat: chat }).catch(() => {});   // l'utente ha bloccato il bot
  return r.ok;
}
// notifica nella campanella + email + push. Restituisce false se la notifica c'era gia' (doppione)
async function notifica(utente: string, tipo: string, chiave: string, titolo: string, corpo: string, asset: string | null,
                        canali: { email?: string; pe: boolean; pp: boolean }) {
  const r = await rest("POST", "notifiche?on_conflict=utente,chiave",
    { utente, tipo, chiave, titolo, testo: corpo, asset, link: TERMINALE }, "return=representation,resolution=ignore-duplicates") as { id: number }[];
  if (!r || !r.length) return false;
  const id = r[0].id, agg: Record<string, string> = {};
  if (canali.pe && canali.email && await email({ email: canali.email }, titolo, corpo, chiave, tipo).catch(() => false)) agg.email_inviata = new Date().toISOString();
  if (canali.pp && await push(utente, titolo, corpo, chiave).catch((e) => { console.error("[allerte] push", String(e).slice(0, 120)); return false; }))
    agg.push_inviata = new Date().toISOString();
  if (Object.keys(agg).length) await rest("PATCH", `notifiche?id=eq.${id}`, agg, "return=minimal").catch(() => {});
  // v9.213 TELEGRAM dell'utente (se l'ha collegato e non l'ha spento): stesso testo, mai bloccante
  await telegram(utente, titolo, corpo).catch((e) => console.error("[allerte] telegram", String(e).slice(0, 100)));
  return true;
}

// ---------- v9.204 eventi macro "tra 30 minuti"
const NOME_CHIAVE: Record<string, string> = { GOLD: "Oro", SILVER: "Argento", SP500: "S&P 500", NASDAQ: "Nasdaq 100", DOW: "Dow Jones",
  BTC: "Bitcoin", ETH: "Ether", NIKKEI: "Nikkei 225", WTI: "Petrolio WTI", RUSSELL: "Russell 2000" };
const VALUTA_DI: Record<string, string> = { GOLD: "USD", SILVER: "USD", SP500: "USD", NASDAQ: "USD", DOW: "USD", RUSSELL: "USD",
  BTC: "USD", ETH: "USD", WTI: "USD", NIKKEI: "JPY" };
const VALUTE = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"];
// valute toccate dalla watchlist: coppie forex (entrambe le valute), mercati del COT (valuta o mercato in dollari)
function esposizione(lista: { fx?: string[]; me?: string[] }) {
  const m = new Map<string, string[]>();
  const add = (v: string, nome: string) => { if (!m.has(v)) m.set(v, []); if (!m.get(v)!.includes(nome)) m.get(v)!.push(nome); };
  for (const p of lista.fx || []) if (p.length == 6) { const n = p.slice(0, 3) + "/" + p.slice(3); add(p.slice(0, 3), n); add(p.slice(3), n); }
  for (const k of lista.me || []) { if (VALUTE.includes(k)) add(k, k); else if (VALUTA_DI[k]) add(VALUTA_DI[k], NOME_CHIAVE[k] || k); }
  return m;
}
async function eventi(esito: { eventi: number }) {
  let ev: { id: string; nome: string; valuta: string; utc: string; impatto: string }[] = [];
  try { ev = ((await (await fetch(EVENTI + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } })).json()).eventi) || []; } catch (_) { return; }
  const ora = Date.now();
  const vicini = ev.filter((e) => e.impatto == "high" && Date.parse(e.utc.replace("Z", ":00Z")) - ora > 0 && Date.parse(e.utc.replace("Z", ":00Z")) - ora <= 35 * 60000);
  if (!vicini.length) return;
  const U = await utenti();
  const notte = oraRoma() >= 22 || oraRoma() < 7;
  for (const e of vicini) {
    const quando = new Date(Date.parse(e.utc.replace("Z", ":00Z"))).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
    for (const u of U) {
      const quali = esposizione(u.lista || {}).get(e.valuta);
      if (!quali || !quali.length) continue;
      const fatto = await notifica(u.utente, "evento", "ev-" + e.id, `Tra 30 minuti: ${e.nome}`,
        `Alle ${quando} (ora italiana). Nella tua lista: ${quali.slice(0, 4).join(", ")}.`, e.valuta, { pe: false, pp: u.pref_push && !notte })
        .catch(() => false);
      if (fatto) esito.eventi++;
    }
  }
}

const daB64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function azFile<T>(nome: string): Promise<T | null> {
  const r = await fetch(AZ + nome + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status}`);
  let o = await r.json();
  if (o && o.__p) {
    const k = await rpc("chiave_pubblicazione", { pub: o.__p.id }) as string | null;
    if (!k) throw new Error(`${nome}: chiave della pubblicazione non trovata`);
    const K = await crypto.subtle.importKey("raw", daB64(k.replace(/\s+/g, "")), "AES-GCM", false, ["decrypt"]);
    const z = await crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(o.__p.iv) }, K, daB64(o.__p.c));
    o = JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).text());
  }
  return o as T;
}

// ---------- v9.206 utenti per eventi e mosse (solo fondatore finche' SOLO_FONDATORE)
type Utente = { utente: string; pref_push: boolean; lista: { fx?: string[]; me?: string[]; az?: string[] } };
async function utenti(): Promise<Utente[]> {
  let U = await rpc("allerte_utenti_eventi") as Utente[] || [];
  if (SOLO_FONDATORE) {
    const f = new Set((await rest("GET", "profili?select=id&sempre_premium=is.true") as { id: string }[] || []).map((x) => x.id));
    U = U.filter((u) => f.has(u.utente));
  }
  return U;
}
const oraRoma = () => +new Date().toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false });
// ---------- v9.206 mosse dei grandi investitori sulle azioni della lista
async function mosse(esito: { mosse: number }) {
  let inv: { id: string; chi: string; mosse?: { d: string; form: string; t: string | null; quota?: number; tipo?: string; nome: string }[] }[] = [];
  if (new Date().getMinutes() % 10) return;            // v9.725 un giro ogni 10 minuti: il file cambia poche volte al giorno
  inv = (await azFile<{ investitori?: typeof inv }>("miliardari.json"))?.investitori || [];
  const dal = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const nuove = inv.flatMap((i) => (i.mosse || []).filter((m) => m.t && m.d >= dal).map((m) => ({ ...m, chi: i.chi, id: i.id })));
  if (!nuove.length) return;
  const U = (await utenti()).filter((u) => (u.lista?.az || []).length);
  const notte = oraRoma() >= 22 || oraRoma() < 7;
  for (const m of nuove) {
    // nome leggibile: "VERISIGN, INC." -> "Verisign (VRSN)"
    const nome = m.nome.replace(/[,.]?\s+(INC|CORP|CORPORATION|CO|LTD|PLC|S\.P\.A|SPA|N\.V|SA|AG|HOLDINGS?)\.?$/i, "")
      .toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) + ` (${m.t})`;
    const titolo = m.tipo == "acquisto" ? `${m.chi} compra azioni ${nome}` : m.tipo == "vendita" ? `${m.chi} vende azioni ${nome}`
      : `${m.chi}: quota del ${String(m.quota ?? "").replace(".", ",")}% in ${nome}`;
    for (const u of U) {
      if (!(u.lista.az || []).includes(m.t!)) continue;
      const fatto = await notifica(u.utente, "evento", `mo-${m.id}-${m.t}-${m.d}-${m.form}`.slice(0, 120), titolo,
        `Deposito alla SEC (${m.form.replace("SCHEDULE ", "")}) del ${m.d.split("-").reverse().join("/")}.`, m.t, { pe: false, pp: u.pref_push && !notte })
        .catch(() => false);
      if (fatto) esito.mosse++;
    }
  }
}

// ---------- v9.272 CONTI DELLE AZIENDE NELLA WATCHLIST (file utili/<TICKER>.json del ramo azioni: EODHD, stima ed effettivo)
//   - il giorno prima dei conti (fra le 8 e le 22 ora italiana): "Domani i conti di ..." con la stima degli analisti;
//   - all'uscita (effettivo nel file, conti di oggi o di ieri): utile per azione contro stima e sorpresa in %.
//   Campanella + email + push (push solo fra le 7 e le 22; di notte resta il riepilogo delle 7:00). Mai doppioni: chiave
//   unica "conti-<TICKER>-<data>". Un giro l'ora (minuto < 5): i file cambiano con i 3 giri giornalieri delle azioni.
//   Preferenza: notifiche_pref.eventi.conti = false spegne questi avvisi (rpc allerte_utenti_conti).
type UtenteConti = { utente: string; email: string; pref_email: boolean; pref_push: boolean; az: string[] };
type Uscita = { d: string; per?: string; st: number | null; ef: number | null; sorp?: number | null; quando?: string };
const eps = (v: number) => v.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const QUANDO: Record<string, string> = { prima: "Prima dell'apertura di borsa.", dopo: "Dopo la chiusura di borsa." };
const dataRoma = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
let NOMI: Record<string, string> | null = null;
async function nomeAz(t: string) {
  if (!NOMI) {
    NOMI = {};
    try { for (const x of (await azFile<{ titoli?: { t: string; n: string }[] }>("indice.json"))?.titoli || []) NOMI[x.t] = x.n; }
    catch (e) { console.error("[allerte] nomi aziende", String(e).slice(0, 120)); }       // resta il ticker
  }
  const n = (NOMI[t] || t).replace(/[,.]?\s+(Inc|Corp|Corporation|Co|Ltd|plc|PLC|S\.p\.A|SpA|N\.V|SA|S\.A|AG|SE|Holdings?)\.?$/, "");
  return n == t ? t : `${n} (${t})`;
}
function avvisiConti(t: string, x: { u?: Uscita[]; p?: Uscita | null }, nome: string, oggi: string, ieri: string, domani: string, prova = false) {
  const out: { chiave: string; titolo: string; corpo: string }[] = [];
  const u0 = (x.u || [])[0];
  if (u0 && u0.ef != null && (prova || u0.d == oggi || u0.d == ieri)) {
    const s = u0.sorp;
    const giud = s == null ? "conti pubblicati" : s > 0 ? "utile sopra le attese" : s < 0 ? "utile sotto le attese" : "utile in linea con le attese";
    out.push({ chiave: `conti-${t}-${u0.d}`, titolo: `${nome}: ${giud}`,
      corpo: `Utile per azione ${eps(u0.ef)}${u0.st != null ? ` contro una stima di ${eps(u0.st)}` : ""}` +
        `${s != null ? ` (${s > 0 ? "+" : s < 0 ? "−" : ""}${Math.abs(s).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%)` : ""}. Conti del ${giorno(u0.d)}.` });
  }
  const p = x.p;
  if (p && (prova || p.d == domani)) {
    out.push({ chiave: `conti-pre-${t}-${p.d}`, titolo: prova ? `Prossimi conti di ${nome}: ${giorno(p.d)}` : `Domani i conti di ${nome}`,
      corpo: `${QUANDO[p.quando || ""] ? QUANDO[p.quando || ""] + " " : ""}${p.st != null ? `Stima degli analisti: ${eps(p.st)} di utile per azione.` : "Stima degli analisti non disponibile."}` });
  }
  return out;
}
async function utiliDi(t: string) {
  try { const r = await fetch(UTILI + encodeURIComponent(t.replace("^", "_")) + ".json?t=" + Date.now()); return r.ok ? await r.json() : null; }
  catch (_) { return null; }
}
async function conti(esito: { conti: number }) {
  const min = +new Date().toLocaleString("en-GB", { timeZone: "Europe/Rome", minute: "2-digit" });
  if (min >= 5) return;
  let U = await rpc("allerte_utenti_conti") as UtenteConti[] || [];
  if (CONTI_SOLO_FONDATORE) {
    const f = new Set((await rest("GET", "profili?select=id&sempre_premium=is.true") as { id: string }[] || []).map((x) => x.id));
    U = U.filter((u) => f.has(u.utente));
  }
  if (!U.length) return;
  const h = oraRoma(), notte = h >= 22 || h < 7, ora = Date.now();
  const oggi = dataRoma(ora), ieri = dataRoma(ora - 864e5), domani = dataRoma(ora + 864e5);
  const tick = [...new Set(U.flatMap((u) => u.az || []))].slice(0, 500);
  const ev: Record<string, { chiave: string; titolo: string; corpo: string }[]> = {};
  for (let i = 0; i < tick.length; i += 10) {
    await Promise.all(tick.slice(i, i + 10).map(async (t) => {
      const x = await utiliDi(t);
      if (!x) return;
      const L = avvisiConti(t, x, t, oggi, ieri, domani).filter((e) => !e.chiave.startsWith("conti-pre-") || (h >= 8 && h < 22));
      if (L.length) ev[t] = avvisiConti(t, x, await nomeAz(t), oggi, ieri, domani).filter((e) => L.some((y) => y.chiave == e.chiave));
    }));
  }
  for (const u of U) for (const t of u.az || []) for (const e of ev[t] || []) {
    const fatto = await notifica(u.utente, "evento", e.chiave, e.titolo, e.corpo, t, { email: u.email, pe: u.pref_email, pp: u.pref_push && !notte })
      .catch(() => false);
    if (fatto) esito.conti++;
  }
}
// ---------- v9.206 riepilogo delle 7:00: una notifica push con gli avvisi arrivati di notte senza suono
async function riepilogo(esito: { riepilogo: number }) {
  const ora = new Date(), h = oraRoma(), m = +ora.toLocaleString("en-GB", { timeZone: "Europe/Rome", minute: "2-digit" });
  if (h != 7 || m >= 10) return;                       // il giro delle 7:00-7:09 (pg_cron ogni 5 minuti)
  const giorno = ora.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const dal = new Date(Date.now() - 10 * 3600e3).toISOString();
  for (const u of await utenti()) {
    const n = await rest("GET", `notifiche?select=titolo&utente=eq.${u.utente}&letta=is.false&push_inviata=is.null&tipo=neq.prova&creata=gte.${dal}&order=creata.desc&limit=5`) as { titolo: string }[] || [];
    if (!n.length || !u.pref_push) continue;
    const fatto = await notifica(u.utente, "evento", "riepilogo-" + giorno, n.length == 1 ? "1 avviso arrivato stanotte" : `${n.length} avvisi arrivati stanotte`,
      n.map((x) => x.titolo).slice(0, 3).join(" · "), null, { pe: false, pp: true }).catch(() => false);
    if (fatto) esito.riepilogo++;
  }
}

let ultimoDaFuori = 0;   // v9.799
Deno.serve(async (req) => {
  const esito = { controllate: 0, scattate: 0, errori: 0, eventi: 0, mosse: 0, conti: 0, riepilogo: 0, prova: false };
  try {
    const corpo = req.method == "POST" ? await req.json().catch(() => ({})) : {};
    // v9.799 da fuori resta aperto solo {"veloce": true}, chiesto dal grafico quando il prezzo tocca un alert: controlla gli alert di prezzo e basta
    if (!(corpo as { veloce?: boolean }).veloce || (corpo as { prova?: boolean }).prova || (corpo as { prova_conti?: string }).prova_conti) {
      if (!(await nostro(req))) return chiuso();
    } else if (!req.headers.get("x-eb-giro")) {          // chiesto da un grafico: al massimo uno ogni 8 secondi, l'orologio ne fa comunque uno ogni 20
      if (Date.now() - ultimoDaFuori < 8000) return Response.json({ ...esito, nota: "appena controllato" });
      ultimoDaFuori = Date.now();
    }
    if ((corpo as { prova?: boolean }).prova) {      // prova dei canali per gli utenti sempre Premium
      esito.prova = true;
      const fond = await rest("GET", "profili?select=id&sempre_premium=is.true") as { id: string }[] || [];
      const slot = new Date(Math.floor(Date.now() / 6e5) * 6e5).toISOString();
      for (const f of fond) {
        const em = await (await fetch(`${URL_DB}/auth/v1/admin/users/${f.id}`, { headers: H })).json().catch(() => ({}));
        if (await notifica(f.id, "prova", "prova-" + slot, "Notifiche EdgeValor attive", "Questa è una prova: gli alert arriveranno così.",
          null, { email: (em as { email?: string }).email, pe: true, pp: true })) esito.scattate++;
      }
      return Response.json(esito);
    }
    // v9.272 PROVA DEGLI AVVISI DEI CONTI: {"prova_conti": "AAPL"} -> i due avvisi con i dati veri del file, ai sempre Premium
    const pc = String((corpo as { prova_conti?: string }).prova_conti || "").toUpperCase().replace(/[^A-Z0-9.^-]/g, "").slice(0, 15);
    if (pc) {
      esito.prova = true;
      const x = await utiliDi(pc);
      if (!x) return Response.json({ ...esito, errore: "file utili non trovato" }, { status: 404 });
      const fond = await rest("GET", "profili?select=id&sempre_premium=is.true") as { id: string }[] || [];
      const slot = new Date(Math.floor(Date.now() / 6e5) * 6e5).toISOString().slice(0, 16);
      const L = avvisiConti(pc, x, await nomeAz(pc), "", "", "", true);
      for (const f of fond) {
        const em = await (await fetch(`${URL_DB}/auth/v1/admin/users/${f.id}`, { headers: H })).json().catch(() => ({}));
        for (const e of L) if (await notifica(f.id, "prova", `prova-${e.chiave}-${slot}`, e.titolo, e.corpo, pc,
          { email: (em as { email?: string }).email, pe: true, pp: true })) esito.conti++;
      }
      return Response.json(esito);
    }
    // {"veloce": true} = controllo chiesto dal grafico quando il prezzo tocca un alert: solo gli alert di prezzo
    if (!(corpo as { veloce?: boolean }).veloce) {
      await eventi(esito).catch((e) => console.error("[allerte] eventi", String(e).slice(0, 160)));
      await mosse(esito).catch((e) => console.error("[allerte] mosse", String(e).slice(0, 160)));
      await conti(esito).catch((e) => console.error("[allerte] conti", String(e).slice(0, 160)));
      await riepilogo(esito).catch((e) => console.error("[allerte] riepilogo", String(e).slice(0, 160)));
    }
    const A = await rpc("allerte_da_controllare") as Allerta[] || [];
    esito.controllate = A.length;
    if (!A.length) return Response.json(esito);
    const P = await prezzi([...new Set(A.map((a) => a.simbolo))], new Set(A.filter((a) => a.tipo == "var").map((a) => a.simbolo)));
    for (const a of A) {
      try {
        const x = P.get(a.simbolo);
        if (!x) continue;
        const v = x.prev ? (x.p / x.prev - 1) * 100 : null;
        const scatta = a.tipo == "sopra" ? x.p >= a.livello : a.tipo == "sotto" ? x.p <= a.livello : v != null && Math.abs(v) >= a.livello;
        if (!scatta) continue;
        // prenotazione: si spegne solo se ancora attiva (due giri insieme non mandano due avvisi)
        const pres = await rest("PATCH", `allerte?id=eq.${a.id}&attiva=is.true`,
          { attiva: false, scattata: new Date().toISOString(), valore: x.p }) as unknown[];
        if (!pres || !pres.length) continue;
        const t = testo(a, x, v);
        await notifica(a.utente, "allerta", "allerta-" + a.id, t.titolo, t.corpo, a.chiave, { email: a.email, pe: a.pref_email, pp: a.pref_push });
        esito.scattate++;
      } catch (e) { esito.errori++; console.error("[allerte] allerta", a.id, String(e).slice(0, 160)); }
    }
    return Response.json(esito);
  } catch (e) {
    console.error("[allerte] errore", String(e).slice(0, 200));
    return Response.json({ ...esito, errore: String(e).slice(0, 200) }, { status: 500 });
  }
});

