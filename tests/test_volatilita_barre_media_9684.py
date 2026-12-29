"""v9.684 (analisi UI/UX del 29/12/2026, anteprima approvata da Ya): nella Volatilita' le barre di giorno, mese e anno
partivano da zero e con valori vicini uscivano tutte alte uguali. Ora partono dalla linea della MEDIA: sopra = piu'
movimento del solito, sotto = meno."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "13_verifica.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_le_barre_partono_dalla_media():
    assert "media=vv.length?vv.reduce((a,b)=>a+b,0)/vv.length:0" in JS
    assert "const d=v-media,h=Math.max(2,Math.round(Math.abs(d)/span*46))" in JS          # altezza = distanza dalla media
    assert 'class="${d>=0?"su":"giu"}${c2?" b2":""}"' in JS
    assert '<span class="vfmedet">media ${fp(media,dec)}</span>' in JS                    # la media e' scritta sul grafico


def test_il_numero_sotto_resta_il_valore_vero_con_il_decimale():
    assert "<em>${stretto?fx(x.v,dec):fp(x.v,dec)}</em>" in JS


def test_stile_sopra_ambra_sotto_azzurro():
    assert ".vfmed .vfbcol i.su{bottom:50%;border-radius:4px 4px 0 0;background:var(--warn)}" in CSS
    assert ".vfmed .vfbcol i.giu{top:50%;border-radius:0 0 4px 4px;background:var(--c1)}" in CSS
    assert ".vfbarre.vfmed.fitte{overflow-x:visible;gap:1px}" in CSS                      # telefono: tutti gli anni in vista
