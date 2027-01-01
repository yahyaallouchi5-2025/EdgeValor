// ---------- agente-scuola (v9.792): Haiku sceglie il grafico per le domande delle nostre prove, la rete di casa impara ----------
// Ya, 1/1/2027: "lo alleniamo su Haiku, per poi tramandarlo al nostro in locale". Qui passano SOLO domande scritte da noi, mai quelle degli utenti.
//   {"azione":"testi","url":"...","k":"...","da":1,"quante":2000}    -> testi liberi: domande nuove da scrivere, risposte dell'agente da rileggere (v9.794)
// AZIONI (POST JSON, intestazione x-scuola con la chiave del database, vedi supabase/sql/2027-01-01_agente_scuola.sql):
//   {"azione":"carica","url":"https://raw.githubusercontent.com/.../scuola/domande.bin","k":"<chiave in base64>"}  -> porta le domande nel database
//   {"azione":"invia","giro":1,"da":1,"quante":2000,"sforzo":"low"}  -> un lotto a Haiku (Message Batches: meta' prezzo, non tocca il limite degli utenti)
//   {"azione":"stato","lotto":"msgbatch_..."}                        -> a che punto e'
//   {"azione":"raccogli","lotto":"msgbatch_..."}                     -> scrive le scelte nel database e quanto e' costato
// DEBUG: Supabase -> Edge Functions -> agente-scuola -> Logs; select * from privato.scuola_lotti;
import { FIGURA, figura } from "../agente-lettore/modelli.ts";
const DB = Deno.env.get("SUPABASE_URL")!, K = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, A = Deno.env.get("ANTHROPIC_API_KEY") || "";
const API = "https://api.anthropic.com/v1/messages/batches", TESTA = { "x-api-key": A, "anthropic-version": "2023-06-01", "content-type": "application/json" };
const esci = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
async function rpc(chiave: string, azione: string, p: unknown) {
  const r = await fetch(`${DB}/rest/v1/rpc/agente_scuola`, { method: "POST", headers: { apikey: K, Authorization: `Bearer ${K}`, "content-type": "application/json" }, body: JSON.stringify({ p_chiave: chiave, p_azione: azione, p }) });
  if (!r.ok) throw new Error(`${azione}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return await r.json();
}
// un file del ramo "scuola", compresso e cifrato (AES-GCM, i primi 12 byte sono l'IV): dentro ci sono risposte con dati Premium e il repository e' pubblico
async function apri(b: Record<string, any>) {
  if (!/^https:\/\/raw\.githubusercontent\.com\/yahyaallouchi5-2025\/EdgeValor\/[\w./-]+$/.test(String(b.url || ""))) return null;
  const f = new Uint8Array(await (await fetch(b.url)).arrayBuffer()), k = await crypto.subtle.importKey("raw", Uint8Array.from(atob(String(b.k || "")), (c) => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]);
  const g = await crypto.subtle.decrypt({ name: "AES-GCM", iv: f.slice(0, 12) }, k, f.slice(12)); return JSON.parse(await new Response(new Blob([g]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
}
const puo = (y: unknown, k: number) => String(y || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").slice(0, k);
Deno.serve(async (req) => {
  if (req.method != "POST") return esci({ no: "metodo" }, 405);
  const chiave = req.headers.get("x-scuola") || "", b = await req.json().catch(() => ({})) as Record<string, any>;
  try {
    const prova = await rpc(chiave, "righe", { da: 0, quante: 0 }); if (prova?.no) return esci({ no: "chiave" }, 401);
    if (A.length < 11) return esci({ no: "spento" });
    if (b.azione == "carica") {
      const R = await apri(b) as unknown[] | null; if (!R) return esci({ no: "url" });
      for (let i = 0; i < R.length; i += 400) await rpc(chiave, "carica", { righe: R.slice(i, i + 400) });
      console.info("[agente-scuola] caricate", R.length); return esci({ ok: 1, righe: R.length });
    }
    if (b.azione == "invia") {
      const R = await rpc(chiave, "righe", { da: b.da, quante: Math.min(2500, b.quante || 0) }) as { id: number; q: string; t: string; m: [string, string][] }[]; if (!R.length) return esci({ no: "vuoto" });
      const sforzo = b.sforzo == "medium" ? "medium" : "low";
      // stesso testo che vede il servizio vero (agente-lettore, campo "figura"): la rete deve imparare le stesse scelte
      const requests = R.map((x) => ({ custom_id: "q" + x.id, params: { model: "claude-haiku-5-5", max_tokens: 1500, thinking: { type: "adaptive" }, output_config: { effort: sforzo }, system: FIGURA,
        messages: [{ role: "user", content: `<question>\n${puo(x.q, 600)}\n</question>\n<answer>\n${puo(x.t, 1600)}\n</answer>\n<instruments>\n${x.m.slice(0, 8).map((z) => `${puo(z[0], 15)} = ${puo(z[1], 40)}`).join("\n") || "none"}\n</instruments>` }] } }));
      const r = await fetch(API, { method: "POST", headers: TESTA, body: JSON.stringify({ requests }) }), j = await r.json();
      if (!r.ok) { console.error("[agente-scuola] invio", r.status, JSON.stringify(j).slice(0, 300)); return esci({ no: "guasto", http: r.status, perche: String(j?.error?.message || "").slice(0, 200) }); }
      await rpc(chiave, "lotto", { lotto: j.id, giro: b.giro || 1, quante: R.length }); console.info("[agente-scuola] lotto", j.id, R.length); return esci({ ok: 1, lotto: j.id, quante: R.length });
    }
    // DOMANDE NUOVE (Ya, 1/1/2027: "domande mai fatte, o rifatte in maniera totalmente diversa"): Haiku scrive come scriverebbero persone diverse. Servono all'esame della rete e dell'agente
    if (b.azione == "testi") {
      if (b.url) { const z = await apri(b) as Record<string, any> | null; if (!z) return esci({ no: "url" }); b.sistema = z.sistema; b.richieste = z.richieste.slice((b.da || 1) - 1, (b.da || 1) - 1 + Math.min(2500, b.quante || 2500)); }
      const requests = ((b.richieste || []) as { id: string; t: string }[]).slice(0, 2500).map((x) => ({ custom_id: String(x.id).replace(/[^\w-]/g, "_").slice(0, 60), params: { model: "claude-haiku-5-5", max_tokens: 2500, thinking: { type: "disabled" }, system: String(b.sistema || "").slice(0, 9000), messages: [{ role: "user", content: String(x.t).slice(0, 4000) }] } }));
      if (!requests.length) return esci({ no: "vuoto" });
      const r = await fetch(API, { method: "POST", headers: TESTA, body: JSON.stringify({ requests }) }), j = await r.json(); if (!r.ok) return esci({ no: "guasto", http: r.status, perche: String(j?.error?.message || "").slice(0, 200) });
      await rpc(chiave, "lotto", { lotto: j.id, giro: 0, quante: requests.length }); return esci({ ok: 1, lotto: j.id, quante: requests.length });
    }
    const id = String(b.lotto || ""); if (!/^msgbatch_\w{8,60}$/.test(id)) return esci({ no: "lotto" });
    const s = await (await fetch(`${API}/${id}`, { headers: TESTA })).json();
    if (b.azione == "stato" || s.processing_status != "ended") return esci({ stato: s.processing_status, conti: s.request_counts });
    const L = await rpc(chiave, "giro", { lotto: id }), r = await fetch(`${API}/${id}/results`, { headers: TESTA }); if (!r.ok) return esci({ no: "guasto", http: r.status });
    let dollari = 0, errori = 0, scritte = 0, resto = ""; let P: unknown[] = []; const lettore = r.body!.pipeThrough(new TextDecoderStream()).getReader();
    const scrivi = async () => { if (!P.length) return; await rpc(chiave, L.giro == 0 ? "testi" : "scelte", { giro: L.giro, lotto: id, righe: P }); scritte += P.length; P = []; };
    const riga = (t: string) => { if (!t.trim()) return; const x = JSON.parse(t), m = x.result?.message; if (x.result?.type != "succeeded" || !m) { errori++; return; }
      const u = m.usage || {}; dollari += ((u.input_tokens || 0) * .05 + (u.output_tokens || 0) * .25) / 1e6;
      if (L.giro == 0) { P.push({ id: x.custom_id, testo: ((m.content || []) as { type: string; text?: string }[]).filter((c) => c.type == "text").map((c) => c.text).join("\n").slice(0, 8000) }); return; }
      const z = figura(((m.content || []) as { type: string; text?: string }[]).filter((c) => c.type == "text").map((c) => c.text).join("\n")) as Record<string, unknown> | null; if (!z) { errori++; return; }
      P.push({ id: +String(x.custom_id).slice(1), g: z.g, o: z.o || [], m: z.m || 0, b: z.b || null }); };
    for (;;) { const { value, done } = await lettore.read(); if (done) break; resto += value; const V = resto.split("\n"); resto = V.pop() || ""; V.forEach(riga); if (P.length >= 500) await scrivi(); }
    riga(resto); await scrivi(); await rpc(chiave, "fine", { lotto: id, dollari: Math.round(dollari * 1e5) / 1e5, errori }); console.info("[agente-scuola] raccolto", id, scritte, "errori", errori, "dollari", dollari.toFixed(4));
    return esci({ ok: 1, scritte, errori, dollari });
  } catch (e) { console.error("[agente-scuola]", e); return esci({ no: "guasto", perche: String(e).slice(0, 200) }); }
});
