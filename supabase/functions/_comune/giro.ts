// ---------- giro.ts (v9.799): CHI PUO' FAR PARTIRE UN GIRO ----------
// PERCHE'  (quinta ispezione, 01/01/2027) queste funzioni stanno su un indirizzo pubblico. Chiunque poteva mandare {"prova": true} e far partire
//          email e notifiche di prova vere, o chiamare il giro completo al posto dell'orologio del database.
// COME     l'orologio (pg_cron) chiama privato.giro('<funzione>'), che aggiunge l'intestazione "x-eb-giro" con una chiave casuale di 64 caratteri
//          generata dentro il database (privato.chiave_giri). Qui la chiave si controlla con la rpc giro_chiave_ok, aperta solo al ruolo di servizio.
//          La chiave non compare nel codice, nei registri, ne' in questo progetto.
// PROVE    le fa solo chi entra nel database: select privato.giro('allerte', '{"prova": true}'::jsonb);
// CAMBIO   update privato.chiave_giri set codice = encode(extensions.gen_random_bytes(32), 'hex');  vale subito, al massimo dopo 10 minuti
const URL_DB = Deno.env.get("SUPABASE_URL")!;
const CHIAVE_DB = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
let buona = "", fino = 0;   // l'ultima chiave riconosciuta, tenuta per 10 minuti: una lettura del database in meno a ogni giro

export async function nostro(req: Request): Promise<boolean> {
  if (req.headers.get("authorization") === `Bearer ${CHIAVE_DB}`) return true;      // un'altra nostra funzione (paypal dopo un pagamento)
  const c = req.headers.get("x-eb-giro") || "";
  if (!/^[0-9a-f]{64}$/.test(c)) return false;
  if (c === buona && Date.now() < fino) return true;
  const r = await fetch(`${URL_DB}/rest/v1/rpc/giro_chiave_ok`, { method: "POST",
    headers: { apikey: CHIAVE_DB, Authorization: `Bearer ${CHIAVE_DB}`, "Content-Type": "application/json" }, body: JSON.stringify({ p: c }) });
  if (!r.ok) throw new Error(`giro_chiave_ok: HTTP ${r.status}`);      // il giro di questo minuto salta, il prossimo riprova
  if ((await r.json()) !== true) return false;
  buona = c; fino = Date.now() + 6e5;
  return true;
}
export const chiuso = () => Response.json({ errore: "non autorizzato" }, { status: 401 });
