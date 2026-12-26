/* ---------- lingua_base.js - v9.638 LA LINGUA PER CHI USA L'ITALIANO (pagina piu' leggera) ----------
   PERCHE': il dizionario inglese (web/js/00a-00t_lingua.js, circa 700 KB, 240 compressi) viaggiava dentro la pagina anche
   verso chi usa l'italiano, cioe' quasi tutti: il 17% del peso a ogni apertura. Ora SUL SITO la pagina porta solo questo
   file (poche righe) e il dizionario sta in un file a parte (terminale/lingua_en.js), scaricato solo da chi ha scelto
   l'inglese. Sul PC (pagina locale, senza internet) non cambia nulla: il dizionario resta dentro la pagina.
   FLUSSO: cot_radar/pagina.py template() chiude i file della lingua tra due segni; main.py (solo sito) chiama
   pagina.separa_lingua(): al loro posto mette QUESTO file e scrive lingua_en.js. Il caricatore (web/index.html), se la
   lingua scelta e' l'inglese, scarica il dizionario e lo rimette al suo posto prima di avviare il terminale.
   COSA DEVE DEFINIRE: gli stessi nomi dei file della lingua (prova: tests/test_lingua_separata_9638.py), con il
   comportamento dell'italiano: nessuna traduzione.
   SE IL DIZIONARIO NON ARRIVA (rete, file mancante): la pagina parte in italiano, la scelta dell'utente resta salvata
   (al prossimo caricamento si riprova) e il guasto finisce nel Registro anomalie.
   DEBUG: in console "[EdgeValor] lingua: italiano (dizionario inglese non caricato)". */
const EB_LANG="it",EB_LOC="it-IT";
document.documentElement.lang=EB_LANG;
const EB_EN={},EB_RX=[],EB_GG={},EB_MESI_IT={},EB_GG_IT={},EB_FESTE_IT={},EB_BORSE_IT={},EB_FR=[];
function T(it){return it;}
function ebMese(m){return m;}
function ebBorse(t){return t;}
function ebFrasi(s){return s;}
// selettore IT / EN (stesso codice di 00t_lingua.js): chi sceglie l'inglese ricarica la pagina, che scarica il dizionario
try{document.querySelectorAll("[data-lang]").forEach(b=>{b.classList.toggle("on",b.dataset.lang==EB_LANG);b.setAttribute("aria-pressed",b.dataset.lang==EB_LANG);
 b.onclick=()=>{if(b.dataset.lang==EB_LANG)return;try{localStorage.setItem("ebLang",b.dataset.lang);}catch(e){}location.reload();};});}catch(e){console.warn("[EdgeValor] lingua: selettore non collegato",e);}
window.ebTr=s=>s;
window.ebLingua={lang:EB_LANG};
if(window.__ebDizKo){console.warn("[EdgeValor] lingua: italiano (dizionario inglese non caricato)");
 setTimeout(()=>{try{if(window.ebErrore)ebErrore("Lingua: dizionario inglese non caricato","pagina mostrata in italiano");}catch(e){}},5000);}
