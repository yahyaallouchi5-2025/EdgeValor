# v9.543 il sito pubblica /logo-email.png (logo definitivo per le email di accesso di Supabase Auth)
import base64
from cot_radar import vetrina

def test_logo_email_pubblicato():
    b = base64.b64decode(vetrina.ICONE["logo-email.png"])
    assert b[:4] == b"\x89PNG" and len(b) > 1000
