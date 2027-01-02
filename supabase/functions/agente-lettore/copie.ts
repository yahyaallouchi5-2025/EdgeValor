// copie.ts - v9.832 UNA FRASE DELLA FONTE INCOLLATA DENTRO LA NOSTRA (giro 62: "…superato il 25 maggio 2026 Milano ha superato il record storico che resisteva da 26 anni…").
// Con la ricerca il modello a volte accoda le parole della pagina a una frase gia' finita, senza punto. Qui si toglie il pezzo incollato, dalla maiuscola alla fine della frase.
//   MINIMO   otto parole di fila uguali alla fonte: meno di cosi' sono nomi e numeri, non una copia
//   DEBUG    log della funzione su Supabase: "frase della fonte tolta"
const parole = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%.,]+/g, " ").replace(/[.,](?!\d)/g, "").trim().split(" ").filter(Boolean);
export function senzaCopie(p: unknown, citati: string, minimo = 8): unknown {
  if (!Array.isArray(p) || !citati) return p;
  const fonte = " " + parole(citati).join(" ") + " ";
  return p.map((x) => {
    if (typeof x != "string") return x;
    // una maiuscola dopo una parola o un numero senza punteggiatura: possibile inizio del pezzo incollato
    for (const m of x.matchAll(/(?<![.!?:;,"«(“]) (?=[A-ZÀ-Ý][^\s]* )/g)) {
      const da = m.index! + 1, resto = x.slice(da), fine = resto.search(/[.!?](?:\s|$)/), pezzo = fine < 0 ? resto : resto.slice(0, fine), w = parole(pezzo);
      if (w.length < minimo || !fonte.includes(" " + w.slice(0, minimo).join(" ") + " ")) continue;
      console.info("[agente-lettore] frase della fonte tolta:", pezzo.slice(0, 120));
      return (x.slice(0, da).trimEnd() + "." + (fine < 0 ? "" : resto.slice(fine + 1))).replace(/\.\.$/, ".");
    }
    return x;
  });
}
