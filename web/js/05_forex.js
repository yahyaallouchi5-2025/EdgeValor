/* ---------- coppie ----------
   Tabella completa con filtri; drawTable() la ridisegna a ogni clic su un filtro. */
try{
var F="Tutti";
/* v6.61 CARRY: interessi annui per chi COMPRA la coppia (tasso base - tasso quotata, cot_radar/carry.py).
   Spunta verde = il lato che incassa e' lo stesso del segnale COT; croce rossa = il segnale paga gli interessi. */
// v7.98: il segno di spunta/croce sta PRIMA del numero, cosi' i numeri restano allineati a destra sotto "Carry"
const crCella=p=>{if(p.carry==null)return '<td class="num small">n/d<i class="crnull"></i></td>';const c=p.carry;
 return `<td class="num">${p.carry_cot=="si"?'<i class="crok" title="Carry e COT dalla stessa parte: il segnale incassa gli interessi">&#10003;</i>':p.carry_cot=="no"?'<i class="crno" title="Carry contro il COT: il segnale paga gli interessi">&#10007;</i>':'<i class="crnull"></i>'}<span class="${c>0?"up":c<0?"down":""}">${(c>0?"+":c<0?"\u2212":"")+Math.abs(c).toLocaleString(EB_LOC,{minimumFractionDigits:2,maximumFractionDigits:2})}%</span></td>`;};
function drawTable(){const rows=D.pairs.filter(p=>F=="Tutti"||(F=="Divergenze"?p.div:p.label.includes(F))).slice().sort((a,b)=>b.score-a.score);
 $("ptable").innerHTML=`<tr><th>Coppia</th><th>Posizione</th><th class="num">Finale</th><th></th><th class="num">COT</th><th class="num">Mercato</th><th class="num" title="Interessi annui per chi compra la coppia (tasso base meno tasso quotata)">Carry</th><th>Base</th><th>Quotata</th><th>Divergenza</th><th class="num" title="Correlazione a 52 settimane tra gli acquisti settimanali degli speculatori sulle due valute: vicino a +1 si muovono insieme, vicino a -1 al contrario">Correlazione COT</th></tr>`+
 rows.map(p=>{const s=p.score,w=Math.abs(s)/2,vb=verb(D.assets[p.base].score),vq=verb(D.assets[p.quote].score);
 return `<tr class="clic" data-tv="p:${p.pair}"><td><b>${p.pair}</b>${p.new?' <span class="tag new">nuovo</span>':''}</td><td>${badge(p.label)}</td><td class="num"><b>${fmt(s)}</b></td>
 <td><div class="bar"><i style="left:${s<0?50-w:50}%;width:${w}%;background:${s<0?'var(--s)':'var(--b)'}"></i></div></td>
 <td class="num">${fmt(p.cot)}</td><td class="num">${p.macro==null?'n/d':fmt(p.macro)}</td>${crCella(p)}
 <td class="${vb[1]}">${vb[2]} ${p.base}</td><td class="${vq[1]}">${vq[2]} ${p.quote}</td><td>${p.div?'<span class="tag div">sì</span>':'<span class="small">no</span>'}</td>
 <td class="num">${p.corr==null?'n/d':c2(p.corr).replace(".",typeof EB_LANG!="undefined"&&EB_LANG=="en"?".":",")}</td></tr>`}).join("");}
$("filters").innerHTML=/* v9.628 (Ya, 25/12/2026: "Carry con COT lo eliminiamo, altrimenti dammi un motivo per tenerlo") filtro tolto: lo studio
   storico del terminale (Carry + COT dal 1999: +0,9% l'anno, drawdown -30,6%, verdetto "no") non lo sostiene. La colonna
   Carry resta: dice se il segnale incassa o paga gli interessi. */
["Tutti","STRONG","BUY","SELL","NEUTRO","Divergenze"].map(x=>`<button class="${x==F?'on':''}" data-f="${x}">${({STRONG:"Forti",BUY:"Rialzo",SELL:"Ribasso",NEUTRO:"Neutro"})[x]||x}</button>`).join("");
document.querySelectorAll("#filters button").forEach(b=>b.onclick=()=>{F=b.dataset.f;document.querySelectorAll("#filters button").forEach(x=>x.classList.toggle("on",x==b));drawTable();});
drawTable();
}catch(e){fail('Coppie','pairs',e);}

