# -*- coding: utf-8 -*-
"""
leggero.py - v9.621 PAGINA PIU' LEGGERA: i commenti restano nel progetto, non viaggiano verso l'utente.

PERCHE' (analisi del 25/12/2026): il terminale spediva a ogni visitatore anche i commenti del codice: circa 96 KB di
CSS e 313 KB di JavaScript (compressi: circa 177 KB su 1.600). I commenti servono a chi legge il progetto, non al browser.

COSA FA
  senza_commenti_css(testo)  toglie i commenti /* ... */ del foglio di stile;
  senza_commenti_js(testo)   toglie dal codice di UN file le righe fatte solo di commento (// ...) e i blocchi
                             /* ... */ che occupano righe intere. I commenti in coda a una riga di codice restano.
SICUREZZA (un errore qui romperebbe il terminale per tutti, quindi si va sul sicuro):
  - il JavaScript si legge carattere per carattere tenendo conto di stringhe, testi con accento grave (anche con ${...}
    annidati), espressioni regolari e commenti: una riga che comincia con // DENTRO un testo non viene toccata;
  - se alla fine del file il lettore non e' tornato "nel codice" (qualcosa non e' stato capito), il file resta com'e';
  - il numero di accenti gravi, parentesi graffe e righe di codice deve restare identico, altrimenti il file resta com'e';
  - tests/test_leggero.py confronta, con un vero analizzatore JavaScript quando c'e', il codice prima e dopo.
Ogni file lasciato com'e' va nel log con il motivo.
"""
import re

from .log import log

_PRIMA_DI_REGEX = set("(,=:[!&|?{};+-*%<>~^\n")
_PAROLE_REGEX = ("return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do")


def senza_commenti_css(css):
    """Foglio di stile senza commenti. Se dopo la pulizia le graffe non tornano, restituisce l'originale."""
    out = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out = re.sub(r"[ \t]+\n", "\n", out)
    out = re.sub(r"\n{2,}", "\n", out)
    if out.count("{") != out.count("}") or "/*" in out:
        log.warning("leggero: CSS non alleggerito (graffe o commenti non tornano)")
        return css
    return out


def _commenti_js(src):
    """[(inizio, fine)] dei commenti che stanno nel CODICE (non dentro stringhe, testi o espressioni regolari),
    oppure None se il lettore non arriva in fondo in modo pulito."""
    out, i, n = [], 0, len(src)
    pila = []                       # testi con accento grave aperti: ogni voce = profondita' delle graffe dentro ${...}
    ultimo = "\n"                   # ultimo carattere significativo del codice (per distinguere divisione e regex)
    parola = ""                     # ultima parola letta nel codice
    while i < n:
        c = src[i]
        d = src[i + 1] if i + 1 < n else ""
        if c == "/" and d == "/":                              # commento di riga
            j = src.find("\n", i)
            j = n if j < 0 else j
            out.append((i, j))
            i = j
            continue
        if c == "/" and d == "*":                              # commento a blocco
            j = src.find("*/", i + 2)
            if j < 0:
                return None
            out.append((i, j + 2))
            i = j + 2
            continue
        if c in "'\"":                                         # stringa
            j = i + 1
            while j < n and src[j] != c:
                if src[j] == "\\":
                    j += 1
                elif src[j] == "\n":
                    return None                                # stringa che va a capo: non capita in codice valido
                j += 1
            if j >= n:
                return None
            i, ultimo, parola = j + 1, c, ""
            continue
        if c == "`":                                           # testo con accento grave: si legge fino a ` o a ${
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "`":
                    break
                if src[j] == "$" and j + 1 < n and src[j + 1] == "{":
                    pila.append(0)
                    j += 2
                    break
                j += 1
            else:
                return None
            if src[j - 1] == "{" and src[j - 2] == "$" and pila:   # entrati in ${ : si torna a leggere codice
                i, ultimo, parola = j, "{", ""
                continue
            i, ultimo, parola = j + 1, "`", ""
            continue
        if c == "{" and pila:
            pila[-1] += 1
        elif c == "}" and pila:
            if pila[-1] == 0:                                  # chiude ${...}: si torna dentro il testo
                pila.pop()
                j = i + 1
                while j < n:
                    if src[j] == "\\":
                        j += 2
                        continue
                    if src[j] == "`":
                        break
                    if src[j] == "$" and j + 1 < n and src[j + 1] == "{":
                        pila.append(0)
                        j += 2
                        break
                    j += 1
                else:
                    return None
                if src[j - 1] == "{" and src[j - 2] == "$" and j >= i + 3 and src[j - 2:j] == "${":
                    i, ultimo, parola = j, "{", ""
                    continue
                i, ultimo, parola = j + 1, "`", ""
                continue
            pila[-1] -= 1
        if c == "/" and (ultimo in _PRIMA_DI_REGEX or parola in _PAROLE_REGEX):   # espressione regolare
            j, classe = i + 1, False
            while j < n and src[j] != "\n":
                if src[j] == "\\":
                    j += 1
                elif src[j] == "[":
                    classe = True
                elif src[j] == "]":
                    classe = False
                elif src[j] == "/" and not classe:
                    break
                j += 1
            if j >= n or src[j] == "\n":
                return None
            i, ultimo, parola = j + 1, "/", ""
            continue
        if c.isalnum() or c in "_$":
            parola = parola + c if (ultimo.isalnum() or ultimo in "_$") and i and (src[i - 1].isalnum() or src[i - 1] in "_$") else c
            ultimo = c
        elif not c.isspace():
            ultimo, parola = c, ""
        elif c == "\n" and ultimo == "\n":
            pass
        i += 1
    return out if not pila else None


def senza_commenti_js(src, nome=""):
    """Codice di un file senza le righe di solo commento. In caso di dubbio restituisce l'originale (vedi intestazione)."""
    comm = _commenti_js(src)
    if comm is None:
        log.warning("leggero: %s non alleggerito (lettura non conclusa in modo pulito)", nome)
        return src
    pezzi, pos = [], 0
    for a, b in comm:
        riga_a = src.rfind("\n", 0, a) + 1
        riga_b = src.find("\n", b)
        riga_b = len(src) if riga_b < 0 else riga_b
        # solo commenti che occupano righe INTERE: prima solo spazi, dopo solo spazi fino a fine riga
        if src[riga_a:a].strip() or src[b:riga_b].strip() or riga_a < pos:
            continue
        pezzi.append(src[pos:riga_a])
        pos = min(len(src), riga_b + 1)
    out = "".join(pezzi) + src[pos:]
    if out.count("`") != src.count("`") - sum(src[a:b].count("`") for a, b in comm if not src[src.rfind("\n", 0, a) + 1:a].strip()
                                              and not src[b:(src.find("\n", b) if src.find("\n", b) >= 0 else len(src))].strip()):
        log.warning("leggero: %s non alleggerito (accenti gravi non tornano)", nome)
        return src
    return out
