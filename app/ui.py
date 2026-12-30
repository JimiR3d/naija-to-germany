"""The shared page shell: icons, header, four tabs, footer and the tags that search engines and chat apps read."""
import html, json, os
from pathlib import Path
BRAND = "Naija to Germany"
SITE = os.environ.get("SITE_URL", "https://naija-to-germany.vercel.app").rstrip("/")
REPO = "https://github.com/JimiR3d/naija-to-germany"
ICONS = json.loads((Path(__file__).parent / "content/icons.json").read_text(encoding="utf-8"))
def icon(name, cls="i"): return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>'
TABS = [("index.html", "My visa", "house", "visa"), ("study.html", "Lessons", "graduation-cap", "learn"), ("cards.html", "Flashcards", "layers", "cards"), ("test.html", "Visa test", "clipboard-check", "test")]
AREA = {h: a for h, _, _, a in TABS}
FONT = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&display=swap" rel="stylesheet">'
SUBJECT_FILE = """<script>document.write('<script src="s-' + SUBJECT() + '.js"><\\/script>')</script>"""   # only the chosen subject is downloaded

def address(file): return SITE + "/" + ("" if file == "index.html" else file)
def tabbar(active, up=""):
    return '<nav class="tabbar" aria-label="Pages">' + "".join(f'<a href="{up}{h}" data-area="{a}"{" aria-current=page" if h == active else ""}>{icon(i)}<span>{l}</span></a>' for h, l, i, a in TABS) + "</nav>"
def footer(up=""):
    return f'<footer class="foot wrap"><p>An independent guide, not the consulate’s site. <a href="{up}about.html">About and privacy</a> <a href="{REPO}" rel="noopener">Code on GitHub</a></p></footer>'
def head(file, title, desc, up="", index=True, data=None):
    e, url = html.escape, address(file); full = f"{title} | {BRAND}"
    tags = [f'<meta name="description" content="{e(desc)}">', f'<link rel="canonical" href="{url}">', '<meta property="og:type" content="website">', f'<meta property="og:site_name" content="{BRAND}">', f'<meta property="og:title" content="{e(title)}">',
            f'<meta property="og:description" content="{e(desc)}">', f'<meta property="og:url" content="{url}">', f'<meta property="og:image" content="{SITE}/share.png">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', f'<meta property="og:image:alt" content="{BRAND}: visa steps, test practice and German lessons">', '<meta name="twitter:card" content="summary_large_image">'] if index else ['<meta name="robots" content="noindex">']
    if data: tags.append(f'<script type="application/ld+json">{json.dumps(data, ensure_ascii=False).replace("</", "<\\/")}</script>')
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b7a5c">
<title>{e(full)}</title>
{chr(10).join(tags)}
<link rel="icon" href="{up}icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="{up}icon-180.png"><link rel="manifest" href="{up}site.webmanifest">
{FONT}<link rel="stylesheet" href="{up}app.css"></head>"""
def page(file, title, desc, body, scripts, data="", area=None, tab=None, index=True, ld=None, welcome=False):
    """scripts: names in loading order. "SUBJECT" stands for the chosen subject's own file."""
    up = "../" * file.count("/")
    tags = "".join(SUBJECT_FILE if x == "SUBJECT" else f'<script src="{up}{x}"></script>' for x in scripts)
    return head(file, title, desc, up, index, ld) + f"""
<body data-area="{area or AREA[file]}"{" data-welcome" if welcome else ""}><header class="top"><div class="wrap"><a class="brand" href="{up}index.html">{BRAND}</a><span class="right"><span class="online" id="online" hidden></span><button class="me" id="mebtn" aria-label="Your details" hidden></button></span></div></header>
<main class="wrap">
{body}
</main>
{footer(up)}
{tabbar(tab or file, up)}
<div id="player" class="player" role="dialog" aria-modal="true" aria-label="Full screen" hidden></div>
{data}{tags}
</body></html>"""
