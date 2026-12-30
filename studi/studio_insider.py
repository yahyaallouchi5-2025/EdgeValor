# -*- coding: utf-8 -*-
"""Sul ramo studio-fatti-sec il giro "Studio insider SEC" legge i comunicati obbligatori (leggi_8k.py)."""
import os

os.environ.setdefault("ANNI", "2010-2017")
import leggi_8k   # noqa: E402

leggi_8k.main()
