"""Build the readable, self-contained public HTML without external dependencies."""

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "src"


def build() -> None:
    cv = json.loads((ROOT / "cv.json").read_text(encoding="utf-8"))
    data = json.dumps(cv, ensure_ascii=False, indent=4).replace("</", "<\\/")

    # The numeric prefixes define initialization order. Do not reorder modules.
    scripts = []
    for path in sorted(SOURCE.glob("*.js")):
        heading = f"// ----- {path.name} -----"
        scripts.append(f"{heading}\n{path.read_text(encoding='utf-8').rstrip()}")

    script = "'use strict';\n\nconst CV = " + data + ";\n\n"
    script += "\n\n".join(scripts)

    template = (SOURCE / "shell.html").read_text(encoding="utf-8")
    stylesheet = (SOURCE / "styles.css").read_text(encoding="utf-8").rstrip()
    html = template.replace("{{STYLE}}", stylesheet).replace("{{SCRIPT}}", script)

    (ROOT / "index.html").write_text(html, encoding="utf-8")
    print("Built standalone, formatted public index.html")


if __name__ == "__main__":
    build()
