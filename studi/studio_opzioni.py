# -*- coding: utf-8 -*-
"""Sul ramo studio-gdelt il giro "Studio opzioni" scarica i rendimenti mensili dei settori USA dal 1926 (Kenneth R. French Data Library, uso libero per ricerca,
con citazione): servono a misurare quali settori vanno meglio in ogni fase del ciclo economico, in due periodi separati."""
import io
import os
import re
import urllib.request
import zipfile

BASE = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/"
os.makedirs("studio_out", exist_ok=True)
for n in ("12_Industry_Portfolios", "49_Industry_Portfolios", "F-F_Research_Data_Factors"):
    for x in ("_CSV.zip", "_CSV.ZIP"):
        try:
            b = urllib.request.urlopen(urllib.request.Request(BASE + n + x, headers={"User-Agent": "Mozilla/5.0 (studio EdgeValor)"}), timeout=90).read()
            z = zipfile.ZipFile(io.BytesIO(b))
            t = z.read(z.namelist()[0]).decode("latin-1")
            open(f"studio_out/{n}.csv", "w", encoding="utf-8").write(t)
            print(n, len(t), re.findall(r"^\s*(\d{6}),", t, re.M)[:1], t[:200].replace("\n", " | "))
            break
        except Exception as e:
            print(n, x, type(e).__name__, e)
