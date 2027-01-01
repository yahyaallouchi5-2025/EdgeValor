// ---------- attesa.ts (v9.760): LA RISPOSTA CON NOTIFICA A CHI E' USCITO DALL'APP ----------
// Ya, 1/1/2027: "chiedo una domanda all'agente, esco (background), app aperta o chiusa: mi deve arrivare una risposta con notifica".
// COME     il terminale da' un codice casuale a ogni domanda. Se l'utente esce, lo dice qui ("uscito"). Quando la risposta e' scritta parte la notifica; al ritorno la chat la ritira (tabella privato.agente_attese).
// RISPOSTE DI CASA  non passano dal server: se dopo 12 secondi nessuno sta scrivendo, la notifica dice solo di tornare, e la chat la mostra subito perche' i dati sono gia' sul dispositivo.
// CHI      solo chi ha acceso le notifiche su quel dispositivo (stesse iscrizioni e stesse chiavi degli alert). Chi torna prima non riceve niente. Mai due notifiche per la stessa domanda.
// TESTO    la prima frase della risposta, senza simboli; se la domanda parla della persona (stipendio, debiti...) niente testo: sullo schermo bloccato non deve comparire.
import webpush from "npm:web-push@3.6.7";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Rpc = (nome: string, corpo: Record<string, unknown>) => Promise<any>;
const TERMINALE = "https://edgevalor.com/terminale/#agente";
export const corto = (s: string | null, n = 150) => { const t = String(s || "").replace(/<[^>]+>|\*\*|[*_`#]/g, "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const k = t.slice(0, n), p = Math.max(k.lastIndexOf(". "), k.lastIndexOf(": ")); return p > 60 ? k.slice(0, p + 1) : k.slice(0, k.lastIndexOf(" ")) + "…"; };

// `subito` = la risposta c'e' gia' (notifica gia' prenotata da "finisce"); altrimenti si aspetta di capire se la sta scrivendo il server
export async function avvisa(rpc: Rpc, id: string, utente: string, l: string, frase: string | null = null, subito = false) {
  try {
    if (!subito) {
      for (let i = 0; i < 4; i++) {
        await new Promise((s) => setTimeout(s, 3000));
        const a = await rpc("agente_attesa", { p_azione: "stato", p_id: id, p_utente: utente });
        if (!a || a.lavora || a.fatto || a.tornata) return;
      }
      const a = await rpc("agente_attesa", { p_azione: "avvisa", p_id: id, p_utente: utente });
      if (!a?.avvisa) return;
    }
    const iscr = (await rpc("allerte_push_di", { p_utente: utente }) || []) as { endpoint: string; p256dh: string; auth: string }[];
    if (!iscr.length) return;
    const k = await rpc("allerte_vapid", {});
    if (!k) return;
    webpush.setVapidDetails("mailto:info@edgevalor.com", k.pubblica, k.privata);
    const en = l == "en", corpo = JSON.stringify({ titolo: en ? "Your answer is ready" : "La risposta è pronta", corpo: corto(frase) || (en ? "Tap to read it in the chat." : "Tocca per leggerla nella chat."), url: TERMINALE, tag: "agente" });
    for (const s of iscr) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, { TTL: 3600 }); }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; await rpc("allerte_push_errore", { p_endpoint: s.endpoint, p_togli: c == 404 || c == 410 }).catch(() => {}); }
    }
  } catch (e) { console.error("[agente-lettore] notifica", String(e).slice(0, 140)); }
}
