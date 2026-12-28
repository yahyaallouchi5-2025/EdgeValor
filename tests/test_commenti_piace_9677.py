"""v9.677 (Ya, 28/12/2026): Mi piace sui commenti della Community. Solo il Mi piace con il numero (niente voto negativo),
anche sul proprio commento; un tocco lo mette, un altro lo toglie; l'autore del commento riceve la notifica."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "44d_idee.js"), encoding="utf-8").read()
SQL = open(os.path.join(R, "supabase", "sql", "2026-12-28_idee_commenti_piace.sql"), encoding="utf-8").read()


def test_tasto_sotto_ogni_commento_e_un_solo_verso():
    assert "<p>${ex(c.testo)}</p>${piaceCm(c)}" in JS and 'data-cmpiace="${c.id}"' in JS
    assert 'rpc("idee_commento_piace",{p_id:id})' in JS and "data-cmnonpiace" not in JS
    assert 'piace:L("ha messo Mi piace al tuo commento","liked your comment")' in JS


def test_database_solo_tramite_funzione():
    assert "revoke all on public.idee_commenti_piace from anon, authenticated;" in SQL
    assert "alter table public.idee_commenti_piace enable row level security;" in SQL
    assert "revoke execute on function public.idee_commento_piace(bigint) from anon, public;" in SQL
    assert "'piace', (select count(*) from public.idee_commenti_piace k where k.commento = c.id)" in SQL
    assert "if c.utente <> u then" in SQL          # nessuna notifica per il Mi piace al proprio commento
