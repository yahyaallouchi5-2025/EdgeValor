# Nuovi fornitori: come si insegna un mercato o un dato all'Agente

Una cosa nuova = una scheda `.json` in questa cartella. Al giro successivo del sito l'agente la conosce: nessun altro file da toccare.
Per controllare prima di pubblicare: `python -m cot_radar.forniture` (dice che cosa entra e, se una scheda è sbagliata, perché).

## Un mercato

```json
{"tipo": "mercato", "k": "LITIO", "it": ["litio", "carbonato di litio"], "en": ["lithium"], "art": "il ", "simbolo": "LIT.US", "classe": "metalli"}
```

- `k`: codice in maiuscolo, unico. `it` / `en`: come lo chiama la gente; il primo nome è quello mostrato.
- `art`: articolo italiano con lo spazio (`il `, `la `, `lo `, `i `, `le `) oppure `l'`.
- `simbolo`: il nome del file di candele nel ramo `orari` (`pubblico/d1/LIT.US.json`).
- `premium`: `false` solo se il mercato è aperto anche al piano Basic.

Da qui funzionano: analisi, prezzo, stagionalità dell'anno, stop, leva, strategie, indicatori e candele.

## Un dato

```json
{"tipo": "dato", "id": "noli", "it": ["indice dei noli", "noli marittimi"], "en": ["freight index"], "art": "l'",
 "cosa": ["Quanto costa trasportare merci via nave.", "What it costs to ship goods by sea."],
 "alto": ["Più merci in viaggio: di solito l'economia mondiale accelera.", "More goods moving: usually the world economy speeds up."],
 "basso": ["Meno merci in viaggio: di solito l'economia mondiale rallenta.", "Fewer goods moving: usually the world economy slows."],
 "unita": ["punti", "points"], "dec": 0, "freq": "g", "ritardo": 1, "fonte": "Nome del fornitore",
 "mercati": ["COPPER", "WTI"], "premium": true, "serie": "noli.csv"}
```

- `serie`: file nella stessa cartella, una riga per data: `2026-12-29,1834`. Serve una storia di almeno 60 valori.
- `freq`: `g` giornaliera, `s` settimanale, `m` mensile, `t` trimestrale. `ritardo`: giorni tra la data del dato e quando si è potuto leggere
  (evita che le prove sul passato usino numeri non ancora usciti).
- `mercati`: codici dei mercati su cui provare il legame.

Da qui funzionano: che cos'è, valore di oggi, posizione nella sua storia, record, grafico, legame con ogni mercato misurato in due periodi
separati, e l'uso come ingrediente di un indicatore ("un indicatore sul rame con l'indice dei noli").

## Che cosa viene scartato da solo

Scheda incompleta, date doppie, valori impossibili isolati, dato fermo da troppo tempo. Il motivo è nel registro del giro.
Le licenze restano da verificare con il fornitore prima di mettere qui i suoi dati: il progetto è pubblico.
