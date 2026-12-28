// ---------- riavvia (v9.336): il tasto "Riavvia i controlli" del Registro anomalie, UN CLICK (solo fondatore) ----------
// PERCHE' (Ya, 10/12/2026: "se un giorno non ci sei devo riuscire a sistemarlo con un click"): avvia subito il workflow
// sorveglianza.yml, che controlla tutto e ripara da solo (riavvia i prezzi live, rilancia i giri falliti o mancati).
// CHI PUO': solo l'admin. Il token dell'utente si usa per chiamare registro_anomalie: il database la da' SOLO all'admin.
// CHIAVE GITHUB: secret GH_RIAVVIO (token GitHub "fine-grained" con il solo permesso Actions: write sul repository
// EdgeValor), messo da Ya nei Secrets di Supabase. Senza la chiave risponde {ok:false, manca:true} e la pagina apre
// GitHub Actions (ripiego a due click). La chiave non esce mai da qui (mai nei log).
const URL_DB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GH = Deno.env.get("GH_RIAVVIO") || "";
const REPO = "yahyaallouchi5-2025/EdgeValor";
// v9.589 sito.yml = ricostruisce e ripubblica; ripristino.yml = torna alla versione pubblicata prima
// v9.671 rimedio di ogni anomalia (web/js/14b_anomalie.js, RIMEDI): anche candele, azioni, pattern, dati COT, controlli.
//   INPUT = dati da passare al giro: le Azioni ripartono dall'area USA (conti, copertura, Magnifiche 7).
const CONSENTITI = ["sorveglianza.yml", "prezzi-live-continuo.yml", "sito.yml", "ripristino.yml",
  "orari.yml", "azioni.yml", "pattern.yml", "dati-cot.yml", "controllo-visivo.yml", "test.yml"];
const INPUT: Record<string, Record<string, string>> = { "azioni.yml": { area: "usa" } };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS" };
const r = (j: unknown, s = 200) => Response.json(j, { status: s, headers: CORS });

Deno.serve(async (req) => {
  if (req.method == "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method != "POST") return r({ ok: false }, 405);
  try {
    // 1) e' il fondatore? (registro_anomalie con il suo token: per chiunque altro errore o vuoto)
    const tk = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!tk) return r({ ok: false, errore: "accesso" }, 401);
    const a = await fetch(`${URL_DB}/rest/v1/rpc/registro_anomalie`, { method: "POST",
      headers: { apikey: ANON, Authorization: `Bearer ${tk}`, "Content-Type": "application/json" }, body: "{}" });
    const reg = a.ok ? await a.json().catch(() => null) : null;
    if (!reg || typeof reg != "object") { console.warn("[riavvia] rifiutato: non admin", a.status); return r({ ok: false, errore: "solo admin" }, 403); }
    // 2) quale workflow (di base la sorveglianza, che poi ripara il resto)
    const c = await req.json().catch(() => ({})) as { wf?: string };
    const wf = CONSENTITI.includes(String(c.wf)) ? String(c.wf) : "sorveglianza.yml";
    if (!GH) { console.warn("[riavvia] GH_RIAVVIO mancante: ripiego su GitHub Actions"); return r({ ok: false, manca: true, wf }); }
    const g = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/dispatches`, { method: "POST",
      headers: { Authorization: `Bearer ${GH}`, Accept: "application/vnd.github+json", "User-Agent": "edgevalor-riavvia" },
      body: JSON.stringify(INPUT[wf] ? { ref: "main", inputs: INPUT[wf] } : { ref: "main" }) });
    console.log("[riavvia]", wf, "GitHub HTTP", g.status);
    if (g.status == 204) return r({ ok: true, wf });
    return r({ ok: false, errore: "GitHub HTTP " + g.status, manca: g.status == 401 || g.status == 403, wf }, 502);
  } catch (e) {
    console.error("[riavvia] errore", e instanceof Error ? e.message : e);
    return r({ ok: false, errore: "interno" }, 500);
  }
});
