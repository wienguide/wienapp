#!/usr/bin/env python3
"""Bündelt www/ zu einer einzigen, eigenständigen HTML-Datei (CSS und JS eingebettet).

Aufruf: python3 scripts/build-single-html.py
Ergebnis: dist/dental-app.html
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WWW = ROOT / "www"
OUT = ROOT / "dist" / "dental-app.html"

html = (WWW / "index.html").read_text(encoding="utf-8")
css = (WWW / "styles.css").read_text(encoding="utf-8")
scripts = ["roentgen.js", "data.js", "api.js", "auth.js", "features.js", "app.js"]

# Stylesheet einbetten
html = html.replace('<link rel="stylesheet" href="styles.css">', f"<style>\n{css}\n</style>")

# Skripte einbetten (in der Reihenfolge wie in index.html)
inline = []
for name in scripts:
    code = (WWW / name).read_text(encoding="utf-8")
    if "</script" in code.lower():
        raise SystemExit(f"{name} enthält '</script' und kann nicht eingebettet werden")
    inline.append(f"<script>\n{code}\n</script>")
for name in scripts:
    tag = f'<script src="{name}"></script>'
    if tag not in html:
        raise SystemExit(f"Script-Tag fehlt in index.html: {tag}")
    html = html.replace(tag, "", 1)
html = html.replace("</body>", "\n".join(inline) + "\n</body>")

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(html, encoding="utf-8")
print(f"geschrieben: {OUT} ({OUT.stat().st_size // 1024} KB)")

# Begleitdateien für den Home-Bildschirm (Manifest und Icons) neben die HTML-Datei kopieren
import shutil
for name in ["manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]:
    shutil.copy(WWW / name, OUT.parent / name)
print("Begleitdateien kopiert nach dist/")
