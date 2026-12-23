/* ---------- v9.14 PREZZI PREMIUM E DURATA DELLA PROVA (una sola fonte per tutto il terminale) ----------
   v9.594 LISTINO C (Ya, 24/12/2026): 19,99 EUR al mese oppure 155,88 EUR all'anno in un solo pagamento (12,99 al mese,
   -35%), con rinnovo automatico. Vale dal CAMBIO3. Piani PayPal creati il 24/12/2026 dall'account fondatore.
   STESSI NUMERI in: cot_radar/pagine_pubbliche.py (LISTINO_C) e supabase/functions/email-abbonamento (IMPORTO_C).
   v9.182 LISTINO B (Ya, 04/12/2026): 12,90 EUR al mese oppure 99 EUR all'anno in un solo pagamento (8,25 al mese,
   -36%). Vale dal CAMBIO2; chi si e' abbonato prima resta sul suo piano PayPal e vede il suo prezzo (di(data)).
   Piani PayPal creati da Ya il 04/12/2026 con la funzione paypal (azione crea_piani).
   v9.27 OFFERTA B (Ya, 24/11/2026 sera): 39,99 al mese, 29,99 al mese con l'annuale (359,88); campagne a 19,99 (-33%).
   Piani PayPal a 29,99/299,88 creati il 24/11 e mai usati: restano su PayPal, non piu' proposti.
   Decisione di Ya (24/11/2026): dal 1 dicembre 2026, mezzanotte ora italiana, Premium costa 39,99 EUR al mese oppure
   29,99 EUR al mese con l'annuale (359,88 EUR all'anno) e la prova per chi si registra scende da 14 a 7 giorni.
   Chi si abbona ENTRO il 30/11 tiene il prezzo di allora (27,00 / 19,99) finche' l'abbonamento resta attivo:
   su PayPal resta sul piano vecchio. I piani nuovi sono stati creati il 24/11/2026 (funzione paypal, crea_piani).
   Il cambio avviene da solo all'ora giusta (Date.now()): non serve ripubblicare il sito.
   USO: EB_PREZZI.listino() -> {mensile:{...}, annuale:{...}} attuale; EB_PREZZI.prova() -> 14 o 7 giorni;
        EB_PREZZI.di(dataAbbonamento) -> listino valido per chi si e' abbonato in quella data. */
const EB_PREZZI=(()=>{
 const CAMBIO=Date.parse("2026-12-01T00:00:00+01:00");          // mezzanotte ora italiana (ora solare: +01:00)
 const VECCHI={mensile:{id:"P-5HA71857XX328563CNL7B7XI",mese:"27,00 €",prezzo:"27,00 €",per:"al mese"},
               annuale:{id:"P-89G164691L706501LNL7CALY",mese:"19,99 €",prezzo:"239,88 €",per:"all'anno",risp:26}};
 const NUOVI={mensile:{id:"P-39C31823BE5812743NMDAPZY",mese:"39,99 €",prezzo:"39,99 €",per:"al mese"},
              annuale:{id:"P-74X167397B826891JNMDAP2A",mese:"29,99 €",prezzo:"359,88 €",per:"all'anno",risp:25}};
 // v9.182 listino B
 const CAMBIO2=Date.parse("2026-12-03T00:00:00+01:00");
 const LISTINO_B={mensile:{id:"P-9KR120896W398435TNMI6VPQ",mese:"12,90 €",prezzo:"12,90 €",per:"al mese"},
                  annuale:{id:"P-8R519870CE7724638NMI6VPY",mese:"8,25 €",prezzo:"99,00 €",per:"all'anno",risp:36}};
 // v9.594 listino C
 const CAMBIO3=Date.parse("2026-12-24T00:00:00+01:00");
 const LISTINO_C={mensile:{id:"P-88X90700JD9346333NMWFIPA",mese:"19,99 €",prezzo:"19,99 €",per:"al mese"},
                  annuale:{id:"P-72T81009ES6722408NMWFIPI",mese:"12,99 €",prezzo:"155,88 €",per:"all'anno",risp:35}};
 // v9.594 SALDI SPENTI (id vuoto) finche' Ya non approva la percentuale sul listino C: i valori qui sotto sono del listino B
 // v9.354 SALDI RETTIFICATI SUL LISTINO B (Ya, 11/12/2026: "se ora l'annuale costa 8,25 al mese, deve abbassarsi al
 //   massimo a 5,97"): primo anno 71,64 EUR (5,97 al mese, -27%), dal secondo anno 99,00. Il vecchio piano PayPal
 //   promozionale (P-160435523W6069530NMDAQBI: 239,88 poi 359,88) costava PIU' del listino di oggi: non si propone piu'.
 //   id = piano PayPal nuovo: va creato dal fondatore (funzione paypal, crea_piani {promo:"71.64", annuale:"99.00"}).
 //   Finche' id e' vuoto le campagne con sconto restano spente per tutti (47_blackfriday.js: c.pronta).
 // v9.358 piano PayPal dei saldi creato l'11/12/2026 dall'account fondatore (paypal?azione=crea_piani): primo anno 71,64, poi 99,00
 const PROMO={id:"",mese:"5,97 €",prezzo:"71,64 €",per:"il primo anno",poi:"99,00 €",sconto:"−27%"};
 // v9.20 (Ya) prova di 7 giorni per chi si registra dal 24/11/2026 ore 20:40 (prima 14): stessa data del database
 const PROVA7=Date.parse("2026-11-24T20:40:00+01:00");
 const nuovi=t=>(t==null?Date.now():t)>=CAMBIO;
 const del=t=>t>=CAMBIO3?LISTINO_C:t>=CAMBIO2?LISTINO_B:t>=CAMBIO?NUOVI:VECCHI;          // listino valido all'istante t
 return {CAMBIO,CAMBIO2,CAMBIO3,VECCHI,NUOVI,LISTINO_B,LISTINO_C,PROMO,nuovi:()=>nuovi(),listino:()=>del(Date.now()),
  di:d=>{const t=Date.parse(d||"");return del(isNaN(t)?Date.now():t);},
  // durata della prova per chi si registra adesso (la crea il database: privato.nuovo_utente, stessa data)
  // v9.60 chi arrivava con il link di un amico provava 14 giorni; v9.393 (Ya) 7 giorni per tutti, link compreso
  prova:()=>Date.now()>=PROVA7?7:14};
})();
