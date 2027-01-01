// ---------- allerte-mercato (v9.239): ALERT DI MERCATO SUL TELEFONO, solo Premium (Ya, 05/12/2026: anteprima approvata) ----------
// Parte ogni 10 minuti (pg_cron + pg_net). Quattro avvisi, ognuno con il suo interruttore nel pannello Notifiche
// (public.notifiche_pref.eventi: fase, vix, cot, rot; i primi tre accesi di base, la rotazione spenta):
//   fase  cambio di fase dell'economia di un paese (registro storico/stati.json, cambi "ciclo:*" confermati, non "seme")
//   vix   v9.464 CLIMA DEL MERCATO: cambio confermato Paura / Neutro / Fiducia (stati.json, "clima"), lo stesso del cruscotto.
//         Il VIX (sopra 25 / sotto 20, privato.stato_mercato "vix") resta solo come stato, senza avviso.
//   cot   NOVITA' SULLA WATCHLIST (v9.241, Ya: "la watchlist ha anche azioni"): nuovo segnale COT su valute e mercati
//         (terminale/verifica.json del sito, il registro della scheda Live: v9.794, nel ramo "storico" e' cifrato); azioni: Forza che entra in Forte (da 65) o Debole (sotto 35)
//         (azioni/indice.json del sito, stato precedente in privato.stato_mercato "forza"); nuovo acquisto di gruppo
//         degli insider (azioni/insider_gruppo.json del sito). La chiave della preferenza resta "cot".
//   rot   rotazione dei portafogli (cambio "rotazione" del registro degli stati)
// v9.305 (Ya, 09/12/2026: "attiva solo alert dato uscito degli earnings ... stessa cosa anche per grossi investitori"):
//   conti   CONTI USCITI sulle azioni della watchlist, appena escono: comunicato ufficiale alla SEC (modulo 8-K con
//           "Item 2.02 Results of Operations"), letto dal flusso pubblico degli ultimi depositi EDGAR (una sola lettura
//           per giro, per tutte le aziende). Solo aziende che depositano alla SEC (USA); le altre borse non hanno una
//           fonte in tempo reale. Premium: tutte le azioni seguite; Basic: le prime 2 della lista (allerte_utenti_basic).
//           Esce alle 22:05 italiane (dopo la chiusura USA): per questo avviso la notte parte dalle 23, non dalle 22.
//           v9.341 (Ya, 10/12/2026: "la notifica deve solo incuriosire") testo breve senza numeri:
//           "Apple · conti usciti / Apri EdgeValor per l'esito." (stima e orario stanno nella pagina dell'azienda).
//   13F     GROSSI INVESTITORI (solo Premium): nuovo deposito 13F (azioni/miliardari.json del sito) con una mossa su
//           un'azione seguita: posizione nuova, aumentata, ridotta o venduta del tutto.
//   Entrambi usano la preferenza "cot" (Novità sulla tua watchlist).
// Canali: campanella + notifica push + Telegram collegato, niente email (anti-rumore). Dalle 22 alle 7 (ora italiana)
// solo campanella: il riepilogo delle 7:00 (funzione "allerte") manda la push di quello arrivato di notte.
// MAI DOPPIONI: la notifica ha una chiave unica per utente (notifiche: utente + chiave).
// MAI ARRETRATI: si avvisa solo di cambi degli ultimi 2 giorni; il VIX alla prima lettura scrive lo stato senza avvisare.
// Interruttore generale: privato.interruttori 'allerte' (spento = nessun utente). SEGRETI solo nei secret di Supabase.
// PROVA: GET ?stato=1 -> {ok, vix}; GET ?prova=1 -> quanti dati delle azioni si leggono (nessun invio).
import { chiuso, nostro } from "../_comune/giro.ts";   // v9.799 chi puo' far partire un giro
import webpush from "npm:web-push@3.6.7";

const URL_DB = Deno.env.get("SUPABASE_URL")!;
const CHIAVE_DB = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TERMINALE = "https://edgevalor.com/terminale/";
const RAW = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/";
// v9.725 (31/12/2026) i file delle azioni si leggono dal SITO: nel ramo "azioni" non ci sono piu' (parti Premium cifrate), quindi Forza, acquisti di gruppo
//   e grossi investitori non mandavano piu' nessun avviso. La parte Premium si apre con la chiave della pubblicazione (solo service_role).
const AZ = "https://edgevalor.com/azioni/";
const STATI = RAW + "storico/stati.json", LIVE = RAW + "live/live.json";
const VIX_SU = 25, VIX_GIU = 20, FRESCO = 2 * 864e5;
const CLIMA_DAL = "2026-12-19";    // v9.464 il cambio del 18/12 (Paura -> Neutro) e' gia' arrivato come avviso del VIX
const AVVIO = Date.parse("2026-12-05T19:00:00Z");      // niente avvisi per cambi precedenti all'accensione
const AVVIO2 = Date.parse(Deno.env.get("PROVA_AVVIO2") || "2026-12-09T08:30:00Z");     // v9.305 conti e 13F: niente arretrati prima dell'accensione
// la SEC chiede un contatto nello User-Agent (regola pubblica di accesso, max 10 richieste al secondo)
const SEC_UA = (Deno.env.get("SEC_CONTATTO") || "").trim() || "EdgeValor info@edgevalor.com";
const H = { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" };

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
const leggi = async (u: string) => { const r = await fetch(u + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(`${u.slice(RAW.length)}: HTTP ${r.status}`); return r; };

const daB64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const FILE_AZ: Record<string, unknown> = {};                // una lettura per giro
async function azFile<T>(nome: string): Promise<T | null> {      // nome di un file di azioni/, oppure un indirizzo intero del sito
  if (nome in FILE_AZ) return FILE_AZ[nome] as T;
  const r = await fetch((/^https:/.test(nome) ? nome : AZ + nome) + "?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status}`);
  let o = await r.json();
  if (o && o.__p) {
    const k = await rpc("chiave_pubblicazione", { pub: o.__p.id }) as string | null;
    if (!k) throw new Error(`${nome}: chiave della pubblicazione non trovata`);
    const K = await crypto.subtle.importKey("raw", daB64(k.replace(/\s+/g, "")), "AES-GCM", false, ["decrypt"]);
    const z = await crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(o.__p.iv) }, K, daB64(o.__p.c));
    o = JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).text());
  }
  FILE_AZ[nome] = o;
  return o as T;
}

// ---------- push (stesse chiavi VAPID della funzione "allerte", salvate solo nel database)
let VAPID_OK = false;
async function vapid() {
  if (VAPID_OK) return true;
  const k = await rpc("allerte_vapid") as { pubblica: string; privata: string } | null;
  if (!k) return false;                              // le genera la funzione "allerte" al primo alert
  webpush.setVapidDetails("mailto:info@edgevalor.com", k.pubblica, k.privata);
  return VAPID_OK = true;
}
async function push(utente: string, titolo: string, corpo: string, tag: string) {
  if (!(await vapid())) return false;
  const iscr = await rpc("allerte_push_di", { p_utente: utente }) as { endpoint: string; p256dh: string; auth: string }[] || [];
  if (!iscr.length) return false;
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
const TG = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
async function telegram(utente: string, titolo: string, corpo: string) {
  if (!TG) return false;
  const chat = await rpc("telegram_chat_di", { p_utente: utente }) as number | null;
  if (!chat) return false;
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `\u{1F514} ${titolo}\n${corpo}\n\n${TERMINALE}`, disable_web_page_preview: true }) });
  if (r.status == 403) await rpc("telegram_togli_chat", { p_chat: chat }).catch(() => {});
  return r.ok;
}
// campanella + push + Telegram. false se la notifica c'era gia' (doppione)
async function notifica(u: Utente, chiave: string, titolo: string, corpo: string, asset: string | null, notte: boolean) {
  const r = await rest("POST", "notifiche?on_conflict=utente,chiave",
    { utente: u.utente, tipo: "evento", chiave, titolo, testo: corpo, asset, link: TERMINALE }, "return=representation,resolution=ignore-duplicates") as { id: number }[];
  if (!r || !r.length) return false;
  if (u.pref_push && !notte && await push(u.utente, titolo, corpo, chiave).catch((e) => { console.error("[mercato] push", String(e).slice(0, 120)); return false; }))
    await rest("PATCH", `notifiche?id=eq.${r[0].id}`, { push_inviata: new Date().toISOString() }, "return=minimal").catch(() => {});
  if (!notte) await telegram(u.utente, titolo, corpo).catch((e) => console.error("[mercato] telegram", String(e).slice(0, 100)));
  return true;
}

type Utente = { utente: string; pref_push: boolean; lista: { fx?: string[]; me?: string[] }; eventi: Record<string, unknown> };
type Avviso = { tipo: "fase" | "vix" | "cot" | "rot" | "conti"; chiave: string; titolo: string; corpo: string; asset: string | null; per?: (u: Utente) => boolean;
  basic?: boolean; soloBasic?: boolean; tardi?: boolean };
// basic: vale anche per i Basic; soloBasic (v9.427): SOLO per i Basic (i Premium hanno l'esito); tardi: la notte parte dalle 23 (conti USA delle 22:05)
const acceso = (u: Utente, t: string) => { const v = u.eventi?.[t]; return v === undefined || v === null ? t != "rot" : v === true || v === "true"; };
const oraRoma = () => +new Date().toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" });
const num = (v: number, d = 1) => v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- 1) cambi di fase e rotazione dal registro unico degli stati
const PAESI: Record<string, string> = { usa: "Stati Uniti", eur: "Eurozona", jpn: "Giappone", gbr: "Regno Unito", aus: "Australia",
  can: "Canada", chn: "Cina", che: "Svizzera", nzl: "Nuova Zelanda" };
async function daStati(): Promise<Avviso[]> {
  const j = await (await leggi(STATI)).json() as { cambi?: { k: string; nome: string; prima: string; dopo: string; d: string; seme?: boolean; nota?: string }[] };
  const out: Avviso[] = [], limite = new Date(Math.max(Date.now() - FRESCO, AVVIO)).toISOString().slice(0, 10);
  for (const c of j.cambi || []) {
    if (c.seme || !c.d || c.d < limite || !c.prima || !c.dopo) continue;
    if (c.k.startsWith("ciclo:")) {
      const id = c.k.slice(6), paese = PAESI[id] || c.nome.replace(/^Ciclo economico\s+/, "");
      out.push({ tipo: "fase", chiave: `mk-fase-${id}-${c.d}`, titolo: "Cambio di fase dell'economia",
        corpo: `${paese}: l'economia passa da ${c.prima} a ${c.dopo}. Vedi il quadro.`, asset: id.toUpperCase().slice(0, 4) });
    } else if (c.k == "clima" && c.d >= CLIMA_DAL) {
      // v9.464 (Ya, 18/12/2026: "o si aggiornano e sono allineati...") l'avviso segue il CAMBIO CONFERMATO del Clima del mercato,
      //   lo stesso stato scritto sotto la lancetta del cruscotto: notifica e cruscotto non possono piu' dire cose diverse
      out.push({ tipo: "vix", chiave: `mk-clima-${c.d}`, titolo: `Clima del mercato: ${c.dopo}`,
        corpo: `Era ${c.prima}, ora ${c.dopo}: misurato su VIX, obbligazioni e tassi. Vedi il cruscotto.`, asset: "VIX" });
    } else if (c.k == "rotazione") {
      out.push({ tipo: "rot", chiave: `mk-rot-${c.d}`, titolo: `Rotazione dei portafogli: ${c.dopo}`,
        corpo: c.nota ? `${c.nota}. Vedi i portafogli.` : "Le azioni dei portafogli sono cambiate. Vedi i portafogli.", asset: null });
    }
  }
  return out;
}

// ---------- 2) VIX: sopra 25 e ritorno sotto 20 (lo stato resta finche' non passa l'altra soglia)
async function daVix(prova = false): Promise<{ avvisi: Avviso[]; vix: number | null; stato: string | null }> {
  const j = await (await leggi(LIVE)).json() as Record<string, unknown>;
  let x: { p?: number; t?: number } | undefined;
  for (const v of Object.values(j)) if (v && typeof v == "object" && (v as Record<string, unknown>)["VIX.INDX"]) x = (v as Record<string, { p: number; t: number }>)["VIX.INDX"];
  const p = Number(x?.p), t = Number(x?.t);
  const prima = await rpc("mercato_stato", { p_k: "vix" }) as string | null;
  if (!(p > 0) || !(t > 0) || Date.now() / 1000 - t > 3 * 3600) return { avvisi: [], vix: p > 0 ? p : null, stato: prima };   // dato vecchio: niente
  const ora = p > VIX_SU ? "alto" : p < VIX_GIU ? "normale" : prima || "normale";
  if (prova || ora == prima) return { avvisi: [], vix: p, stato: prima };
  await rpc("mercato_stato_salva", { p_k: "vix", p_v: ora });
  if (prima === null) return { avvisi: [], vix: p, stato: ora };       // prima lettura: nessun avviso
  const giorno = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  return { vix: p, stato: ora, avvisi: [ora == "alto"
    ? { tipo: "vix", chiave: `mk-vix-su-${giorno}`, titolo: "Paura sui mercati: VIX sopra 25", corpo: `Il VIX è a ${num(p)}: volatilità alta su azioni e indici.`, asset: "VIX" }
    : { tipo: "vix", chiave: `mk-vix-giu-${giorno}`, titolo: "VIX tornato sotto 20", corpo: `Il VIX è a ${num(p)}: la paura sui mercati è rientrata.`, asset: "VIX" }] };
}

// ---------- 3) nuovi segnali COT sugli strumenti della watchlist
const NOMI: Record<string, string> = { GOLD: "Oro", SILVER: "Argento", SP500: "S&P 500", NASDAQ: "Nasdaq 100", DOW: "Dow Jones",
  BTC: "Bitcoin", ETH: "Ether", NIKKEI: "Nikkei 225", WTI: "Petrolio WTI", RUSSELL: "Russell 2000", COPPER: "Rame", NATGAS: "Gas naturale" };
async function daCot(): Promise<Avviso[]> {
  // v9.794 il registro esce cifrato: si legge quello della scheda Live (stessi segnali, stessi numeri di evento), aperto con la chiave della pubblicazione
  type Segnale = { id?: string; strumento?: string; etichetta?: string; punteggio?: number; generato?: string; quando?: string; iniziale?: boolean };
  const R = (await azFile<{ reg?: { aperti?: Segnale[]; chiusi?: Segnale[] } }>(TERMINALE + "verifica.json"))?.reg;
  if (!R || !Array.isArray(R.aperti)) throw new Error("registro dei segnali non leggibile (verifica.json)");
  const out: Avviso[] = [], limite = Math.max(Date.now() - FRESCO, AVVIO);
  for (const e of R.aperti.concat(R.chiusi || [])) {
    const quando = Date.parse(String(e.generato || e.quando || "").replace(/Z$/, ":00Z"));
    if (e.iniziale || !e.strumento || !e.id || !(quando >= limite)) continue;
    const s = e.strumento, coppia = /^[A-Z]{6}$/.test(s), nome = coppia ? s.slice(0, 3) + "/" + s.slice(3) : NOMI[s] || s;
    const su = (e.etichetta || "").includes("BUY"), marcata = (e.etichetta || "").includes("STRONG");
    out.push({ tipo: "cot", chiave: `mk-cot-${e.id}`.slice(0, 120), titolo: `Nuovo segnale COT: ${nome}`,
      corpo: `${su ? "Pressione in acquisto" : "Pressione in vendita"}${marcata ? " marcata" : ""}` +
        (typeof e.punteggio == "number" ? ` (punteggio ${e.punteggio > 0 ? "+" : ""}${num(e.punteggio)}).` : "."),
      asset: s.slice(0, 6), per: (u) => (coppia ? u.lista.fx || [] : u.lista.me || []).includes(s) });
  }
  return out;
}

// ---------- 4) azioni della watchlist: Forza in Forte / Debole e acquisti di gruppo degli insider
const FORTE = 65, DEBOLE = 35;
const classe = (p: number) => p >= FORTE ? "F" : p < DEBOLE ? "D" : "N";
async function daAzioni(U: Utente[]): Promise<Avviso[]> {
  const seguiti = new Set(U.flatMap((u) => (u.lista as { az?: string[] }).az || []));
  if (!seguiti.size) return [];
  const out: Avviso[] = [];
  const j = await azFile<{ titoli?: { t: string; n: string; pt?: number; data?: string }[] }>("indice.json") || {};
  const prima = JSON.parse(await rpc("mercato_stato", { p_k: "forza" }) as string || "{}") as Record<string, string>;
  const ora: Record<string, string> = {};
  for (const x of j.titoli || []) {
    if (!seguiti.has(x.t) || typeof x.pt != "number") continue;
    const c = classe(x.pt); ora[x.t] = c;            // pt = Forza 0-100 (p e' il prezzo)
    const p0 = prima[x.t];
    if (p0 === undefined || p0 == c || c == "N") continue;                // prima lettura o nessun cambio di fascia
    const nome = `${x.n.replace(/[,.]?\s+(Inc|Corp|Corporation|Co|Ltd|plc|S\.p\.A|SpA|N\.V|SA|AG|Holdings?)\.?$/i, "")} (${x.t})`;
    out.push({ tipo: "cot", chiave: `mk-fz-${x.t}-${x.data || ""}-${c}`.slice(0, 120),
      titolo: c == "F" ? `Forza in aumento: ${nome}` : `Forza in calo: ${nome}`,
      corpo: c == "F" ? `Forza a ${Math.round(x.pt)} su 100: entra in Forte (da ${FORTE}).` : `Forza a ${Math.round(x.pt)} su 100: entra in Debole (sotto ${DEBOLE}).`,
      asset: x.t.slice(0, 6), per: (u) => ((u.lista as { az?: string[] }).az || []).includes(x.t) });
  }
  await rpc("mercato_stato_salva", { p_k: "forza", p_v: JSON.stringify({ ...prima, ...ora }) });
  // acquisti di gruppo degli insider: nuovo gruppo o nuovo acquisto negli ultimi 2 giorni (file assente = niente)
  try {
    const g = await azFile<{ titoli?: { t: string; n?: string; chi?: number; du?: string; d1?: string }[] }>("insider_gruppo.json");
    if (g) {
      const limite = new Date(Math.max(Date.now() - FRESCO, AVVIO)).toISOString().slice(0, 10);
      for (const x of g.titoli || []) {
        if (!seguiti.has(x.t) || !x.du || x.du < limite) continue;
        out.push({ tipo: "cot", chiave: `mk-ig-${x.t}-${x.du}`.slice(0, 120), titolo: `Acquisti di gruppo degli insider: ${x.n || x.t}`,
          corpo: `${x.chi || 2} dirigenti o consiglieri hanno comprato azioni con soldi propri negli ultimi 90 giorni; ultimo acquisto ${x.du.split("-").reverse().join("/")}.`,
          asset: x.t.slice(0, 6), per: (u) => ((u.lista as { az?: string[] }).az || []).includes(x.t) });
      }
    }
  } catch (e) { console.error("[mercato] insider", String(e).slice(0, 120)); }
  return out;
}

// ---------- 5) CONTI USCITI (v9.305): 8-K con Item 2.02 dal flusso EDGAR degli ultimi depositi
const listaAz = (u: Utente) => (u.lista as { az?: string[] }).az || [];
const breve = (n: string) => n.replace(/[,.]?\s+(Inc|Corp|Corporation|Co|Ltd|plc|S\.p\.A|SpA|N\.V|SA|AG|Holdings?)\.?$/i, "");
async function sec(u: string) {
  const r = await fetch(u, { headers: { "User-Agent": SEC_UA, "Accept-Encoding": "gzip" } });
  if (!r.ok) throw new Error(`SEC HTTP ${r.status}`);
  return r;
}
// ticker -> CIK solo per le azioni seguite, salvato in privato.stato_mercato "cik" (0 = non deposita alla SEC).
// Il file completo della SEC (circa 800 KB) si legge solo quando compare un'azione nuova nelle watchlist.
async function cikDi(seguiti: Set<string>): Promise<Record<string, number>> {
  const m = JSON.parse(await rpc("mercato_stato", { p_k: "cik" }) as string || "{}") as Record<string, number>;
  const mancano = [...seguiti].filter((t) => !(t in m));
  if (mancano.length) {
    const d = await (await sec("https://www.sec.gov/files/company_tickers.json")).json() as Record<string, { ticker: string; cik_str: number }>;
    const tutti: Record<string, number> = {};
    for (const v of Object.values(d)) tutti[v.ticker.toUpperCase()] = v.cik_str;
    for (const t of mancano) m[t] = tutti[t.toUpperCase()] || tutti[t.toUpperCase().replace(".", "-")] || 0;
    await rpc("mercato_stato_salva", { p_k: "cik", p_v: JSON.stringify(m) });
  }
  return m;
}
// nomi delle aziende dall'elenco del terminale, letto una volta per giro (i 13F hanno nomi abbreviati in maiuscolo)
let NOMI_AZ: Record<string, string> | null = null;
async function nomeAz(t: string, riserva: string) {
  if (!NOMI_AZ) { NOMI_AZ = {};
    try { const ix = await azFile<{ titoli?: { t: string; n: string }[] }>("indice.json") || {};
      for (const y of ix.titoli || []) NOMI_AZ[y.t] = breve(y.n); } catch (_) { /* resta il nome di riserva */ } }
  return NOMI_AZ[t] || riserva;
}
async function daConti(U: Utente[], UB: Utente[]): Promise<Avviso[]> {
  const seguiti = new Set([...U, ...UB].flatMap(listaAz));
  if (!seguiti.size) return [];
  const cik = await cikDi(seguiti), perCik: Record<number, string[]> = {};
  for (const t of seguiti) if (cik[t] > 0) (perCik[cik[t]] ||= []).push(t);
  if (!Object.keys(perCik).length) return [];
  const limite = Math.max(Date.now() - FRESCO, AVVIO2), out: Avviso[] = [], visti = new Set<string>();
  // 3 pagine da 100 depositi: nelle sere dei conti piu' affollate copre ben piu' dei 10 minuti tra un giro e l'altro
  for (const start of [0, 100, 200]) {
    const x = await (await sec(`https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&company=&dateb=&owner=include&start=${start}&count=100&output=atom`)).text();
    const voci = x.split("<entry>").slice(1);
    let vecchie = 0;
    for (const e of voci) {
      const tit = (e.match(/<title>([^<]*)<\/title>/) || [])[1] || "", agg = (e.match(/<updated>([^<]*)<\/updated>/) || [])[1] || "";
      const acc = (e.match(/accession-number=([\d-]+)/) || [])[1] || "", c = +((tit.match(/\((\d{10})\)/) || [])[1] || 0);
      const quando = Date.parse(agg);
      if (!(quando >= limite)) { vecchie++; continue; }
      if (!/^8-K(\/A)?\s/.test(tit) || !perCik[c] || !/Item 2\.02/.test(e) || visti.has(acc)) continue;
      visti.add(acc);
      for (const t of perCik[c]) {
        // nome dall'elenco del terminale (se manca, dal titolo del deposito)
        const nome = await nomeAz(t, breve(tit.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/^8-K(\/A)?\s+-\s+/, "").replace(/\s+\(\d{10}\).*$/, "")));
        console.log("[mercato] conti usciti", t, acc);
        // v9.341 testo breve, senza numeri: l'esito si legge nel terminale
        out.push({ tipo: "cot", chiave: `mk-ut-${t}-${acc}`.slice(0, 120), titolo: `${nome} · conti usciti`,
          corpo: "Apri EdgeValor per l'esito.",
          // v9.427 solo Basic: i Premium ricevono l'avviso con l'esito (sezione 7, interruttore "conti")
          asset: t.slice(0, 6), per: (u) => listaAz(u).includes(t), basic: true, soloBasic: true, tardi: true });
      }
    }
    if (vecchie || voci.length < 100) break;      // la pagina arriva gia' a depositi vecchi: le successive non servono
  }
  return out;
}

// ---------- 6) GROSSI INVESTITORI (v9.305): nuovo 13F con una mossa su un'azione seguita (solo Premium)
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
async function daGrossi(U: Utente[]): Promise<Avviso[]> {
  const seguiti = new Set(U.flatMap(listaAz));
  if (!seguiti.size) return [];
  const j = await azFile<{ investitori?: { id: string; chi: string; fondo: string; periodo: string; depositato: string;
    pos?: { t?: string; nome: string; var: string; pct?: number | null }[]; vendute?: { t?: string; nome: string }[] }[] }>("miliardari.json") || {};
  const limite = new Date(Math.max(Date.now() - FRESCO, AVVIO2)).toISOString().slice(0, 10), out: Avviso[] = [];
  for (const inv of j.investitori || []) {
    if (!inv.depositato || inv.depositato < limite) continue;
    const [a, m] = inv.periodo.split("-"), trim = `trimestre chiuso a ${MESI[+m - 1]} ${a}`;
    const mosse = [...(inv.pos || []).filter((p) => p.var != "invariata").map((p) => ({ ...p })), ...(inv.vendute || []).map((p) => ({ ...p, var: "venduta", pct: null }))];
    for (const p of mosse) {
      if (!p.t || !seguiti.has(p.t)) continue;
      const cosa = p.var == "nuova" ? "ha aperto una nuova posizione" : p.var == "venduta" ? "ha venduto tutta la posizione"
        : p.var == "aumentata" ? `ha aumentato la posizione${typeof p.pct == "number" ? ` del ${num(Math.abs(p.pct))}%` : ""}`
        : `ha ridotto la posizione${typeof p.pct == "number" ? ` del ${num(Math.abs(p.pct))}%` : ""}`;
      const t = p.t;
      out.push({ tipo: "cot", chiave: `mk-gi-${inv.id}-${inv.periodo}-${t}`.slice(0, 120), titolo: `Grossi investitori: ${await nomeAz(t, breve(p.nome))} (${t})`,
        corpo: `${inv.chi} (${inv.fondo}) ${cosa} nel ${trim}.`, asset: t.slice(0, 6), per: (u) => listaAz(u).includes(t) });
    }
  }
  return out;
}

// ---------- 7) ESITO DEI CONTI (v9.427, Ya 16/12/2026: "se escono con esito mi deve arrivare una notifica"; scelta A:
//   solo le azioni della watchlist). Solo Premium e prova, interruttore suo "conti" (acceso di base).
//   L'esito (utile per azione effettivo contro la stima) arriva dal calendario dei conti del Nasdaq (v9.428, vedi sotto),
//   a ogni giro (10 minuti). Una notifica per uscita (chiave mk-ce-<ticker>-<data>):
//   "Jabil · utile sopra le attese / Utile per azione 2,85 contro una stima di 2,70 (+5,6%)."
//   Senza stima: "Jabil · conti usciti / Utile per azione 2,85." Niente arretrati prima dell'accensione (AVVIO3).
//   La notte (23-7) solo campanella, come i conti USA della sera. Nessuna chiave necessaria.
const AVVIO3 = Date.parse("2026-12-16T00:00:00Z");
const AGENDA = "https://edgevalor.com/calendario/eventi.json";
const BORSE: Record<string, string> = { ".MI": ".MI", ".L": ".LSE", ".T": ".TSE", ".HK": ".HK", ".SS": ".SHG", ".SZ": ".SHE", ".NS": ".NSE", ".BO": ".BSE" };
function simEod(t: string): string | null {
  for (const [suf, b] of Object.entries(BORSE)) if (t.endsWith(suf)) return t.slice(0, -suf.length) + b;
  return /^[A-Z0-9-]+$/.test(t) ? t + ".US" : null;          // senza suffisso = borsa USA (BRK-B -> BRK-B.US)
}
async function daEsito(U: Utente[]): Promise<Avviso[]> {
  // v9.431 CHIAMATE SOLO SU APPUNTAMENTO (Ya, 16/12/2026: "chiamo quando ho bisogno: quando so che c'e' in agenda, parte la
  //   chiamata per il risultato"). L'agenda dei conti (calendario/eventi.json, tutte le azioni del terminale con i conti nei
  //   prossimi giorni: watchlist comprese) dice CHI aspetta l'esito OGGI o IERI. Si chiama il Nasdaq solo per quei giorni e
  //   solo finche' manca almeno un esito; arrivati tutti, nessuna chiamata. Giorni senza conti = zero chiamate.
  const oggiR = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }), ieriR = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const attesi: Record<string, string> = {};                 // ticker -> giorno dei conti
  try {
    const cal = await (await fetch(AGENDA + "?t=" + Date.now())).json() as { utili?: { t: string; d: string }[] };
    for (const x of cal.utili || []) if (x.d == oggiR || x.d == ieriR) attesi[x.t] = x.d;
  } catch (e) { console.error("[mercato] esito conti: agenda non letta", String(e).slice(0, 100)); return []; }
  // esiti gia' trovati nei giri precedenti: restano (l'agenda e il grafico li leggono) e non si richiedono piu'
  let prima: { t?: Record<string, { d: string; a: number | null; e: number | null; p: number | null; u?: number }> } = {};
  try { prima = JSON.parse(await rpc("mercato_stato", { p_k: "esiti" }) as string || "{}"); } catch (_) { /* si riparte da zero */ }
  const esiti: Record<string, { d: string; a: number | null; e: number | null; p: number | null; u?: number }> = {};
  for (const [t, x] of Object.entries(prima.t || {})) if (x.d >= ieriR) esiti[t] = x;
  // manca = esito senza il numero (anche se il deposito SEC dice gia' "conti usciti": u = 1)
  const mancano = Object.keys(attesi).filter((t) => !(esiti[t] && esiti[t].d == attesi[t] && esiti[t].a !== null));
  if (!mancano.length) {
    if (Object.keys(attesi).length) console.log("[mercato] esito conti: tutti gli esiti attesi gia' presenti, nessuna chiamata");
    return [];
  }
  const perSim: Record<string, string> = {};
  for (const t of mancano) { const s = simEod(t); if (s) perSim[s] = t; }
  if (!Object.keys(perSim).length) return [];
  const giorni = [...new Set(mancano.map((t) => attesi[t]))];   // solo i giorni con esiti ancora attesi (1 o 2 chiamate)
  const limite = new Date(Math.max(Date.now() - FRESCO, AVVIO3)).toISOString().slice(0, 10), out: Avviso[] = [];
  // v9.428 FONTE: calendario dei conti del Nasdaq (pubblico, senza chiave), una lettura per giorno atteso (v9.431):
  //   dopo l'uscita la riga ha "eps" (effettivo) e "epsForecast" (stima). Solo azioni USA. EODHD non serve piu' qui:
  //   sul calendario dei conti risponde 403 (servizio non incluso nel piano).
  const righe: { code: string; report_date: string; actual: string | number | null; estimate: string | number | null }[] = [];
  const usd = (v: unknown) => { const x = String(v ?? "").replace(/[$,\s]/g, ""); if (!x || x == "N/A") return null;
    const neg = /^\(.*\)$/.test(x), n = Number(x.replace(/[()]/g, "")); return isFinite(n) ? (neg ? -n : n) : null; };
  for (const d of giorni) {
    try {
      const r = await fetch(`https://api.nasdaq.com/api/calendar/earnings?date=${d}`, { headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" } });
      if (!r.ok) { console.error("[mercato] esito conti: Nasdaq HTTP", r.status, d); continue; }
      const j = await r.json() as { data?: { rows?: { symbol: string; eps?: string; epsForecast?: string }[] } };
      let n = 0;
      for (const x of j.data?.rows || []) {
        const code = x.symbol.replace("/", "-").toUpperCase() + ".US";
        if (!perSim[code]) continue;
        righe.push({ code, report_date: d, actual: usd(x.eps), estimate: usd(x.epsForecast) }); n++;
      }
      console.log("[mercato] esito conti: Nasdaq", d, (j.data?.rows || []).length, "righe,", n, "seguite");
    } catch (e) { console.error("[mercato] esito conti: Nasdaq", d, String(e).slice(0, 100)); }
  }
  {
    for (const x of righe) {
      const t = perSim[x.code], d = x.report_date || "";
      const nn = (v: unknown) => v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v);   // a volte arrivano come testo
      const a = nn(x.actual), e = nn(x.estimate);
      if (!t || !d || d < limite || a === null) continue;   // esito non ancora uscito: si riprova al giro dopo
      const nome = await nomeAz(t, t);
      const p = e !== null && Math.abs(e) >= 0.01 ? (a - e) / Math.abs(e) * 100 : null;
      const tit = e === null ? "conti usciti" : a > e ? "utile sopra le attese" : a < e ? "utile sotto le attese" : "utile in linea con le attese";
      console.log("[mercato] esito conti", t, d, a, e);
      if (!esiti[t] || esiti[t].d <= d) esiti[t] = { d, a, e, p: p === null ? null : Math.round(p * 10) / 10 };
      out.push({ tipo: "conti", chiave: `mk-ce-${t}-${d}`.slice(0, 120), titolo: `${nome} · ${tit}`,
        corpo: e === null ? `Utile per azione ${num(a, 2)}.` : `Utile per azione ${num(a, 2)} contro una stima di ${num(e, 2)}${p !== null ? ` (${p > 0 ? "+" : ""}${num(p, 1)}%)` : ""}.`,
        asset: t.slice(0, 6), per: (u) => listaAz(u).includes(t), tardi: true });
    }
  }
  // v9.433 CONTI USCITI SUBITO (Ya, 16/12/2026: JBL alle 13 e ancora "Oggi · 13:00" alle 22): il Nasdaq scrive l'utile anche
  //   ore dopo. Il comunicato ufficiale alla SEC (8-K, voce 2.02) esce invece al momento: per le aziende attese senza numero
  //   si guarda il loro elenco depositi (data.sec.gov, una lettura per azienda, solo nel giorno dei conti e solo finche' non
  //   lo si trova). Trovato = "conti usciti" nell'agenda e sul grafico; il numero arriva quando lo pubblica il Nasdaq.
  const daSec = mancano.filter((t) => !esiti[t]?.u && !(esiti[t] && esiti[t].a !== null && esiti[t].d == attesi[t]));
  if (daSec.length) {
    try {
      const cik = await cikDi(new Set(daSec));
      for (const t of daSec) {
        if (!(cik[t] > 0)) continue;
        const j = await (await sec(`https://data.sec.gov/submissions/CIK${String(cik[t]).padStart(10, "0")}.json`)).json() as
          { filings?: { recent?: { form: string[]; filingDate: string[]; items: string[] } } };
        const r = j.filings?.recent;
        if (!r) continue;
        const ok = r.form.some((f, i) => /^8-K/.test(f) && r.filingDate[i] >= attesi[t] && /2\.02/.test(r.items[i] || ""));
        console.log("[mercato] esito conti: SEC", t, ok ? "conti usciti" : "non ancora");
        if (ok && !(esiti[t] && esiti[t].a !== null)) esiti[t] = { d: attesi[t], a: null, e: null, p: null, u: 1 };
      }
    } catch (e) { console.error("[mercato] esito conti: SEC", String(e).slice(0, 120)); }
  }
  // esiti per l'agenda (public.conti_esiti): restano quelli degli ultimi 3 giorni
  await rpc("mercato_stato_salva", { p_k: "esiti", p_v: JSON.stringify({ agg: new Date().toISOString(), t: esiti }) });
  return out;
}

// ---------- 8) MOSSE DELLE AZIENDE (v9.741, si' di Ya del 31/12/2026): acquisti dei dirigenti con i loro soldi e fatti importanti
//   sulle azioni seguite, dai depositi SEC (ramo "pattern", mosse.json, scritto ogni mattina verso le 6). Solo Premium, preferenza "cot".
//   Una notifica per azienda e giorno: gli acquisti dello stesso giorno si sommano. Prima delle 7 resta in campanella e parte col riepilogo delle 7.
const AVVIO4 = "2026-12-30";                            // niente arretrati prima dell'accensione
const MIN_MOSSA = 100_000;                              // dollari: sotto non vale una notifica (nel terminale si vede comunque da 25 mila)
const FATTI: Record<string, string> = { conti_da_rifare: "deve correggere bilanci già pubblicati", attacco: "ha subito un attacco informatico",
  fusione: "firmato un accordo di fusione o acquisizione", attivista: "accordo con un fondo che chiede cambiamenti", farmaco_ok: "farmaco approvato negli Stati Uniti",
  ceo_via: "il CEO lascia", ceo_nuovo: "nuovo CEO", riacquisto: "ricompra azioni proprie", dividendo_extra: "dividendo straordinario", dividendo_su: "alza il dividendo",
  acquisto_chiuso: "completata un'acquisizione o una vendita", tagli: "avvia una ristrutturazione", cfo_via: "il direttore finanziario lascia", cfo_nuovo: "nuovo direttore finanziario" };
type Mossa = { d: string; t: string; n: string; ruolo?: string; tit?: string; val?: number; tipi?: string[] };
const dollari = (v: number) => v >= 1e9 ? `${num(v / 1e9)} miliardi di dollari` : v >= 1e6 ? `${num(v / 1e6)} milioni di dollari` : `${Math.round(v / 1e3)} mila dollari`;
const chiCompra = (r: Mossa) => { const t = `${r.tit || ""} ${r.ruolo || ""}`;
  return /\b(CEO|Chief Executive)\b/i.test(t) ? "il CEO" : /\b(CFO|Chief Financial)\b/i.test(t) ? "il direttore finanziario" : /direttor|director|consigliere/i.test(t) && !/officer|dirigente/i.test(t) ? "un consigliere"
    : /azionista|owner/i.test(r.ruolo || "") && !/officer|dirigente/i.test(t) ? "un grande azionista" : "un dirigente"; };
async function daMosse(U: Utente[]): Promise<Avviso[]> {
  const seguiti = new Set(U.flatMap(listaAz));
  if (!seguiti.size) return [];
  const j = await (await leggi(RAW + "pattern/mosse.json")).json() as { acq?: Mossa[]; fatti?: Mossa[] };
  // 4 giorni e non 2: i depositi del venerdi' sera si leggono il lunedi' o il martedi'. La chiave unica evita i doppioni
  const limite = [new Date(Date.now() - 2 * FRESCO).toISOString().slice(0, 10), AVVIO4].sort().pop()!, out: Avviso[] = [], G: Record<string, Mossa[]> = {};
  for (const r of j.acq || []) if (seguiti.has(r.t) && r.d >= limite && (r.val || 0) > 0) (G[r.t + "|" + r.d] ||= []).push(r);
  for (const L of Object.values(G)) {
    const tot = L.reduce((s, r) => s + (r.val || 0), 0), { t, d } = L[0], nome = await nomeAz(t, breve(L[0].n));
    if (tot < MIN_MOSSA) continue;
    out.push({ tipo: "cot", chiave: `mk-mo-${t}-${d}-acq`.slice(0, 120), titolo: `${nome}: ${L.length > 1 ? `${L.length} acquisti dei vertici` : `${chiCompra(L[0])} ha comprato azioni`}`,
      corpo: `${L.length > 1 ? "In tutto " : ""}${dollari(tot)}, con soldi propri.`.replace(/^./, (c) => c.toUpperCase()), asset: t.slice(0, 6), per: (u) => listaAz(u).includes(t) });
  }
  for (const r of j.fatti || []) {
    const k = Object.keys(FATTI).find((x) => (r.tipi || []).includes(x));
    if (!k || !seguiti.has(r.t) || r.d < limite) continue;
    const t = r.t;
    out.push({ tipo: "cot", chiave: `mk-mo-${t}-${r.d}-${k}`.slice(0, 120), titolo: `${await nomeAz(t, breve(r.n))}: ${FATTI[k]}`,
      corpo: "Comunicato ufficiale alla SEC. Apri EdgeValor per i dettagli.", asset: t.slice(0, 6), per: (u) => listaAz(u).includes(t) });
  }
  return out;
}

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  const esito: Record<string, unknown> = { avvisi: 0, inviati: 0, errori: 0 };
  for (const k of Object.keys(FILE_AZ)) delete FILE_AZ[k];
  try {
    if (q.get("prova")) {                               // controllo senza invii: quanti titoli si leggono davvero (nessun dato personale)
      const i = await azFile<{ titoli?: { pt?: number }[] }>("indice.json"), g = await azFile<{ titoli?: unknown[] }>("insider_gruppo.json"), m = await azFile<{ investitori?: { pos?: unknown[] }[] }>("miliardari.json");
      const v = await azFile<{ reg?: { aperti?: unknown[]; chiusi?: unknown[] } }>(TERMINALE + "verifica.json");   // v9.794 il registro dei segnali (scheda Live)
      return Response.json({ ok: true, segnali: (v?.reg?.aperti || []).length, segnali_chiusi: (v?.reg?.chiusi || []).length, forza: (i?.titoli || []).filter((x) => typeof x.pt == "number").length, gruppi: (g?.titoli || []).length, investitori: (m?.investitori || []).length, posizioni: (m?.investitori || []).reduce((s, x) => s + (x.pos || []).length, 0) });
    }
    if (q.get("stato")) { const v = await daVix(true).catch(() => null); return Response.json({ ok: true, vix: v?.vix ?? null, stato: v?.stato ?? null }); }
    if (!(await nostro(req))) return chiuso();           // v9.799 il giro completo lo fa solo l'orologio del database; ?prova e ?stato leggono e basta
    const A: Avviso[] = [];
    for (const [nome, f] of [["stati", daStati], ["cot", daCot], ["vix", async () => { await daVix(); return []; }]   /* v9.464 il VIX resta solo come stato: l'avviso e' quello del Clima */] as [string, () => Promise<Avviso[]>][]) {
      try { A.push(...await f()); } catch (e) { (esito.errori as number)++; console.error("[mercato]", nome, String(e).slice(0, 160)); }
    }
    const U = await rpc("allerte_utenti_mercato") as Utente[] || [];
    try { A.push(...await daAzioni(U)); } catch (e) { (esito.errori as number)++; console.error("[mercato] azioni", String(e).slice(0, 160)); }
    // v9.305 Basic (prime 2 azioni) solo per i conti usciti; un errore qui non ferma gli altri avvisi
    NOMI_AZ = null;                                    // nomi riletti a ogni giro
    const UB = await rpc("allerte_utenti_basic").catch((e) => { console.error("[mercato] basic", String(e).slice(0, 120)); return []; }) as Utente[] || [];
    try { A.push(...await daConti(U, UB)); } catch (e) { (esito.errori as number)++; console.error("[mercato] conti", String(e).slice(0, 160)); }
    try { A.push(...await daGrossi(U)); } catch (e) { (esito.errori as number)++; console.error("[mercato] 13F", String(e).slice(0, 160)); }
    try { A.push(...await daMosse(U)); } catch (e) { (esito.errori as number)++; console.error("[mercato] mosse", String(e).slice(0, 160)); }
    try { A.push(...await daEsito(U)); } catch (e) { (esito.errori as number)++; console.error("[mercato] esito conti", String(e).slice(0, 160)); }
    esito.avvisi = A.length;
    if (!A.length) return Response.json(esito);
    const h = oraRoma(), notte = h >= 22 || h < 7, notteTardi = h >= 23 || h < 7;
    for (const a of A) for (const u of [...(a.soloBasic ? [] : U), ...(a.basic ? UB : [])]) {
      if (!acceso(u, a.tipo) || (a.per && !a.per(u))) continue;
      try { if (await notifica(u, a.chiave, a.titolo, a.corpo, a.asset, a.tardi ? notteTardi : notte)) (esito.inviati as number)++; }
      catch (e) { (esito.errori as number)++; console.error("[mercato] notifica", a.chiave, String(e).slice(0, 160)); }
    }
    return Response.json(esito);
  } catch (e) {
    console.error("[mercato] errore", String(e).slice(0, 200));
    return Response.json({ ...esito, errore: String(e).slice(0, 200) }, { status: 500 });
  }
});

