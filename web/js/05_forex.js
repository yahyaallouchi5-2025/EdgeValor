/* ---------- coppie ----------
   Tabella completa con filtri; drawTable() la ridisegna a ogni clic su un filtro. */
try{
var F="Tutti";
/* v6.61 CARRY: interessi annui per chi COMPRA la coppia (tasso base - tasso quotata, cot_radar/carry.py).
   Spunta verde = il lato che incassa e' lo stesso del segnale COT; croce rossa = il segnale paga gli interessi. */
// v7.98: il segno di spunta/croce sta PRIMA del numero, cosi' i numeri restano allineati a destra sotto "Carry"
const crCella=p=>{if(p.carry==null)return '<td class="num small">n/d<i class="crnull"></i></td>';const c=p.carry;
 return `<td class="num">${p.carry_cot=="si"?'<i class="crok" title="Carry e COT dalla stessa parte: il segnale incassa gli interessi">&#10003;</i>':p.carry_cot=="no"?'<i class="crno" title="Carry contro il COT: il segnale paga gli interessi">&#10007;</i>':'<i class="crnull"></i>'}<span class="${c>0?"up":c<0?"down":""}">${(c>0?"+":c<0?"\u2212":"")+Math.abs(c).toLocaleString(EB_LOC,{minimumFractionDigits:2,maximumFractionDigits:2})}%</span></td>`;};
/* v9.654 (Ya, 27/12/2026: giro da analista) TABELLA CHE DICE QUALCOSA ANCHE NELLE SETTIMANE PIATTE.
   - Se nessuna coppia ha un segnale (tutte "Neutro") una riga in testa lo dice, col punteggio piu' alto e la soglia:
     33 "Neutro" di fila sembravano un guasto. La soglia e' config.NORMAL (25), la stessa del motore.
   - La colonna Divergenza compare solo se almeno una coppia ce l'ha: 33 "no" di fila sono rumore.
   - I filtri senza risultati restano visibili ma spenti. */
// v9.657 stessa regola per la colonna Mercato: dalla v9.656 una coppia ce l'ha solo se il modello e' affidabile su
//   ENTRAMBE le valute; se nessuna coppia ce l'ha la colonna (33 trattini) non si mostra.
const FX_SOGLIA=25,FX_MKT=D.pairs.some(p=>p.macro!=null),FX_DIV=D.pairs.some(p=>p.div),FX_SEGN=D.pairs.filter(p=>p.label!="NEUTRO").length;
function fxStato(){const el=$("fxstato");if(!el)return;if(!D.pairs.length||FX_SEGN){el.hidden=true;return;}
 const m=D.pairs.reduce((a,p)=>Math.abs(p.score)>Math.abs(a.score)?p:a,D.pairs[0]);
 el.hidden=false;el.innerHTML=`<b>Nessuna coppia con segnale questa settimana.</b> <span>Punteggio più forte: ${m.pair} ${m.score<0?"\u2212":"+"}${Math.round(Math.abs(m.score))}, soglia ${FX_SOGLIA}.</span>`;
 console.log("[EdgeValor] forex: settimana senza segnali, massimo",m.pair,m.score);}
// v9.690 (analisi UI/UX del 29/12/2026) la barra sta SOTTO il numero del Finale, nella stessa cella: prima aveva una colonna
//   sua che su telefono usciva a meta' dal bordo e su computer spingeva fuori l'ultima colonna. Le colonne COT e Mercato si
//   mostrano solo quando almeno una coppia usa anche il punteggio di mercato (FX_MKT): senza, COT e Finale sono lo stesso
//   numero scritto due volte. DEBUG (F12): FX_MKT dice quale delle due tabelle si sta vedendo.
function drawTable(){const rows=D.pairs.filter(p=>F=="Tutti"||(F=="Divergenze"?p.div:p.label.includes(F))).slice().sort((a,b)=>b.score-a.score);
 $("ptable").innerHTML=`<tr><th>Coppia</th><th>Posizione</th><th class="num">Finale</th>${FX_MKT?'<th class="num">COT</th><th class="num">Mercato</th>':""}<th class="num">Carry</th><th>Base</th><th>Quotata</th>${FX_DIV?"<th>Divergenza</th>":""}<th class="num" title="Correlazione a 52 settimane tra gli acquisti settimanali degli speculatori sulle due valute: vicino a +1 si muovono insieme, vicino a -1 al contrario">Correlazione COT</th></tr>`+
 rows.map(p=>{const s=p.score,w=Math.abs(s)/2,vb=verb(D.assets[p.base].score),vq=verb(D.assets[p.quote].score);
 return `<tr class="clic" data-tv="p:${p.pair}"><td><b>${p.pair}</b>${p.new?' <span class="tag new">nuovo</span>':''}</td><td>${badge(p.label)}</td><td class="num fxfin"><b>${fmt(s)}</b><span class="bar"><i style="left:${s<0?50-w:50}%;width:${w}%;background:${s<0?'var(--s)':'var(--b)'}"></i></span></td>
 ${!FX_MKT?"":`<td class="num">${fmt(p.cot)}</td><td class="num">${p.macro==null?'<span class="small" title="Modello macro non affidabile su questa coppia: conta solo il COT">&ndash;</span>':fmt(p.macro)}</td>`}${crCella(p)}
 <td class="${vb[1]}">${vb[2]} ${p.base}</td><td class="${vq[1]}">${vq[2]} ${p.quote}</td>${FX_DIV?`<td>${p.div?'<span class="tag div">sì</span>':'<span class="small">no</span>'}</td>`:""}
 <td class="num">${p.corr==null?'n/d':c2(p.corr).replace("-","−").replace(".",typeof EB_LANG!="undefined"&&EB_LANG=="en"?".":",")}</td></tr>`}).join("");}
$("filters").innerHTML=/* v9.628 (Ya, 25/12/2026: "Carry con COT lo eliminiamo, altrimenti dammi un motivo per tenerlo") filtro tolto: lo studio
   storico del terminale (Carry + COT dal 1999: +0,9% l'anno, drawdown -30,6%, verdetto "no") non lo sostiene. La colonna
   Carry resta: dice se il segnale incassa o paga gli interessi. */
["Tutti","STRONG","BUY","SELL","NEUTRO","Divergenze"].map(x=>`<button class="${x==F?'on':''}" data-f="${x}"${x!="Tutti"&&!D.pairs.some(p=>x=="Divergenze"?p.div:p.label.includes(x))?" disabled":""}>${({STRONG:"Forti",BUY:"Rialzo",SELL:"Ribasso",NEUTRO:"Neutro"})[x]||x}</button>`).join("");
document.querySelectorAll("#filters button").forEach(b=>b.onclick=()=>{F=b.dataset.f;document.querySelectorAll("#filters button").forEach(x=>x.classList.toggle("on",x==b));drawTable();});
drawTable();fxStato();
}catch(e){fail('Coppie','pairs',e);}

