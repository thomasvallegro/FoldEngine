"""Assemble the single-file page: python3 build.py  ->  index.html"""
import pathlib
root = pathlib.Path(__file__).parent
three = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
s = (root / "src/app.html").read_text(encoding="utf-8")
s = s.replace("%%THREE%%", three).replace("%%ENGINE%%", (root / "src/engine.js").read_text(encoding="utf-8")).replace("%%MODELS%%", (root / "src/models.js").read_text(encoding="utf-8")).replace("%%SOLID%%", (root / "src/solid.js").read_text(encoding="utf-8"))
(root / "index.html").write_text(s, encoding="utf-8")
print("index.html written")
