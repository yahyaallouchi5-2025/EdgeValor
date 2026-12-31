# -*- coding: utf-8 -*-
"""Che cosa racconta un comunicato 8-K: dal testo delle voci al TIPO di fatto. Regole scritte a mano, precisione prima della copertura:
se non e' chiaro resta "altro". Le usa il lettore delle mosse (cot_radar/mosse.py). Provate su 57.947 comunicati dal 2010 (studi/notizie)."""
import re
I = re.I | re.S
CEO = r"(?:Chief Executive Officer|\bCEO\b|Co-Chief Executive)"
CFO = r"(?:Chief Financial Officer|\bCFO\b)"
VIA = r"(?:resign(?:ed|ation|s|ing)?|retire(?:d|ment|s)?|retiring|step(?:ped|s|ping)? down|depart(?:ed|ure|s|ing)?|terminat(?:ed|ion)|separat(?:ed|ion)|will (?:leave|cease)|ceas(?:ed|e|ing) to serve|transition(?:ed|ing|s)? (?:from|out of)|passed away|no longer serv)"
NUOVO = r"(?:appoint(?:ed|ment|s)?|named|elected|promot(?:ed|ion)|succeed(?:ed|s)?|will (?:become|assume|serve as)|hired)"
SUBITO = r"(?:effective immediately|with immediate effect|without cause|terminated (?:for|his|her|the employment)|mutual(?:ly)? agree)"
def pul(t):
    t = re.sub(r"^\s*(?:Item\s*)?Departure of Directors or (?:Certain|Principal) Officers;?.{0,170}?(?:Certain Officers\.?|Officers\.)", "", t, flags=re.I)
    return re.sub(r"\s+", " ", t)
def vicino(a, b, t, n=160):
    """a e b nella stessa frase, entro n caratteri"""
    for f in re.split(r"(?<=[a-z\d\)”\"])\.\s+(?=[A-Z])", t):
        if re.search(a, f, I) and re.search(b, f, I):
            for x in re.finditer(a, f, I):
                z = f[max(0, x.start() - n): x.end() + n]
                if re.search(b, z, I): return True
    return False
def carica_nostra(T, ruolo, verbo, nome, n=130):
    """il verbo (lascia, nominato) riguarda il CEO/CFO DI QUESTA azienda? Un consigliere che e' "CEO of Verizon" non conta, e nemmeno il "CEO - Beauty"."""
    primo = re.split(r"[\s,.]", nome.strip())[0].lower() if nome else "\0"
    for f in re.split(r"(?<=[a-z\d\)”\"])\.\s+(?=[A-Z\(])", T):
        for m in re.finditer(ruolo, f, I):
            dopo = f[m.end(): m.end() + 70]; x = re.match(r"\s*(?:\(“?CEO”?\)|\(“?CFO”?\))?\s*(?:,\s*)?(?:(of|at|for|–|-|—)\s+)(?:the\s+)?([A-Za-z][\w&.’']*)", dopo)
            if x and x.group(2).lower().rstrip("’'s.") not in ("company", "registrant", "corporation", "board", "bank", "partnership", "general", "trust", "its", "our", "both", primo) and not x.group(2).lower().startswith(primo): continue
            if re.search(r"\bformer(?:ly)?\b.{0,30}$|\bserved as .{0,20}$", f[max(0, m.start() - 45): m.start()], I) and verbo == NUOVO: continue
            z = f[max(0, m.start() - n): m.end() + n]
            if verbo == NUOVO and re.search(r"report(?:ing|s) (?:directly )?to\b.{0,60}$|initial appointment.{0,40}$", f[max(0, m.start() - 90): m.start()], I): continue
            if re.search(verbo, z, I) and not re.search(r"resign\w* (?:from|as) (?:the|a|its) (?:board|director|member)|as a (?:director|member of the board)", z, I): return True
    return False
def tipi(voci, nome=""):
    """{voce: testo} -> insieme dei tipi"""
    o = set()
    for v, t in voci.items():
        t = pul(t); T = t[:1500]
        if v == "5.02":
            c, f = re.search(CEO, T), re.search(CFO, T)
            if c and carica_nostra(T, CEO, VIA, nome): o.add("ceo_via")
            if c and carica_nostra(T, CEO, NUOVO, nome, 110): o.add("ceo_nuovo")
            if f and carica_nostra(T, CFO, VIA, nome): o.add("cfo_via")
            if f and carica_nostra(T, CFO, NUOVO, nome, 110): o.add("cfo_nuovo")
            if o & {"ceo_via", "cfo_via"} and re.search(SUBITO, T, I): o.add("via_improvvisa")
            if not o & {"ceo_via", "ceo_nuovo", "cfo_via", "cfo_nuovo"}:
                if re.search(r"(?:board of directors|\bboard\b).{0,120}(?:elect|appoint)|(?:elect|appoint).{0,120}(?:director|board)", T, I): o.add("consiglio")
                elif re.search(r"(?:compensation|salary|bonus|incentive plan|equity (?:award|grant)|restricted stock|retention)", T, I): o.add("compensi")
        elif v in ("1.01", "8.01", "7.01", "2.01", "3.02", "1.02"):
            if re.search(r"agreement and plan of merger|merger agreement|definitive agreement to (?:acquire|be acquired)|tender offer|business combination agreement|scheme of arrangement|transaction agreement", T, I) and v != "2.01":
                if re.search(r"(?:terminat\w+|abandon\w+).{0,80}(?:merger|transaction) agreement|(?:merger|transaction) agreement.{0,60}(?:was|has been|been) terminated", T, I): o.add("fusione_saltata")
                elif v == "1.01":
                    if re.search(r"(?:each|outstanding) (?:issued and outstanding )?share of (?:the )?(?:company['’]?s? )?common stock.{0,260}(?:converted into|cancelled|right to receive)|with and into the company|the company (?:will (?:survive|continue)|surviving|continuing) as (?:a|an) (?:wholly|indirect|direct)|acquire all of the (?:issued and )?outstanding (?:shares|common stock) of the company", T, I): o.add("fusione_preda")
                    else: o.add("fusione_compra")
                else: o.add("fusione_passi")
            if re.search(r"(?:repurchase|buyback|buy back).{0,160}(?:authoriz|approv|program)|(?:authoriz|approv).{0,160}(?:repurchase|buyback)", T, I) and re.search(r"\$\s?[\d.,]+ ?(?:billion|million)|\d[\d,.]* million shares", T, I) and not re.search(r"notes?|debentures?|tender offer|as previously (?:reported|announced|disclosed)", T[:300], I): o.add("riacquisto")
            if re.search(r"accelerated share repurchase", T, I): o.add("riacquisto")
            if re.search(r"dividend", T, I):
                if re.search(r"(?:suspend|eliminat|reduc|cut).{0,60}dividend|dividend.{0,60}(?:suspend|eliminat|reduced)", T, I): o.add("dividendo_giu")
                elif re.search(r"special (?:cash )?dividend", T, I): o.add("dividendo_extra")
                elif re.search(r"(?:increas|rais).{0,90}dividend|dividend.{0,120}(?:increase|an? \d+(?:\.\d+)?(?:%| percent) (?:increase|raise))", T, I): o.add("dividendo_su")
                elif re.search(r"declared", T, I): o.add("dividendo_solito")
            if re.search(r"underwrit(?:ing|ten) (?:agreement|public offering)|public offering|at[- ]the[- ]market|registered direct|private placement", T, I):
                if re.search(r"\bnotes?\b|debentures?|senior (?:un)?secured|bonds?\b", T, I) and not re.search(r"shares of (?:the company['’]s |its )?(?:class a )?common stock", T, I): o.add("debito_nuovo")
                elif re.search(r"convertible", T, I): o.add("convertibili")
                elif re.search(r"common stock|common shares|ordinary shares|class a", T, I): o.add("azioni_nuove")
            elif re.search(r"credit agreement|credit facility|term loan|indenture|senior notes", T, I): o.add("debito_nuovo")
            if re.search(r"(?:FDA|Food and Drug Administration|European Commission|EMA)\b.{0,200}(?:approv(?:ed|al)|clear(?:ed|ance)|granted)", T, I) and not re.search(r"complete response|not approv|refus", T, I): o.add("farmaco_ok")
            if re.search(r"complete response letter|(?:FDA|Food and Drug).{0,120}(?:not approv|refus|reject|clinical hold)|clinical hold", T, I): o.add("farmaco_no")
            if re.search(r"(?:phase (?:1|2|3|I{1,3})|clinical (?:trial|study)).{0,400}", T, I):
                if re.search(r"(?:did not (?:meet|achieve)|failed to|discontinu|terminat|not statistically)", T, I): o.add("studio_no")
                elif re.search(r"(?:met (?:its|the|all)|positive|statistically significant|achieved)", T, I): o.add("studio_ok")
            if re.search(r"settle(?:d|ment)|lawsuit|litigation|jury|verdict|complaint|class action|court|Department of Justice|subpoena|consent (?:order|decree)|civil penalt", T, I) and re.search(r"\$\s?[\d.,]+ ?(?:billion|million)|jury|verdict|Department of Justice|subpoena", T, I) and not re.search(r"merger agreement|registration statement", T, I): o.add("causa")
            if re.search(r"cyber|ransomware|unauthorized (?:access|activity|party)|security incident|data breach", T, I) and re.search(r"identified|detected|experienced|became aware|discovered", T, I): o.add("attacco")
            if re.search(r"\brecall(?:s|ed|ing)?\b", T, I) and re.search(r"product|vehicle|voluntar|units|safety", T, I): o.add("richiamo")
            if re.search(r"(?:updat|rais|reaffirm|lower|withdr|revis|increas|reduc).{0,70}(?:guidance|outlook)|preliminary (?:financial |unaudited )?(?:results|revenue)", T, I):
                if re.search(r"(?:lower|withdr|reduc|below).{0,80}(?:guidance|outlook)|(?:guidance|outlook).{0,60}(?:lower|withdr|reduc|below)", T, I): o.add("attese_giu")
                elif re.search(r"(?:rais|increas).{0,80}(?:guidance|outlook)", T, I): o.add("attese_su")
                else: o.add("attese_altre")
            if v == "1.01" and re.search(r"(?:cooperation|support|nomination|settlement) agreement.{0,260}(?:elliott|starboard|icahn|third point|trian|jana|corvex|pershing|valueact|engine capital|ancora|carl)|(?:elliott|starboard|icahn|trian|jana|valueact|engine capital|ancora).{0,200}(?:cooperation|support|nomination) agreement", T, I): o.add("attivista")
            if v == "1.01" and re.search(r"(?:license|collaboration|supply|commercial|partnership|strategic) agreement", T, I) and not o & {"fusione_preda", "fusione_compra"}: o.add("accordo")
            if v == "2.01": o.add("acquisto_chiuso")
            if v == "1.02" and "fusione_saltata" not in o: o.add("contratto_finito")
        elif v == "2.05": o.add("tagli")
        elif v == "2.06": o.add("svalutazione")
        elif v == "4.02": o.add("conti_da_rifare")
        elif v == "4.01": o.add("revisore")
        elif v == "3.01": o.add("delisting" if re.search(r"(?:delist|not in compliance|non-?compliance|failure to satisfy|deficien)", T, I) else "cambio_borsa")
        elif v == "1.03": o.add("fallimento")
        elif v == "1.05": o.add("attacco")
        elif v == "5.01": o.add("cambio_controllo")
        elif v == "2.04": o.add("debito_anticipato")
    return o or {"altro"}
