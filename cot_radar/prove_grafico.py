# -*- coding: utf-8 -*-
"""
prove_grafico.py - v9.228 PROVE DEL GRAFICO PREMIUM (Ya, 05/12/2026: "non che la pubblichi oggi e domani anomalia").

PERCHE'
  Il controllo visivo (controllo_visivo.py) apre il sito come un visitatore SENZA accesso: davanti c'e' la porta di
  ingresso, quindi il grafico a candele, i prezzi in diretta e gli alert non venivano mai provati da nessun giro
  automatico. Il 05/12/2026 due difetti sono arrivati online proprio li' (a schermo intero il prezzo in diretta si
  fermava e il "+" degli alert non rispondeva): le prove a mano erano fatte solo fuori dallo schermo intero.

COSA FA
  Costruisce la pagina del terminale con i dati dimostrativi (la stessa di "python main.py --demo"), la apre con un
  browser vero come un utente PREMIUM (account finto dentro la pagina: nessun dato vero, nessuna chiamata al database)
  e USA il grafico come farebbe una persona, su PC e su telefono, FUORI e DENTRO lo schermo intero:
    1) il prezzo in diretta si collega, resta collegato e si muove (prezzi finti ogni mezzo secondo);
    2) il "+" sul prezzo apre il menu, "Aggiungi alert" apre la finestra sopra a tutto, "Crea alert" salva;
    3) la linea dell'alert si trascina (salva il nuovo livello) e la X la elimina;
    3b) v9.229 la linea orizzontale dal "+" compare e si salva nell'account (tabella grafici_disegni);
    4) a schermo intero: il grafico copre lo schermo, nome dello strumento, orologio e barra dei disegni sono dentro;
    5) uscendo e chiudendo non resta nulla in giro per la pagina;
    6) piano BASIC: il grafico non si apre, compare la finestra "Passa a Premium" dentro lo schermo.
  Ogni prova fallita si ripete una volta (una rete lenta non deve creare falsi allarmi): se fallisce due volte e' un
  difetto. Il giro "Controllo visivo" (due volte al giorno) le esegue e, se trova qualcosa, FALLISCE: la sorveglianza
  manda l'email privata al fondatore. Vanno lanciate anche a mano PRIMA di ogni pubblicazione che tocca il grafico.

USO: python -m cot_radar.prove_grafico            (tutte le prove; esce con 1 se trova difetti)
DEBUG: PROVE_GRAFICO_FOTO=<cartella> salva una foto dello schermo alla fine di ogni prova.
"""
import json
import os
import re
import sys
import time

from .controllo_visivo import PREPARA

INDIRIZZO = "http://prova.local/t/p.html"          # indirizzo finto: la pagina e' servita dalla memoria
SCHERMI = [("PC", {"viewport": {"width": 1366, "height": 900}}),
           ("Telefono", {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True,
                         "device_scale_factor": 2})]
STRUMENTO = "a:BTC"                                 # crypto: mercato sempre aperto, il tempo reale vale 7 giorni su 7

# prima che la pagina parta: niente guide a schermo e un WebSocket FINTO per il ponte dei prezzi (un prezzo ogni 500 ms).
# Conta aperture, chiusure e prezzi mandati: cosi' si vede se il collegamento resta su o si riapre in continuazione.
PRIMA = PREPARA + r"""(()=>{try{localStorage.setItem("ebNovitaGuida","1");}catch(e){}
 const Vero=window.WebSocket;let n=0;window.__ws={aperti:0,chiusi:0,prezzi:0};
 function Finto(url){const io=this;io.url=url;io.readyState=0;window.__ws.aperti++;
  setTimeout(()=>{if(io.readyState==3)return;io.readyState=1;io.onopen&&io.onopen({});
   io._t=setInterval(()=>{if(io.readyState!=1)return;const s=decodeURIComponent((/[?&]s=([^&]+)/.exec(url)||[])[1]||"").split(",")[0];
    window.__ws.prezzi++;io.onmessage&&io.onmessage({data:JSON.stringify({s,p:42000+(n++%40),t:Math.floor(Date.now()/1000)})});},500);},60);}
 Finto.prototype.send=function(){};
 Finto.prototype.close=function(){if(this.readyState==3)return;this.readyState=3;clearInterval(this._t);window.__ws.chiusi++;this.onclose&&this.onclose({});};
 const W=function(url,p){return /prezzi-ws/.test(String(url))?new Finto(String(url)):(p===undefined?new Vero(url):new Vero(url,p));};
 W.CONNECTING=0;W.OPEN=1;W.CLOSING=2;W.CLOSED=3;W.prototype=Vero.prototype;window.WebSocket=W;})();"""

# dopo il caricamento: account PREMIUM finto con un piccolo database in memoria per gli alert (window.__db = registro
# delle chiamate). ebLiveOk.rinnova() richiede di nuovo il permesso dei prezzi in diretta, come dopo un accesso.
ACCOUNT = r"""()=>{const A=window.ebAccount||{},DB={allerte:[],seq:100};window.__db=[];
 window.ebAccount=Object.assign(A,{premium:()=>true,token:async()=>"prova",rpc:async n=>n=="mio_prezzi_live"?true:null,
  db:async(u,o)=>{const m=(o&&o.method)||"GET";window.__db.push(m+" "+u);
   if(/^allerte/.test(u)){
    if(m=="GET")return DB.allerte.map(a=>Object.assign({},a));
    if(m=="POST"){DB.allerte.unshift(Object.assign({id:++DB.seq,attiva:true,scattata:null,valore:null,creata:new Date().toISOString()},JSON.parse(o.body)));return null;}
    const id=+(/id=eq\.(\d+)/.exec(u)||[])[1],a=DB.allerte.find(x=>x.id==id);
    if(m=="PATCH"){if(!a)return [];Object.assign(a,JSON.parse(o.body));return [Object.assign({},a)];}
    if(m=="DELETE"){DB.allerte=DB.allerte.filter(x=>x.id!=id);return null;}}
   return m=="GET"?[]:null;}});
 window.ebLiveOk&&ebLiveOk.rinnova&&ebLiveOk.rinnova();}"""

# misure lette dalla pagina (riquadri in pixel dello schermo; null = elemento assente o senza spazio)
STATO = r"""()=>{const W=document.querySelector(".vfc-w");if(!W)return null;
 const q=s=>{const e=W.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return r.width||r.height?{x:r.left,y:r.top,w:r.width,h:r.height}:null;};
 const rt=window.ebCandele&&ebCandele.tempoReale?ebCandele.tempoReale():{};const fin=document.querySelector(".alw");
 let sopra=null;if(fin){const b=fin.querySelector("input")||fin,r=b.getBoundingClientRect(),su=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);sopra=!!(su&&fin.contains(su));}
 const wr=W.getBoundingClientRect();
 return {vw:innerWidth,vh:innerHeight,pieno:W.classList.contains("vfc-full"),nelBody:W.parentNode===document.body,nellaScheda:!!W.closest("#tvchart"),
  finestra:{x:wr.left,y:wr.top,w:wr.width,h:wr.height},g:q(".vfc-g"),piu:q(".vfc-yadd"),voce:q('.vfc-alm [data-a="al"]'),
  etichetta:q(".vfc-ale rect"),cestino:q(".vfc-aldel"),linee:W.querySelectorAll("line.vfc-al").length,
  nome:q(".vfc-nome"),nomeTesto:(W.querySelector(".vfc-nome")||{}).textContent||"",orologio:q(".vfc-clk"),barra:q(".vfc-dt"),tasto:q("[data-f]"),
  attivo:!!rt.attivo,ws:Object.assign({},window.__ws),stato:(lb=>lb?(lb.getAttribute("aria-label")||lb.textContent||"")+(lb.querySelector(".vfc-std.rit")?" [R]":""):"")(W.querySelector(".vfc-lb")||document.querySelector("#tvmodal .vfc-lb,.azbarra .vfc-lb")),
  alw:!!fin,alwSopra:sopra,db:(window.__db||[]).slice(),html:document.documentElement.classList.contains("vfcaperto"),
  larga:Math.max(document.documentElement.scrollWidth,innerWidth)>innerWidth+2};}"""

CREA = r"""()=>{const b=[...document.querySelectorAll(".alw button")].find(x=>/Crea alert/.test(x.textContent));if(!b)return null;
 const r=b.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}"""


def pagina_locale():
    """La pagina del terminale con i dati dimostrativi (nessuna rete, nessuna chiave)."""
    from . import demo, pagina
    return pagina.build(demo.demo_data, demo=True, sito=False)[0]


def _centro(r):
    return r["x"] + r["w"] / 2, r["y"] + r["h"] / 2


class _Mano:
    """Tocchi e trascinamenti veri: dito (telefono) o mouse (PC)."""

    def __init__(self, ctx, pg, telefono):
        self.pg, self.tel = pg, telefono
        self.cdp = ctx.new_cdp_session(pg) if telefono else None

    def tocca(self, x, y, pausa=700):
        if self.tel:
            self.pg.touchscreen.tap(x, y)
        else:
            self.pg.mouse.move(x, y)
            self.pg.mouse.click(x, y)
        self.pg.wait_for_timeout(pausa)

    def punta(self, x, y):
        """Mostra il mirino in un punto del grafico (dito: un tocco; mouse: basta passarci sopra)."""
        if self.tel:
            self.pg.touchscreen.tap(x, y)
        else:
            self.pg.mouse.move(x - 30, y - 10)
            self.pg.mouse.move(x, y, steps=4)
        self.pg.wait_for_timeout(500)

    def trascina(self, x, y, dy):
        passi = 8
        if self.tel:
            t = lambda tipo, px, py: self.cdp.send("Input.dispatchTouchEvent", {
                "type": tipo, "touchPoints": [] if tipo == "touchEnd" else [{"x": px, "y": py}]})
            t("touchStart", x, y)
            for i in range(1, passi + 1):
                t("touchMove", x, y + dy * i / passi)
                self.pg.wait_for_timeout(25)
            t("touchEnd", 0, 0)
        else:
            self.pg.mouse.move(x, y)
            self.pg.mouse.down()
            for i in range(1, passi + 1):
                self.pg.mouse.move(x, y + dy * i / passi)
                self.pg.wait_for_timeout(25)
            self.pg.mouse.up()
        self.pg.wait_for_timeout(900)


def _apri(br, html, opz):
    """Contesto del browser con la pagina locale servita dalla memoria e il database vero irraggiungibile."""
    ctx = br.new_context(timezone_id="Europe/Rome", locale="it-IT", **opz)
    # condizioni d'uso gia' accettate: la finestra "Prima di entrare" coprirebbe la pagina. La versione va letta dalla
    # pagina stessa (25_consenso.js la confronta alla lettera), cosi' la prova non scade quando le condizioni cambiano
    m = re.search(r'CONSENSO_VERSIONE="([^"]+)"', html)
    consenso = ('try{localStorage.setItem("eb_consenso",JSON.stringify({versione:%s,data:"prova"}));}catch(e){}'
                % json.dumps(m.group(1))) if m else ""
    ctx.add_init_script(PRIMA + consenso)
    # nessuna prova deve toccare il database o le funzioni vere: rispondono a vuoto. Solo il "prezzo di adesso"
    # (registra-ore?prezzo=, usato dalla finestra dell'alert e dal prezzo di riserva) risponde con un prezzo finto
    ctx.route("https://*.supabase.co/**", lambda r: r.fulfill(
        status=200, content_type="application/json",
        body=json.dumps({"p": 42010.0, "prev": 41800.0, "t": int(time.time())}) if "registra-ore?prezzo=" in r.request.url else "{}"))
    ctx.route("**/live/live.json*", lambda r: r.fulfill(status=200, content_type="application/json",
                                                         body=json.dumps({"quando": 0, "graf": {}})))
    ctx.route("http://prova.local/**", lambda r: r.fulfill(status=200, content_type="text/html", body=html)
              if r.request.url.split("?")[0] == INDIRIZZO else r.fulfill(status=404, body=""))
    pg = ctx.new_page()
    errori = []
    pg.on("pageerror", lambda e: errori.append(str(e)[:160]))
    pg.goto(INDIRIZZO, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    return ctx, pg, errori


def _foto(pg, nome):
    cartella = os.environ.get("PROVE_GRAFICO_FOTO")
    if cartella:
        try:
            pg.screenshot(path=os.path.join(cartella, nome.replace(" ", "_").replace(",", "") + ".png"))
        except Exception:
            pass


def prova_premium(br, html, schermo, opz, pieno):
    """Una prova completa del grafico Premium su uno schermo, fuori (pieno=False) o dentro lo schermo intero."""
    dove = "Grafico Premium %s, %s" % (schermo, "schermo intero" if pieno else "nella scheda")
    out = []
    ctx, pg, errori = _apri(br, html, opz)
    mano = _Mano(ctx, pg, schermo == "Telefono")
    S = lambda: pg.evaluate(STATO)
    try:
        pg.evaluate(ACCOUNT)
        pg.evaluate("s=>apriGrafico(s)", STRUMENTO)
        try:
            pg.wait_for_selector(".vfc-w .vfc-g svg", state="attached", timeout=25000)
        except Exception:
            return [dove + ": candele non disegnate entro 25 secondi"]
        pg.wait_for_timeout(1200)
        coperto = pg.evaluate(r"""()=>{const b=document.querySelector(".vfc-w [data-f]");if(!b)return "tasto dello schermo intero assente";
          const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return e&&(b===e||b.contains(e))?"":"grafico coperto da "+(e?(e.id||e.className||e.tagName):"nulla");}""")
        if coperto:
            return ["%s: %s" % (dove, str(coperto)[:80])]
        if pieno:
            mano.tocca(*_centro(S()["tasto"]), pausa=900)
            s = S()
            if not (s["pieno"] and s["nelBody"]):
                return [dove + ": lo schermo intero non si apre"]
            if s["finestra"]["w"] < s["vw"] - 2 or s["finestra"]["h"] < s["vh"] - 2:
                out.append("il grafico non copre lo schermo (%d x %d su %d x %d)" % (
                    s["finestra"]["w"], s["finestra"]["h"], s["vw"], s["vh"]))
            if not s["nome"] or not s["nomeTesto"].strip():
                out.append("nome dello strumento assente a schermo intero")
            for chiave, nome in (("orologio", "orologio"), ("barra", "barra dei disegni"), ("nome", "nome dello strumento")):
                r = s[chiave]
                if r and (r["x"] < -1 or r["y"] < -1 or r["x"] + r["w"] > s["vw"] + 1 or r["y"] + r["h"] > s["vh"] + 1):
                    out.append("%s fuori dallo schermo" % nome)
        elif S()["nome"]:
            out.append("nome dello strumento doppio (c'e' gia' il titolo della scheda)")

        # 1) PREZZO IN DIRETTA: si collega, resta collegato (nessuna riapertura) e manda prezzi
        for _ in range(20):
            if S()["attivo"]:
                break
            pg.wait_for_timeout(500)
        s0 = S()
        if not s0["attivo"]:
            out.append("prezzo in diretta non collegato")
        else:
            pg.wait_for_timeout(12000)
            s1 = S()
            if not s1["attivo"] or s1["ws"]["chiusi"] != s0["ws"]["chiusi"]:
                out.append("prezzo in diretta: il collegamento si chiude da solo (%d chiusure in 12 secondi)" % (
                    s1["ws"]["chiusi"] - s0["ws"]["chiusi"]))
            if s1["ws"]["prezzi"] - s0["ws"]["prezzi"] < 12:
                out.append("prezzo in diretta: arrivati solo %d prezzi in 12 secondi" % (s1["ws"]["prezzi"] - s0["ws"]["prezzi"]))
            # v9.759 lo stato sta accanto al nome del mercato, quindi fuori dalla finestra del grafico: si cerca li'
            # v9.420 dalla v9.409 la testata mostra solo il pallino (e la R se in ritardo): lo stato completo e' nel
            #   fumetto/aria-label ("Mercato aperto · prezzi in diretta"). In diretta = testo giusto E nessuna R.
            if "in diretta" not in s1["stato"].lower() or "[R]" in s1["stato"]:
                out.append('prezzo in diretta: lo stato dice "%s" invece di "prezzi in diretta"' % s1["stato"].strip()[:60])

        # 2) ALERT DAL "+": mirino -> "+" -> menu -> finestra sopra a tutto -> "Crea alert" -> salvato
        g = S()["g"]
        mano.punta(g["x"] + g["w"] * 0.55, g["y"] + g["h"] * 0.30)
        s = S()
        if not s["piu"]:
            out.append('il "+" sul prezzo non compare')
        else:
            mano.tocca(*_centro(s["piu"]))
            s = S()
            if not s["voce"]:
                out.append('il "+" non apre il menu (alert e linea orizzontale)')
            else:
                mano.tocca(*_centro(s["voce"]), pausa=1000)
                s = S()
                if not s["alw"]:
                    out.append('"Aggiungi alert" non apre la finestra')
                elif not s["alwSopra"]:
                    out.append("la finestra dell'alert resta sotto il grafico")
                else:
                    b = pg.evaluate(CREA)
                    if not b:
                        out.append('pulsante "Crea alert" assente')
                    else:
                        mano.tocca(*_centro(b), pausa=1600)
                        s = S()
                        if not any(x.startswith("POST allerte") for x in s["db"]):
                            out.append('"Crea alert" non salva')
                        elif s["linee"] != 1:
                            out.append("la linea dell'alert appena creato non compare sul grafico")

        pg.evaluate("()=>{const x=document.querySelector('.alw .alw-x');x&&x.click();}")
        # 3) TRASCINARE E ELIMINARE la linea dell'alert
        s = S()
        if s["etichetta"] and s["linee"] == 1:
            x, y = _centro(s["etichetta"])
            giu = y - 70 < s["g"]["y"] + 30
            mano.trascina(x, y, 70 if giu else -70)
            s = S()
            if not any(v.startswith("PATCH allerte?id=eq.") for v in s["db"]):
                out.append("la linea dell'alert non si trascina (livello non salvato)")
            if not s["cestino"]:
                out.append("la X per eliminare l'alert non compare")
            else:
                mano.tocca(*_centro(s["cestino"]), pausa=900)
                s = S()
                if not any(v.startswith("DELETE allerte?id=eq.") for v in s["db"]) or s["linee"]:
                    out.append("la X non elimina l'alert")
        # 4) v9.229 DISEGNO DAL "+" ("Disegna una linea orizzontale"): compare e si salva nell'account (grafici_disegni)
        g = S()["g"]
        mano.punta(g["x"] + g["w"] * 0.5, g["y"] + g["h"] * 0.45)
        s = S()
        if s["piu"]:
            mano.tocca(*_centro(s["piu"]))
            li = pg.evaluate("""()=>{const e=document.querySelector('.vfc-alm [data-a="li"]');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}""")
            if not li:
                out.append('il "+" non offre la linea orizzontale')
            else:
                mano.tocca(*_centro(li), pausa=2200)
                if not any(v.startswith("POST grafici_disegni") for v in S()["db"]):
                    out.append("il disegno non si salva nell'account")
        if S()["larga"]:
            out.append("pagina piu' larga dello schermo")
        _foto(pg, dove)

        # 5) USCITA: il grafico torna nella scheda e chiudendo non resta nulla
        if pieno:
            mano.tocca(*_centro(S()["tasto"]), pausa=800)
            s = S()
            if s["pieno"] or not s["nellaScheda"] or s["html"]:
                out.append("uscendo dallo schermo intero il grafico non torna nella scheda")
        pg.evaluate("()=>chiudiGrafico()")
        pg.wait_for_timeout(500)
        if pg.evaluate("()=>document.querySelectorAll('body>.vfc-w').length+(document.documentElement.classList.contains('vfcaperto')?1:0)"):
            out.append("chiudendo il grafico restano pezzi sulla pagina")
    except Exception as e:
        out.append("prova interrotta (%s: %s)" % (type(e).__name__, str(e)[:90]))
    finally:
        out += ["errore JavaScript: " + e for e in errori[:3]]
        ctx.close()
    return ["%s: %s" % (dove, p) for p in out]


def prova_basic(br, html, schermo, opz):
    """Piano Basic: il grafico a candele non si apre, compare la finestra "Passa a Premium" dentro lo schermo."""
    dove = "Grafico Basic %s" % schermo
    marca = "const EB_PREMIUM=!!D.premium;"
    if marca not in html:
        return [dove + ": prova non eseguibile (riga EB_PREMIUM non trovata in 01_base.js)"]
    out = []
    ctx, pg, errori = _apri(br, html.replace(marca, "const EB_PREMIUM=false;"), opz)
    try:
        pg.evaluate("()=>apriGrafico('p:EURUSD')")
        pg.wait_for_timeout(900)
        s = pg.evaluate(r"""()=>{const m=document.getElementById("tvmodal"),b=document.querySelector(".tvlock .tvlock-b"),r=b&&b.getBoundingClientRect();
          return {grafico:!!(m&&!m.hidden)||!!document.querySelector(".vfc-w"),blocco:!!b,dentro:!!r&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
           premium:!!(b&&b.querySelector("[data-premium]")),chiudi:!!(b&&b.querySelector(".tvlock-x"))};}""")
        if s["grafico"]:
            out.append("il grafico si apre anche al piano Basic")
        if not s["blocco"]:
            out.append('la finestra "Passa a Premium" non compare')
        else:
            if not s["dentro"]:
                out.append('la finestra "Passa a Premium" esce dallo schermo')
            if not s["premium"]:
                out.append('pulsante "Passa a Premium" assente')
            if not s["chiudi"]:
                out.append("la finestra Premium non ha la X per chiudere")
            else:
                pg.evaluate("()=>document.querySelector('.tvlock .tvlock-x').click()")
                pg.wait_for_timeout(300)
                if pg.evaluate("()=>!!document.querySelector('.tvlock')"):
                    out.append("la finestra Premium non si chiude")
        _foto(pg, dove)
    except Exception as e:
        out.append("prova interrotta (%s: %s)" % (type(e).__name__, str(e)[:90]))
    finally:
        out += ["errore JavaScript: " + e for e in errori[:3]]
        ctx.close()
    return ["%s: %s" % (dove, p) for p in out]


def controlla(html=None, schermi=SCHERMI):
    """Tutte le prove; restituisce l'elenco dei difetti (vuoto = tutto a posto). Ogni prova fallita si ripete una volta."""
    from playwright.sync_api import sync_playwright
    html = html or pagina_locale()
    prove = []
    for nome, opz in schermi:
        for pieno in (False, True):
            prove.append(lambda br, n=nome, o=opz, p=pieno: prova_premium(br, html, n, o, p))
        prove.append(lambda br, n=nome, o=opz: prova_basic(br, html, n, o))
    difetti = []
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        for prova in prove:
            esito = prova(br)
            if esito:
                esito = prova(br)          # seconda e ultima occasione: un difetto vero si ripete
            difetti += esito
        br.close()
    return difetti


def main(argv):
    difetti = controlla()
    testo = "\n".join("- " + d for d in difetti) if difetti else "Grafico Premium: tutte le prove superate."
    print(testo)
    riep = os.environ.get("GITHUB_STEP_SUMMARY")
    if riep:
        with open(riep, "a", encoding="utf-8") as f:
            f.write("## Prove del grafico Premium\n\n" + testo + "\n")
    return 1 if difetti else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
