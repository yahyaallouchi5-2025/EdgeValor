// ---------- prezzi-ws (v9.165, Ya 02/12/2026: "a fianco del Bitcoin il prezzo che fluttua") ----------
// PONTE tra il WebSocket di EODHD (prezzi in tempo reale) e il terminale. La chiave EODHD non va mai nel browser:
// sta SOLO nei Secrets delle Edge Functions (EODHD_API_KEY, inserita da Ya a mano).
// Il terminale apre: wss://<progetto>.supabase.co/functions/v1/prezzi-ws?s=EURUSD.FOREX,BTC-USD.CC&token=<accesso>
//   1) v9.174 (Ya 03/12/2026, OK di EODHD dalla chat assistenza): ammessi il FONDATORE e chi ha PREMIUM: abbonati e,
//      per decisione di Ya dell'1/1/2027 ("premium significa tutto"), i 7 giorni di prova. Con l'INTERRUTTORE privato.interruttori 'prezzi_live_abbonati' acceso.
//      Per spegnere tutto in un attimo: update privato.interruttori set acceso=false where nome='prezzi_live_abbonati'
//      (resta solo il fondatore). Decide la funzione SQL public.prezzi_live_ammesso(uid, mail).
//   2) v9.165 "s" puo' essere UNA lista separata da virgole (al massimo MAX simboli): una sola connessione verso EODHD
//      per flusso (forex / crypto / us) con tutti i simboli di quel flusso (limite EODHD: 50 simboli per chiave);
//      con un solo simbolo funziona come prima (grafico);
//   3) al terminale arriva al massimo un prezzo ogni PAUSA_MS per simbolo: {s, p, t} (p = medio bid/ask per il forex).
//   4) v9.176 CANDELE ORARIE RECENTI (GET ?ore=<simbolo>&token=<accesso>): i file orari del terminale arrivano una volta
//      per notte; senza le ore del giorno la candela in corso su H1/H4 le univa tutte (candela lunghissima).
//      Risponde {b:[[ts secondi, o, h, l, c]]} delle ultime 96 ore dall'API intraday di EODHD. Stessi ammessi.
//      v9.195 (Ya 04/12/2026: "il prezzo si muove senza la candela corrente") l'intraday a 1 ora di EODHD arriva con
//      ore di ritardo (BTC fermo alle 03:00 UTC alle 16:00): le ore che mancano si COSTRUISCONO dalle barre a 5 minuti
//      (poi a 1 minuto se servono), raggruppate per ora. "f" nella risposta dice da dove arriva l'ultima ora.
//      v9.212 poi le ore registrate ogni 2 minuti dal prezzo di adesso (funzione registra-ore): f = "live".
// Le Edge Functions hanno un tempo massimo di vita: quando la connessione cade il terminale si ricollega da solo.
// CONTROLLO DI SALUTE (GET senza WebSocket): {ok, chiave} dice solo se la chiave c'e'. Con ?prova=forex|crypto|us
//   (simbolo fisso EURUSD, BTC-USD, SPY) oppure ?prova=1&s=<simbolo del terminale, es. XAUUSD.FOREX> il ponte prova
//   EODHD per 12 secondi e dice SOLO se e' arrivato un prezzo, mai quale. Dall'1/1/2027 le prove chiedono l'accesso
//   (stessi ammessi): prima rispondevano a chiunque, con il prezzo dentro, e consumavano l'abbonamento dati.
// Mai chiavi o token nei log.
// v9.667 IL CODICE DI ACCESSO NON STA PIU' NEGLI INDIRIZZI (restava nei registri del server):
//   - ?ore=<simbolo>: il codice arriva nell'intestazione Authorization;
//   - prezzi in tempo reale: il browser non permette intestazioni su un WebSocket, quindi il terminale chiede prima
//     un BIGLIETTO (GET ?biglietto=1 con Authorization -> {b, dura}) e apre il WebSocket con ?s=...&b=<biglietto>.
//     Il biglietto vale DURATA secondi, e' firmato dal server (HMAC) e non contiene dati dell'utente: letto dopo, non serve.
//   "?token=" resta valido per i terminali aperti con una versione precedente.
const URL_DB = Deno.env.get("SUPABASE_URL")!;
const CHIAVE_DB = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const EODHD = (Deno.env.get("EODHD_API_KEY") || "").trim();
const PAUSA_MS = 500;
const MAX = 40;                                  // simboli per connessione (sotto il limite EODHD di 50)
const PROVA: Record<string, string> = { forex: "EURUSD", crypto: "BTC-USD", us: "SPY" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type" };

// v9.667 codice di accesso: dall'intestazione Authorization, altrimenti dal vecchio "?token="
function accesso(req: Request, q: URLSearchParams): string {
  const h = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  return h || String(q.get("token") || "");
}

// v9.667 biglietto a tempo: "<scadenza in secondi>.<casuale>.<firma>"
const DURATA = 30;
let chiaveFirma: Promise<CryptoKey> | null = null;
const firmaKey = () => chiaveFirma ||= crypto.subtle.importKey("raw", new TextEncoder().encode("prezzi-ws:" + CHIAVE_DB),
  { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function firma(testo: string): Promise<string> {
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", await firmaKey(), new TextEncoder().encode(testo))));
}
async function nuovoBiglietto(): Promise<string> {
  const corpo = (Math.floor(Date.now() / 1000) + DURATA) + "." + b64(crypto.getRandomValues(new Uint8Array(6)));
  return corpo + "." + await firma(corpo);
}
async function bigliettoValido(b: string): Promise<boolean> {
  const p = b.split("."), ora = Date.now() / 1000, scade = +p[0];
  if (p.length != 3 || !(scade > ora) || scade > ora + DURATA + 5) return false;
  const attesa = await firma(p[0] + "." + p[1]);
  if (attesa.length != p[2].length) return false;
  let d = 0;                                                      // confronto senza uscite anticipate
  for (let i = 0; i < attesa.length; i++) d |= attesa.charCodeAt(i) ^ p[2].charCodeAt(i);
  return d === 0;
}

// simbolo del terminale -> [flusso EODHD, simbolo EODHD]
function flusso(s: string): [string, string] | null {
  const m = /^([A-Z]{6})\.FOREX$/.exec(s);
  if (m) return ["forex", m[1]];
  const c = /^([A-Z0-9]{2,10}-USD)\.CC$/.exec(s);
  if (c) return ["crypto", c[1]];
  const u = /^([A-Z]{1,6})\.US$/.exec(s);
  if (u) return ["us", u[1]];
  return null;
}

// v9.174 fondatore o Premium, prova compresa (interruttore acceso)
async function ammesso(token: string): Promise<boolean> {
  if (!token) return false;
  const r = await fetch(`${URL_DB}/auth/v1/user`, { headers: { apikey: CHIAVE_DB, Authorization: `Bearer ${token}` } });
  if (!r.ok) return false;
  const u = await r.json();
  if (!u || !u.id) return false;
  const a = await fetch(`${URL_DB}/rest/v1/rpc/prezzi_live_ammesso`, { method: "POST",
    headers: { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" },
    body: JSON.stringify({ uid: u.id, mail: u.email || "" }) });
  if (!a.ok) return false;
  return (await a.json()) === true;
}

// barre intraday EODHD [[ts, o, h, l, c]] dall'istante "da" (secondi)
async function barre(sim: string, intervallo: string, da: number): Promise<number[][]> {
  const r = await fetch(`https://eodhd.com/api/intraday/${sim}?interval=${intervallo}&from=${da}&fmt=json&api_token=${EODHD}`);
  if (!r.ok) throw new Error("EODHD " + r.status);
  const js = await r.json().catch(() => []);
  return (Array.isArray(js) ? js : []).map((x: any) => [+x.timestamp, +x.open, +x.high, +x.low, +x.close])
    .filter((x: number[]) => x.every((v) => isFinite(v)) && x[4] > 0);
}

// v9.195 barre brevi (5m / 1m) raggruppate per ora: apertura della prima, massimo, minimo, chiusura dell'ultima
function perOra(b: number[][]): number[][] {
  const ore = new Map<number, number[]>();
  for (const [t, o, h, l, c] of b.sort((x, y) => x[0] - y[0])) {
    const k = Math.floor(t / 3600) * 3600, x = ore.get(k);
    if (!x) ore.set(k, [k, o, h, l, c]);
    else { x[2] = Math.max(x[2], h); x[3] = Math.min(x[3], l); x[4] = c; }
  }
  return [...ore.values()];
}

// v9.176 ultime 96 ore di candele orarie da EODHD (intraday 1h) + v9.195 ore mancanti dalle barre a 5 e 1 minuto
async function oreRecenti(sim: string): Promise<Response> {
  if (!/^([A-Z]{6}\.FOREX|[A-Z0-9]{2,10}-USD\.CC|[A-Z.\-]{1,10}\.US|[A-Z0-9]{1,8}\.INDX)$/.test(sim))
    return Response.json({ errore: "simbolo non valido" }, { status: 400, headers: CORS });
  const ora = Math.floor(Date.now() / 1000), da = ora - 96 * 3600;
  let b = await barre(sim, "1h", da);
  let f = "1h";
  for (const iv of ["5m", "1m"]) {
    const ult = b.length ? b[b.length - 1][0] : da;
    if (ora - ult < 2 * 3600) break;                              // aggiornate: l'ultima ora c'e'
    try {
      const corte = perOra(await barre(sim, iv, ult));          // dall'ultima ora (compresa) a oggi
      if (corte.length && corte[corte.length - 1][0] > ult) {
        b = b.filter((x) => x[0] < corte[0][0]).concat(corte);
        f = iv;
      }
    } catch (_) { /* resta quello che c'e' */ }
  }
  // v9.212 ORE REGISTRATE DAL PREZZO DI ADESSO (funzione registra-ore, privato.candele_live): per le ore dopo
  //   l'ultima candela di EODHD. Le candele di EODHD, quando arrivano, hanno sempre la precedenza.
  try {
    const ult = b.length ? b[b.length - 1][0] : da;
    const r = await fetch(`${URL_DB}/rest/v1/rpc/candele_live_di`, { method: "POST",
      headers: { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" },
      body: JSON.stringify({ simbolo: sim, dopo: new Date(da * 1000).toISOString() }) });
    const righe = r.ok ? await r.json() : [];
    for (const x of Array.isArray(righe) ? righe : []) {
      if (+x.t > ult) { b.push([+x.t, +x.o, +x.h, +x.l, +x.c]); f = "live"; }
    }
  } catch (_) { /* resta quello che c'e' */ }
  return Response.json({ b, f }, { headers: { ...CORS, "Cache-Control": "private, max-age=60" } });
}

// prova di un flusso EODHD dal server: {flusso, esito: "ok"|"nessun prezzo"|"rifiutato <codice>"|"non raggiunto", ms}
function prova(fl: string, sim: string): Promise<Record<string, unknown>> {
  return new Promise((fine) => {
    const t0 = Date.now();
    let fatto = false;
    const esci = (x: Record<string, unknown>) => { if (fatto) return; fatto = true; try { ws.close(); } catch (_) { /* */ } fine({ flusso: fl, simbolo: sim, ...x, ms: Date.now() - t0 }); };
    const ws = new WebSocket(`wss://ws.eodhistoricaldata.com/ws/${fl}?api_token=${EODHD}`);
    ws.onopen = () => ws.send(JSON.stringify({ action: "subscribe", symbols: sim }));
    ws.onmessage = (ev) => {
      let m: any;
      try { m = JSON.parse(String(ev.data)); } catch (_) { return; }
      if (m.status_code && m.status_code != 200) return esci({ esito: "rifiutato " + m.status_code, messaggio: String(m.message || "").slice(0, 80) });
      const p = m.p != null ? +m.p : (m.a != null && m.b != null ? (+m.a + +m.b) / 2 : NaN);
      if (m.s && p > 0) esci({ esito: "ok" });                   // mai il prezzo: la prova dice solo se arriva
    };
    ws.onerror = () => esci({ esito: "non raggiunto" });
    setTimeout(() => esci({ esito: "nessun prezzo in 12 s" }), 12000);
  });
}

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  if (req.method == "OPTIONS") return new Response(null, { headers: CORS });
  if ((req.headers.get("upgrade") || "").toLowerCase() != "websocket") {
    const sim = String(q.get("ore") || "").toUpperCase();
    if (sim) {                                                     // v9.176 candele orarie recenti
      if (!EODHD) return Response.json({ errore: "chiave mancante" }, { status: 503, headers: CORS });
      if (!(await ammesso(accesso(req, q)).catch(() => false)))
        return Response.json({ errore: "non autorizzato" }, { status: 403, headers: CORS });
      return await oreRecenti(sim).catch(() => Response.json({ errore: "EODHD non raggiunto" }, { status: 502, headers: CORS }));
    }
    // v9.667 biglietto per aprire il WebSocket dei prezzi: stessi ammessi, codice solo nell'intestazione
    if (q.get("biglietto")) {
      if (!(await ammesso(accesso(req, new URLSearchParams())).catch(() => false)))
        return Response.json({ errore: "non autorizzato" }, { status: 403, headers: CORS });
      return Response.json({ b: await nuovoBiglietto(), dura: DURATA }, { headers: { ...CORS, "Cache-Control": "no-store" } });
    }
    // 1/1/2027: le prove consumano l'abbonamento dati, quindi rispondono solo a chi puo' vedere i prezzi
    if (q.get("prova") && !(await ammesso(accesso(req, new URLSearchParams())).catch(() => false)))
      return Response.json({ errore: "non autorizzato" }, { status: 403, headers: CORS });
    // v9.209 CONTROLLO RITARDO dell'intraday EODHD (nessun dato utente): ?prova=ore&s=BTC-USD.CC ->
    //   per 1h / 5m / 1m quante barre nelle ultime 48 ore e l'ora dell'ultima
    if (q.get("prova") == "ore" && EODHD) {
      const s2 = String(q.get("s") || "").toUpperCase();
      if (!/^([A-Z]{6}\.FOREX|[A-Z0-9]{2,10}-USD\.CC|[A-Z.\-]{1,10}\.US|[A-Z0-9]{1,8}\.INDX)$/.test(s2)) return Response.json({ errore: "simbolo non valido" }, { status: 400 });
      const da = Math.floor(Date.now() / 1000) - 48 * 3600, out: Record<string, unknown> = {};
      for (const iv of ["1h", "5m", "1m"]) {
        try { const b = await barre(s2, iv, da); out[iv] = { n: b.length, ultima: b.length ? new Date(b[b.length - 1][0] * 1000).toISOString() : null }; }
        catch (e) { out[iv] = { errore: String(e).slice(0, 40) }; }
      }
      return Response.json({ ok: true, simbolo: s2, adesso: new Date().toISOString(), ...out });
    }
    const fl = String(q.get("prova") || "");
    if (fl && EODHD) {
      if (PROVA[fl]) return Response.json({ ok: true, chiave: true, prova: await prova(fl, PROVA[fl]) });
      const f = flusso(String(q.get("s") || "").toUpperCase());
      if (f) return Response.json({ ok: true, chiave: true, prova: await prova(f[0], f[1]) });
      return Response.json({ ok: false, errore: "simbolo senza tempo reale" });
    }
    return Response.json({ ok: true, chiave: !!EODHD });
  }
  // lista dei simboli: per flusso EODHD -> {simbolo EODHD: simbolo del terminale}
  const lista = [...new Set(String(q.get("s") || "").toUpperCase().split(",").map((x) => x.trim()).filter(Boolean))].slice(0, MAX);
  const perFlusso: Record<string, Record<string, string>> = {};
  for (const s of lista) { const f = flusso(s); if (f) (perFlusso[f[0]] ||= {})[f[1]] = s; }
  const big = String(q.get("b") || "");
  const autorizzato = big ? await bigliettoValido(big).catch(() => false) : await ammesso(String(q.get("token") || "")).catch(() => false);
  const { socket, response } = Deno.upgradeWebSocket(req);
  const su: WebSocket[] = [];
  // per simbolo: ultimo prezzo non ancora inviato, ora dell'ultimo invio, timer
  const stato: Record<string, { ultimo: any; inviato: number; timer?: number }> = {};
  let chiuso = false;
  const chiudi = (motivo: string) => { if (chiuso) return; chiuso = true; try { socket.send(JSON.stringify({ errore: motivo })); } catch (_) { /* */ } try { socket.close(); } catch (_) { /* */ } };
  const invia = (s: string) => { const x = stato[s]; if (!x || !x.ultimo || socket.readyState != 1) return; x.inviato = Date.now(); socket.send(JSON.stringify(x.ultimo)); x.ultimo = null; };
  socket.onopen = () => {
    if (!autorizzato) return chiudi("non autorizzato");
    if (!Object.keys(perFlusso).length) return chiudi("simbolo senza tempo reale");
    if (!EODHD) return chiudi("chiave mancante");
    for (const [fl, mappa] of Object.entries(perFlusso)) {
      const w = new WebSocket(`wss://ws.eodhistoricaldata.com/ws/${fl}?api_token=${EODHD}`);
      su.push(w);
      w.onopen = () => w.send(JSON.stringify({ action: "subscribe", symbols: Object.keys(mappa).join(",") }));
      w.onmessage = (ev) => {
        let m: any;
        try { m = JSON.parse(String(ev.data)); } catch (_) { return; }
        if (m.status_code && m.status_code != 200) return chiudi("EODHD " + m.status_code);
        const s = m.s && mappa[String(m.s).toUpperCase()];
        if (!s) return;
        const p = m.p != null ? +m.p : (m.a != null && m.b != null ? (+m.a + +m.b) / 2 : NaN);
        if (!(p > 0)) return;
        const x = stato[s] ||= { ultimo: null, inviato: 0 };
        x.ultimo = { s, p, t: Math.round((+m.t || Date.now()) / 1000) };
        if (Date.now() - x.inviato >= PAUSA_MS) invia(s);
        else if (!x.timer) x.timer = setTimeout(() => { x.timer = undefined; invia(s); }, PAUSA_MS);
      };
      w.onerror = () => chiudi("EODHD non raggiunto");
      w.onclose = () => chiudi("EODHD chiuso");
    }
  };
  socket.onclose = () => { chiuso = true; for (const w of su) { try { w.close(); } catch (_) { /* */ } } for (const x of Object.values(stato)) if (x.timer) clearTimeout(x.timer); };
  return response;
});

