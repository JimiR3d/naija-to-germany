"""Build the site into one folder of static files. Usage: python app/build.py OUT_DIR [--audio DIR]
--audio  folder with audio.js and mp3 files; without it the phone's own German voice reads the text"""
import argparse, hashlib, html, json, re, shutil, sys
from pathlib import Path
H = Path(__file__).resolve().parent; sys.path.insert(0, str(H))
import course_data as C, plan_data as P, ui
ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--audio"); a = ap.parse_args()
OUT = Path(a.out); (OUT / "questions").mkdir(parents=True, exist_ok=True); e = html.escape
read = lambda n: json.loads((H / "content" / n).read_text(encoding="utf-8"))
dumps = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
write = lambda n, t: (OUT / n).write_text(t, encoding="utf-8", newline="\n")
MONTHS = "January February March April May June July August September October November December".split()
month = lambda d: f"{MONTHS[int(d[5:7]) - 1]} {d[:4]}"
day = lambda d: f"{int(d[8:10])} {month(d)}"
seg = lambda label, rows: f'<div class="seg" role="tablist" aria-label="{label}">' + "".join(f'<button role="tab" data-tab="{k}">{t}</button>' for k, t in rows) + "</div>"
notes, official = read("notes.json"), read("official.json")
CORE = ["icons.js", "subjects.js", "common.js", "account.js"]      # every page starts with these

# ---- content files ----
de, L = read("cards_de.json"), read("lessons.json")
write("cards.js", f'window.CARDS = {dumps({"de": de["cards"], "deTopics": de["topics"], "cs": [], "csTopics": []})};\n')
write("lessons.js", f"window.LESSONS = {dumps(L)};\n")
write("home.js", f'window.LESSONS = {dumps({"german": {w: [{"title": l["title"]} for l in v] for w, v in L["german"].items()}, "reminders": L["reminders"]})};\n')
write("icons.js", f"window.ICONS = {dumps(ui.ICONS)};\n")
# two questions everybody reports, whatever they studied; the app shows the person's own answer once they have typed it
SHARED = [("course", "Name one course from your bachelor’s and the lecturer who taught it.", "Pick one real course from your transcript and learn its exact title and the lecturer’s full name. Type it on the Visa test page and it will show here.", "This is one of the most reported questions. Keep a second one ready."),
          ("why", "Why do you want to study this course in Germany?", "Give one honest reason that links your degree, the new course and the work you want to do. Type yours on the Visa test page and it will show here.", "Officers notice answers that sound copied.")]
subs = []
for f in sorted((H / "content/subjects").glob("*.json")):
    s = json.loads(f.read_text(encoding="utf-8")); asked = [c for c in s["cards"] if c["r"]]; rest = [[c for c in s["cards"] if not c["r"] and c["t"] == t] for t in range(len(s["topics"]))]
    mixed = [r[n] for n in range(max(map(len, rest), default=0)) for r in rest if n < len(r)]     # one card from each topic in turn
    me = [{"id": "c" + hashlib.sha1(k.encode()).hexdigest()[:8], "t": 0, "q": q, "a": x, "w": w, "s": 0, "r": 1, "me": k} for k, q, x, w in SHARED]
    write(f"s-{f.stem}.js", f'Object.assign(window.CARDS, {dumps({"cs": me + asked + mixed, "csTopics": s["topics"]})});\n')
    subs.append({"id": f.stem, "label": "General questions" if f.stem == "general" else s["label"], "n": len(s["cards"]), "asked": len(asked)})
subs.sort(key=lambda s: (s["id"] == "general", s["label"]))
if not any(s["id"] == "general" for s in subs): subs.append({"id": "general", "label": "Another subject", "n": 0, "asked": 0}); write("s-general.js", 'Object.assign(window.CARDS, {cs: [], csTopics: []});\n')
write("subjects.js", f"window.SUBJECTS = {dumps(subs)};\nwindow.STAGES = {dumps(P.STAGES)};\n")

# ---- My visa ----
SITE_LD = {"@context": "https://schema.org", "@type": "WebSite", "name": ui.BRAND, "url": ui.SITE + "/", "description": "Free guide to the German student visa for Nigerian applicants.", "inLanguage": "en", "license": "https://creativecommons.org/licenses/by-sa/4.0/"}
fold = lambda q, x, url="", label="": f'<details class="fold"><summary><span>{e(q)}</span></summary><div class="in">' + "".join(f"<p>{e(y)}</p>" for y in x.split("\n")) + (f'<a class="btn btn--small" href="{e(url)}" rel="noopener">{e(label)}</a>' if url else "") + "</div></details>"
nums = {c["n"] for c in official["checklist"]}
covered = {n for d in P.DOCS for n in (["1", "2", "3"] if d[1] == "1-3" else [d[1]] if d[1] else [])}
assert nums == covered, f"papers list and the consulate's list differ: {nums ^ covered}"
assert len(P.STEPS) == len(P.STAGES); ids = [i[0] for s in P.STEPS for i in s[2]]; assert len(ids) == len(set(ids))
D = {"queue": dict(zip(("reported", "reached"), notes["queue"][-1])), "steps": [{"phase": p, "when": w, "items": [{"k": k, "step": t, "how": h} for k, t, h in it]} for p, w, it in P.STEPS],
     "docs": [{"id": i, "num": n, "name": nm, "g": gr, "note": nt} for i, n, nm, gr, nt in P.DOCS], "groups": [{"g": x, "t": t, "h": h} for x, t, h in P.GROUPS]}
src = "".join(f'<li><a href="{e(s["url"])}" rel="noopener">{e(s["name"])}</a></li>' for s in official["sources"])
body = f"""<div class="two"><section class="hero" id="hero"></section>
<section id="todaybox"></section></div>
<section><h2 style="margin-bottom:16px">My visa</h2>
  {seg("Visa sections", [("todo", "To do"), ("papers", "Papers"), ("rem", "Reminders"), ("help", "Help")])}
  <div class="mt2">
  <div id="t-todo"><div class="head"><h2>Your steps</h2><span class="small" id="pc"></span></div><div class="meter" style="margin-bottom:20px"><i id="pb"></i></div><div id="steps"></div></div>
  <div id="t-papers" hidden><h2>Your papers</h2><p class="small" style="margin-top:4px">From the consulate’s sorting list (June 2026).</p><div class="nums mt" id="counts"></div><div id="docs" data-one></div></div>
  <div id="t-rem" hidden><div id="rembox"></div></div>
  <div id="t-help" hidden data-one><a class="go" href="notes.html"><span class="badge">{ui.icon("messages-square")}</span><span><b>Notes from the groups</b><span class="small">What {notes["messages"]:,} messages say, in short</span></span>{ui.icon("chevron-right")}</a>
    <h2 class="mt2" style="margin-bottom:16px">Questions</h2>{"".join(fold(*r) for r in P.QA)}
    <h2 class="mt2" style="margin-bottom:16px">How it all goes</h2><div class="card"><ol class="tl">{"".join(f'<li><b>{e(t)}</b><p class="small">{e(x)}</p></li>' for t, x in P.TIMELINE)}</ol></div>
    <h2 class="mt2" style="margin-bottom:16px">Good to know</h2>{"".join(fold(q, x) for q, x in P.WATCH)}
    <h2 class="mt2" style="margin-bottom:16px">Official pages</h2><div class="card"><ul class="list">{src}</ul><p class="small mt">Rules checked on {e(official["checked"])}. They can change, so look again before you act.</p></div></div>
  </div></section>"""
write("index.html", ui.page("index.html", "German student visa guide for Nigerians", "Free guide to the German student visa from Nigeria: what to do at each stage, the papers Lagos asks for, visa test questions for your degree, and German lessons.", body, [*CORE, "home.js", "setup.js", "visa_app.js"], f"<script>const D = {dumps(D)};</script>", ld=SITE_LD, welcome=True))

# ---- Lessons ----
S = {"cs": read("cs_start.json"), "weeks": [{"theme": t, "phrases": p} for t, p in C.WEEKS]}
body = f"""<section>
  <div class="head" style="margin:0"><button class="round" id="prev" aria-label="Previous week">{ui.icon("chevron-left")}</button><div style="text-align:center"><h1 id="wktitle"></h1><p class="small" id="wktheme"></p></div><button class="round" id="next" aria-label="Next week">{ui.icon("chevron-right")}</button></div>
  <div class="days" id="days"></div>
</section>
<section style="margin-top:28px"><div class="head"><div><h2 id="dtitle"></h2><p class="small" id="ddate"></p></div><button class="btn btn--small" id="today">Back to today</button></div><div class="stack lessons" id="lessons"></div></section>
<section>{seg("More lessons", [("say", "Phrases"), ("course", "All weeks"), ("progress", "Progress"), ("tips", "Tips")])}
  <div class="mt2">
  <div id="t-say"><h2>Phrases for this week</h2><p class="small" style="margin:4px 0 16px">Tap one to hear it.</p><div id="phrases"></div></div>
  <div id="t-course" hidden><h2>All twelve weeks</h2><p class="small" style="margin:4px 0 16px" id="total"></p><div class="weeks" id="weeks"></div><div class="card mt" id="week"></div></div>
  <div id="t-progress" hidden><h2>How you’re doing</h2><div class="nums mt" id="nums"></div><div class="row mt"><button class="btn btn--small" id="share">Copy today’s update</button><span class="small" id="shared" aria-live="polite"></span></div></div>
  <div id="t-tips" hidden data-one><h2>How to learn German here</h2><div class="card stack mt">
    <p><b>Daily beats long.</b> One focused hour every day does more than a long session on Saturday.</p>
    <p><b>Listen a lot.</b> Play each conversation twice, then say it along with the voice.</p>
    <p><b>Learn der, die or das with the word.</b> Blue is der, red is die, green is das, everywhere in the app.</p>
    <p><b>Speak from day one.</b> Find a friend who is also going, or play both parts yourself.</p>
    <p><b>Week 12 is a practice A1 exam.</b> The real one is at the Goethe-Institut and costs money, so check first whether your course asks for it.</p></div>
    <h2 class="mt2">Extra videos and exam links</h2><div class="card mt"><p class="small">Everything you need is in the app. These are extras.</p><ul class="list mt">{"".join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a></li>' for t, u in C.LINKS)}</ul></div></div>
  </div></section>"""
write("study.html", ui.page("study.html", "Free German lessons for beginners, with sound", "Twelve weeks of free A1 German for Nigerians going to Germany: short daily lessons with recordings, conversations, quizzes and flashcards.", body, [*CORE, "lessons.js", "audio.js", "lessons_app.js", "study_app.js", "setup.js"], f"<script>const D = {dumps(S)};</script>", welcome=True))

# ---- Flashcards ----
body = """<h1>Flashcards</h1>
<p class="small" style="margin-top:4px">Press Start. You see one card at a time, say the answer in your head, then turn it over.</p>
<section style="margin-top:20px"><div class="decks" id="decks"></div></section>
<section><div class="head"><h2>All topics</h2></div><div class="seg" role="group" aria-label="Which cards" style="margin-bottom:16px"><button data-deck="de">German</button><button data-deck="cs">Visa test</button></div><div class="topics" id="topics"></div></section>
<section><h2>Find a word</h2><input class="field mt" id="find" type="search" placeholder="German or English" aria-label="Find a card"><div class="pairs mt" id="found"></div></section>
<section><h2>More</h2><div class="mt">
  <details class="fold"><summary><span>How it works</span></summary><div class="in">
    <p><b>Answer first, then look.</b> Trying to remember is what makes it stick.</p>
    <p><b>Be honest with the buttons.</b> Forgot brings the card back in a minute. Good and Easy push it days away. If you forgot der, die or das, press Forgot.</p>
    <p><b>Every German word comes twice.</b> First German to English, then English to German a few days later.</p></div></details>
  <details class="fold"><summary><span>New cards a day</span></summary><div class="in"><label class="lab"><span>New <span id="limname"></span> cards a day</span> <select class="field" id="limit"><option>0</option><option>5</option><option>10</option><option>15</option><option>20</option></select></label><p class="small">If reviews pile up, set this to 0 for a few days.</p></div></details>
  <details class="fold"><summary><span>Keep your progress safe</span></summary><div class="in"><p>Progress is saved on this phone, and in your account if you sign in. Without an account, save a backup file now and then, or to move to a new phone.</p>
    <button class="btn btn--small" id="bsave">Save a backup file</button>
    <label class="lab">Load a backup <input type="file" id="bload" accept=".json,application/json"></label><p class="small" id="bmsg" aria-live="polite"></p></div></details>
</div></section>"""
write("cards.html", ui.page("cards.html", "German and visa test flashcards", "Free flashcards for A1 German words and for the written test at the German student visa appointment in Lagos.", body, [*CORE, "fsrs.js", "cards.js", "SUBJECT", "audio.js", "cards_app.js", "setup.js"], welcome=True))

# ---- Visa test ----
TEST = [("What the test is like", ["Since about March 2026, regular student appointments at VFS in Lagos use a short written test. Some people, mostly those with a first class or a scholarship, still get an oral interview at the consulate.", "Members report about 9 questions in 5 to 10 minutes: around 5 theory questions and 3 or 4 small sums.", "The questions are about your bachelor’s subject, not the course you are going to study.", "Don’t leave anything blank. Several members say people were refused after answering only a few.", "Plan for a full day. Phones and bags are kept outside the room."]),
        ("If they ask you out loud", ["What did you apply for, and why this university?", "Why Germany and not an English-speaking country?", "When did you graduate, and what have you done since then?", "Who pays for your studies?", "Where will you live, and do you know anyone in Germany?", "What will you do after you graduate?", "Give honest, specific answers that match your motivation letter and CV. One member’s officer turned down an answer copied from a chatbot."])]
body = f"""<section id="mock"></section>
<section><a class="go" href="cards.html#visa" data-area="cards"><span class="badge">{ui.icon("layers")}</span><span><b>Visa test flashcards</b><span class="small" id="deckname"></span></span>{ui.icon("chevron-right")}</a></section>
<section id="asked"></section>
<section>{"".join(f'<details class="fold"><summary><span>{e(t)}</span></summary><div class="in prose"><ul>{"".join(f"<li>{e(x)}</li>" for x in xs)}</ul></div></details>' for t, xs in TEST)}</section>
<p class="small mt2">No lecturer has checked these answers, so <a href="about.html#tell">say so</a> if one looks wrong. If you’ve sat the test, <a href="about.html#tell">send in your questions</a> and they’ll help the next person.</p>"""
write("test.html", ui.page("test.html", "German student visa test practice (Lagos)", "Practise the written test at the German student visa appointment in Lagos, in your own bachelor’s subject: timed mock tests, reported questions and answers.", body, [*CORE, "cards.js", "SUBJECT", "mock_app.js", "setup.js"], welcome=True))

# ---- Notes: what the two Telegram groups taught, in nine short topics ----
src = official["sources"]
point = lambda p: f'<li>{e(p[1])}' + (f' <a class="src" href="{e(src[p[2]]["url"])}" rel="noopener">Official</a>' if p[0] == "o" else "") + "</li>"
def topic(t):
    link = f'<a class="btn btn--small" href="{t["link"][0]}">{e(t["link"][1])}</a>' if "link" in t else ""
    return f'<details class="fold note" id="{t["id"]}"><summary><span class="badge">{ui.icon(t["icon"])}</span><span><b>{e(t["title"])}</b><span class="small">{e(t["short"])}</span></span></summary><div class="in"><ul>{"".join(map(point, t["points"]))}</ul>{link}</div></details>'
q = notes["queue"]
body = f"""<a class="back" href="index.html#help">{ui.icon("chevron-left")}My visa</a>
<h1>Notes from the groups</h1>
<p class="lead">These notes come from {notes["messages"]:,} messages in two Telegram groups, “Nigerian Students and Experts in Germany” and “Study in Germany”, from {month(notes["from"] + "-01")} to {month(notes["to"] + "-01")}.</p>
<p class="small mt">These are other people’s experiences, so some may be wrong or out of date. Lines marked Official come from the consulate’s own pages.</p>
<section class="hero" style="margin-top:28px"><p class="small">The waiting list has reached</p><strong class="big" style="margin:6px 0 12px">{day(q[-1][1])}</strong><p>That is the registration date a member reported on {day(q[-1][0])}. A month before, it was {day(q[0][1])}.</p><a class="btn btn--white btn--small mt" href="timeline.html">See the timeline</a></section>
<section style="margin-top:28px"><div class="folds" data-one>{"".join(map(topic, notes["topics"]))}</div></section>
<section><a class="go" href="about.html#tell"><span class="badge">{ui.icon("send")}</span><span><b>Know something newer?</b><span class="small">Send it in for the next person</span></span>{ui.icon("chevron-right")}</a></section>"""
write("notes.html", ui.page("notes.html", "German student visa in Lagos: what applicants learned", "Short notes on the German student visa in Lagos: the waiting list, papers, blocked account, written test, refusals, insurance, housing and scams, from Nigerian applicants.", body, [*CORE, "setup.js"], area="visa", tab="index.html"))

# ---- Timeline: who is being called, and a careful guess for one date ----
q0, q1 = q[0], q[-1]
rows = "".join(f'<tr><td>{month(m + "-01").split()[0]}</td><td>{e(who)}</td><td class="wait"><b>{n}</b><i style="--w:{n / 24:.2f}"></i></td></tr>' for m, who, n in reversed(notes["waits"]))
body = f"""<h1>Lagos waiting list: who is being called now</h1>
<p class="lead">For the regular German student visa in Lagos. The consulate doesn’t publish this, so it comes from dates people shared in two Telegram groups, “Nigerian Students and Experts in Germany” and “Study in Germany”.</p>
<section class="hero" style="margin-top:28px"><p class="small">Being called now: people who registered around</p><strong class="big" style="margin:6px 0 12px">{day(q1[1])}</strong><p>Reported on {day(q1[0])}. A month before, it was {day(q0[1])}.</p></section>
<section><h2>When could it be your turn?</h2><div class="card stack mt" style="max-width:46rem"><label class="lab">The day you joined the waiting list <input class="field" type="date" id="reg"></label><p id="guess" aria-live="polite">Add your date to compare it with the list.</p></div><div class="mt" style="max-width:46rem">{fold(*P.PASSED)}</div></section>
<section><h2>How it moved in 2026</h2><p class="small" style="margin:4px 0 16px">Called means they were asked to update the application, or were given a date.</p><div class="card tbl"><table class="waits"><thead><tr><th>Called in</th><th>Had registered in</th><th>Months</th></tr></thead><tbody>{rows}</tbody></table></div>
<p class="small mt">Some months have only a few reports. PhD admissions, public scholarships and recent first-class graduates are in a separate category that usually moves faster.</p></section>
<section><h2>What happens after they call you</h2><div class="card mt"><ol class="tl">{"".join(f'<li><b>{e(t)}</b><p class="small">{e(x)}</p></li>' for t, x in P.TIMELINE[3:])}</ol></div></section>
<section><div class="folds"><a class="go" href="about.html#tell"><span class="badge">{ui.icon("send")}</span><span><b>Did your email come?</b><span class="small">Send in your two dates, so the next person can see them here</span></span>{ui.icon("chevron-right")}</a><a class="go" href="index.html"><span class="badge">{ui.icon("list-checks")}</span><span><b>What to prepare while you wait</b><span class="small">Steps and papers for the stage you’re at</span></span>{ui.icon("chevron-right")}</a></div></section>"""
write("timeline.html", ui.page("timeline.html", "German student visa waiting time in Lagos", f"Who the German consulate in Lagos is calling now: people who registered around {day(q1[1])}, reported on {day(q1[0])}. See how the student visa waiting list moved in 2026.", body, [*CORE, "setup.js", "timeline_app.js"], f"<script>const QUEUE = {dumps({'reported': q1[0], 'reached': q1[1]})};</script>", area="visa", tab="index.html"))

# ---- One plain page of questions for each subject, so that people can find it by searching ----
links = []
for s in subs:
    d = json.loads((H / f"content/subjects/{s['id']}.json").read_text(encoding="utf-8")); asked = [c for c in d["cards"] if c["r"]]; slug = re.sub(r"[^a-z0-9]+", "-", s["label"].lower()).strip("-"); name = f"questions/{slug}.html"
    if s["id"] == "general": continue
    likely = [c for c in d["cards"] if not c["r"]][:max(12, 30 - len(asked))]
    qa = lambda rows: "".join(f'<details class="fold"><summary><span>{e(c["q"])}</span></summary><div class="in"><p>{e(c["a"])}</p></div></details>' for c in rows)
    body = f"""<a class="back" href="../test.html">{ui.icon("chevron-left")}Visa test</a>
<h1>German student visa test: {e(s["label"])}</h1>
<p class="lead">At the student visa appointment in Lagos you get a short written test on your bachelor’s subject. Members report about 9 questions in 5 to 10 minutes.</p>
<p class="mt2"><a class="btn btn--main" href="../test.html?subject={s["id"]}">{ui.icon("play")}Practise with a timer</a></p>
{f'<section><h2>Questions people reported</h2><p class="small" style="margin:4px 0 16px">From two Telegram groups, “Nigerian Students and Experts in Germany” and “Study in Germany”, sometimes by people with a related degree. Tap one for the answer.</p><div class="folds" data-one>{qa(asked)}</div></section>' if asked else ""}
<section><h2>{"More questions to expect" if asked else "Questions to expect"}</h2><p class="small" style="margin:4px 0 16px">{"" if asked else "Nobody has reported questions for this subject yet. "}These are likely ones on the basics of the degree.</p><div class="folds" data-one>{qa(likely)}</div></section>
<section><p class="small">No lecturer has checked these answers, so compare them with your own notes. <a href="../about.html#tell">Report a mistake</a>.</p></section>"""
    write(name, ui.page(name, f"{s['label']}: German student visa test questions", f"Practice questions and answers for the German student visa written test in Lagos for {s['label']} graduates{', including ' + str(len(asked)) + ' that applicants reported' if len(asked) > 2 else ''}.", body, CORE, area="test", tab="test.html")); links.append((s["label"], name))
write("questions/index.html", ui.page("questions/index.html", "German student visa test questions by degree", "Questions and answers for the written test at the German student visa appointment in Lagos, for 23 bachelor’s subjects.", f"""<a class="back" href="../test.html">{ui.icon("chevron-left")}Visa test</a><h1>Visa test questions by degree</h1><p class="lead">Choose what you studied for your bachelor’s.</p><section style="margin-top:28px"><div class="folds">{"".join(f'<a class="go" href="{n.split("/")[1]}"><span><b>{e(l)}</b></span>{ui.icon("chevron-right")}</a>' for l, n in links)}</div></section>""", CORE, area="test", tab="test.html"))

# ---- About, privacy and the message form ----
write("about.html", ui.page("about.html", "About", "Where the content on Naija to Germany comes from, and what the site saves about you.", (H / "content/about.html").read_text(encoding="utf-8").replace("{repo}", ui.REPO).replace("{back}", f'<a class="back" href="index.html">{ui.icon("chevron-left")}My visa</a>').replace("{checked}", day(official["checked"])), [*CORE, "setup.js", "about_app.js"], area="visa", tab="index.html"))
write("admin.html", ui.page("admin.html", "Site numbers", "", '<div id="admin"><p>Loading…</p></div>', [*CORE, "admin_app.js"], area="learn", tab="-", index=False))
write("404.html", ui.page("404.html", "Page not found", "", '<h1>This page doesn’t exist</h1><p class="lead">The link may be old.</p><p class="mt2"><a class="btn btn--main" href="/">Go to the start</a></p>', [], area="visa", tab="-", index=False).replace('href="app.css"', 'href="/app.css"').replace('href="icon', 'href="/icon').replace('href="site.w', 'href="/site.w'))
pages = ["index.html", "study.html", "cards.html", "test.html", "timeline.html", "notes.html", "about.html", "questions/index.html", *(n for _, n in links)]
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{ui.address(p)}</loc></url>" for p in pages) + "</urlset>\n")
write("site.webmanifest", json.dumps({"name": ui.BRAND, "short_name": "To Germany", "start_url": "/", "display": "standalone", "background_color": "#f1faf6", "theme_color": "#0b7a5c", "icons": [{"src": f"/icon-{n}.png", "sizes": f"{n}x{n}", "type": "image/png", "purpose": "any maskable"} for n in (192, 512)]}))
for f in (H / "static").glob("*.*"): shutil.copy(f, OUT / f.name)
shutil.copy(H.parent / "LICENSES.md", OUT / "licences.txt")
for f in (H / "src").glob("*.*"): shutil.copy(f, OUT / f.name)
A = Path(a.audio) if a.audio else None
write("audio.js", (A / "audio.js").read_text(encoding="utf-8") if A else "window.AUDIO = {};\n")
keep = {f.name for f in A.glob("*.mp3")} if A else set()
for f in (OUT / "audio").glob("*.mp3"):      # clips from an earlier build that are no longer used
    if f.name not in keep: f.unlink()
if A: shutil.copytree(A, OUT / "audio", dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.js", "*.wav"))
write("robots.txt", f"User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: {ui.SITE}/sitemap.xml\n")
print("built", OUT, "|", len(subs), "subjects:", ", ".join(f'{s["id"]} {s["n"]}/{s["asked"]}' for s in subs))
