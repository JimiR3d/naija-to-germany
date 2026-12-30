// Flashcards: FSRS scheduling (the method Anki uses), two decks, German in both directions.
const { fsrs, createEmptyCard, State } = FSRS;
const F = fsrs({ request_retention: 0.9, enable_short_term: true, enable_fuzz: true });
const ALL = load("cards-v1", {});
let who = person(), deck = ALL.deck || "de", cur = null, shown = false, last = null, extra = 0;
let only = null;      // { ids, news, early }: a session on one topic or on the reported questions
const P = () => { const p = (ALL[who] = ALL[who] || {}); p.c = p.c || {}; p.d = p.d || {}; p.limit = p.limit || { de: 10, cs: 10 }; return p; };
const today = () => { const p = P(), k = dayKey(); return (p.d[k] = p.d[k] || { de: 0, der: 0, cs: 0, n: 0, miss: [] }); };
const save = () => { ALL.deck = deck; store("cards-v1", ALL); };
const byId = {}; CARDS.de.forEach(c => { byId[c.id] = c; }); CARDS.cs.forEach(c => { byId[c.id] = c; });

// card state is stored as a short list to stay small on the phone
const pack = c => [+c.due, +c.stability.toFixed(4), +c.difficulty.toFixed(4), c.scheduled_days, c.reps, c.lapses, c.learning_steps, c.state, c.last_review ? +c.last_review : 0];
const unpack = a => ({ due: new Date(a[0]), stability: a[1], difficulty: a[2], elapsed_days: 0, scheduled_days: a[3], reps: a[4], lapses: a[5], learning_steps: a[6], state: a[7], last_review: a[8] ? new Date(a[8]) : undefined });
const midnight = () => new Date().setHours(24, 0, 0, 0), dayStart = () => new Date().setHours(0, 0, 0, 0);
const isRev = id => id.endsWith("~"), base = id => id.replace("~", ""), sibling = id => isRev(id) ? base(id) : id + "~";
const inDeck = (id, d) => (base(id)[0] === "d") === (d === "de");
const seenToday = id => { const a = P().c[id]; return !!a && a[8] >= dayStart(); };

function queue(d = deck) {
  const p = P(), t = today(), now = Date.now(), learn = [], review = [], later = [];
  for (const [id, a] of Object.entries(p.c)) {
    if (!inDeck(id, d) || !byId[base(id)] || (only && !only.ids.has(base(id)))) continue;
    if (a[7] === State.Review) { if (only?.early.has(id) || (a[0] < midnight() && !seenToday(sibling(id)))) review.push(id); }
    else (a[0] <= now ? learn : later).push(id);
  }
  learn.sort((x, y) => p.c[x][0] - p.c[y][0]); later.sort((x, y) => p.c[x][0] - p.c[y][0]); review.sort((x, y) => p.c[x][0] - p.c[y][0]);
  const lim = p.limit[d] + extra, fresh = CARDS[d].filter(c => !p.c[c.id] && (!only || only.ids.has(c.id))).slice(0, only ? only.news : Math.max(0, lim - t[d])).map(c => c.id);
  // English to German starts on a later day, once the German side is known
  const rev = d === "de" && !only ? CARDS.de.filter(c => { const a = p.c[c.id]; return a && a[7] === State.Review && a[8] < dayStart() && !p.c[c.id + "~"]; }).slice(0, Math.max(0, p.limit.de - t.der)).map(c => c.id + "~") : [];
  return { learn, review, later, fresh, rev };
}
const left = q => q.learn.length + q.review.length + q.later.length + q.fresh.length + q.rev.length;

function pick() {
  const q = queue(); if (q.learn.length) return q.learn[0];
  const news = [...q.fresh, ...q.rev], n = today().n;
  if (q.review.length && (!news.length || n % 3 !== 2)) return q.review[0];
  if (news.length) return q.rev.length && n % 2 ? q.rev[0] : news[0];
  return q.review[0] || q.later[0] || null;      // only waiting cards left: show them a little early
}

const word = c => deHtml(c.de);
const sayBtn = (t, label) => `<button class="btn btn--small" data-say="${esc(t)}" aria-label="Hear: ${esc(t)}">${icon("volume-2")}${label}</button>`;
const big = (t, cls) => `${cls}${t.length > 34 ? " long" : ""}`;
function gap(ms) { const m = Math.round(ms / 60000); if (m < 60) return `${Math.max(1, m)} min`; const h = Math.round(m / 60); if (h < 24) return `${h} h`; const d = Math.round(h / 24); return d < 31 ? `${d} day${d > 1 ? "s" : ""}` : `${Math.round(d / 30.4)} mo`; }

const T_ICONS = { de: ["hand", "hash", "users", "puzzle", "zap", "palette", "link", "coffee", "utensils", "house", "train-front", "school", "briefcase", "heart-pulse", "calendar", "alarm-clock", "plane", "shirt", "smartphone", "smile"], cs: SUBJECT() === "cs" ? ["star", "binary", "chart-line", "calculator", "network", "search", "code", "blocks", "cpu", "database", "globe", "git-branch"] : ["book-open", "lightbulb", "calculator", "puzzle", "search", "globe", "star"] };
const learned = (d, t) => { const p = P(); return CARDS[d].filter(c => (t == null || c.t === t) && p.c[c.id]?.[7] === State.Review).length; };

// ---- the two decks and all topics ----
function render() {
  Voice.stop();
  const names = { de: ["German words", "learn"], cs: ["Visa test", "test"] };
  $("decks").innerHTML = ["de", "cs"].map(d => { const q = queue(d), n = left(q), k = learned(d), all = CARDS[d].length, rv = q.learn.length + q.later.length + q.review.length, nw = q.fresh.length + q.rev.length;
    return `<section class="hero deck" data-area="${d === "de" ? "cards" : "test"}"><div class="head" style="margin:0"><span class="pill">${names[d][0]}</span><span class="small">${k} of ${all} learned</span></div>
      <h2>${n ? `${n} card${n > 1 ? "s" : ""} for today` : "Done for today"}</h2>${d === "cs" ? `<p>${esc(subjectName())}</p>` : ""}<p>${n ? [rv ? `${rv} to review` : "", nw ? `${nw} new` : ""].filter(Boolean).join(", ") + `. About ${Math.max(2, Math.round(n * 0.6))} minutes.` : "The right ones will be waiting tomorrow."}</p>
      <div class="meter mt"><i style="transform:scaleX(${k / all})"></i></div><button class="btn btn--white" data-start="${d}">${n ? icon("play") + "Start" : "Learn 5 more"}</button></section>`; }).join("");
  document.querySelectorAll("[data-deck]").forEach(b => b.setAttribute("aria-pressed", b.dataset.deck === deck));
  $("topics").innerHTML = CARDS[deck === "de" ? "deTopics" : "csTopics"].map((t, i) => { const all = CARDS[deck].filter(c => c.t === i).length, k = learned(deck, i); return `<button class="topic" data-topic="${i}"><span class="badge">${icon(T_ICONS[deck][i])}</span><b>${esc(t)}</b><span class="small">${k ? `${k} of ${all}` : `${all} cards`}</span><span class="meter"><i style="transform:scaleX(${k / all})"></i></span></button>`; }).join("");
  $("limit").value = String(P().limit[deck]); $("limname").textContent = deck === "de" ? "German" : "visa test";
}

// browse one topic: every word with its English
function openTopic(t) {
  const list = CARDS[deck].filter(c => c.t === t), title = CARDS[deck === "de" ? "deTopics" : "csTopics"][t];
  Player.open({ area: deck === "de" ? "cards" : "test", closed: render, screens: [{ part: `${list.length} cards`, next: "Close", bind: () => { $("prac").onclick = () => { history.back(); addEventListener("popstate", () => setTimeout(() => practise(list)), { once: true }); }; }, html: () => `<h2>${esc(title)}</h2><button class="btn btn--main wide" id="prac">${icon("play")}Practise as flashcards</button><p class="small">${deck === "de" ? "Or tap a word to hear it." : "Or read through them. Tap a question to check."}</p>` + (deck === "de" ? `<div class="pairs">${list.map(c => pair(c.de, c.en)).join("")}</div>` : `<div>${list.map(c => `<details class="fold"><summary><span>${esc(c.q)}</span></summary><div class="in"><p>${esc(answer(c))}</p>${c.w ? `<p class="small">${esc(c.w)}</p>` : ""}</div></details>`).join("")}</div>`) }] });
}

// flashcards from one list only: what is due, then ten new ones; if all are learned, the ten due soonest
function practise(list, d = deck) {
  const c = P().c, ids = new Set(list.map(x => x.id)); only = { ids, news: 10, early: new Set() };
  if (!left(queue(d))) only.early = new Set(list.filter(x => c[x.id]).sort((a, b) => c[a.id][0] - c[b.id][0]).slice(0, 10).map(x => x.id));
  session(d);
}

// ---- a session: one card on the screen ----
let live = false, count = 0;
function session(d) {
  deck = d; if (!only && !left(queue(d))) extra = Math.max(0, today()[d] - P().limit[d]) + 5;
  save(); count = 0; live = true; last = null;
  const box = $("player"); box.dataset.area = d === "de" ? "cards" : "test"; box.hidden = false; document.body.classList.add("busy");
  document.querySelectorAll("body > header, body > main, body > nav").forEach(x => { x.inert = true; });
  history.pushState({ player: 1 }, ""); addEventListener("popstate", leave); draw();
}
function leave() {
  if (!live) return; live = false; cur = null; extra = 0; only = null; removeEventListener("popstate", leave); Voice.stop(); $("player").hidden = true; $("player").innerHTML = ""; document.body.classList.remove("busy");
  document.querySelectorAll("body > header, body > main, body > nav").forEach(x => { x.inert = false; }); render();
}
const frame = (n, inner, foot) => { $("player").innerHTML = `<div class="p-top"><button class="round" id="pclose" aria-label="Close">${icon("x")}</button><div class="meter"><i style="transform:scaleX(${count / Math.max(1, count + n)})"></i></div><span class="small" id="counts">${n} left</span><button class="round" id="undo" aria-label="Undo the last card"${last ? "" : " hidden"}>${icon("undo-2")}</button></div><div class="p-body"><div class="p-in" id="pin" tabindex="-1" style="outline:0">${inner}</div></div><div class="p-foot" id="acts"><div>${foot}</div></div>`; $("pclose").onclick = () => history.back(); $("undo").onclick = undo; $("pin").focus({ preventScroll: true }); };

function draw() {
  Voice.stop(); cur = pick(); shown = false;
  if (!cur) return finish();
  const c = byId[base(cur)], isNew = !P().c[cur], rev = isRev(cur);
  const topic = deck === "cs" ? CARDS.csTopics[c.t] : CARDS.deTopics[c.t];
  const ask = deck === "cs" ? "Write a short answer first, like in the real test" : rev ? "Type the German, if you like" : "";
  const front = deck === "cs" ? `<p class="${big(c.q, "cardq")}">${esc(c.q)}</p>` : rev ? `<p class="small">How do you say this in German?</p><p class="${big(c.en, "cardq")}">${esc(c.en)}</p>` : `<p class="${big(c.de, "cardq")}" lang="de">${esc(c.de)}</p><button class="round" data-say="${esc(c.de)}" aria-label="Hear it">${icon("volume-2")}</button><p class="small">What does it mean?</p>`;
  frame(left(queue()), `<div class="row" style="justify-content:center"><span class="pill">${esc(topic)}</span>${isNew ? '<span class="pill pill--sun">New</span>' : ""}${deck === "cs" && c.r && c.t ? '<span class="pill pill--good">Really asked</span>' : ""}</div>
    <div class="flash" id="card"><div class="front">${front}</div><div id="back" hidden></div></div>${ask ? `<textarea id="mine" rows="${deck === "cs" ? 2 : 1}" placeholder="${ask}" aria-label="${ask}" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>` : ""}`,
    `<button class="btn btn--main wide" id="flip">Show the answer</button>`);
  $("flip").onclick = flip; $("card").onclick = ev => { if (!ev.target.closest("button")) flip(); };
}

function flip() {
  if (shown || !cur) return; shown = true;
  const c = byId[base(cur)], mine = $("mine")?.value.trim() || ""; let h = "";
  if (deck === "cs") h = `<p class="${big(answer(c), "ans")}">${esc(answer(c))}</p>${c.w ? `<div class="exbox"><p class="small">${esc(c.w)}</p></div>` : ""}`;
  else {
    const same = s => s.toLowerCase().replace(/[^a-zäöüß ]/g, "").trim();
    if (isRev(cur) && mine) h += same(mine) === same(c.de) ? `<span class="pill pill--good">${icon("check")}Exactly right</span>` : `<p class="small">You wrote: <b>${esc(mine)}</b></p>`;
    h += isRev(cur) ? `<p class="ans" lang="de">${word(c)}</p>` : `<p class="ans">${esc(c.en)}</p>${genderOf(c.de) ? `<p lang="de"><b>${word(c)}</b></p>` : ""}`;
    if (c.pl || c.f) h += `<p class="small">${c.pl ? `Plural: <b lang="de">${esc(c.pl)}</b>` : ""}${c.pl && c.f ? "<br>" : ""}${c.f ? `Forms: <b lang="de">${esc(c.f)}</b>` : ""}</p>`;
    h += `<div class="exbox"><p class="de" lang="de">${esc(c.x)}</p><p class="small">${esc(c.y)}</p></div>${c.tip ? `<p class="small">${esc(c.tip)}</p>` : ""}<div class="row" style="justify-content:center">${sayBtn(c.de, "Word")}${sayBtn(c.x, "Sentence")}</div>`;
  }
  $("card").classList.add("open"); $("back").hidden = false; $("back").innerHTML = h;
  if ($("mine")) $("mine").hidden = true;
  const now = new Date(), r = F.repeat(P().c[cur] ? unpack(P().c[cur]) : createEmptyCard(now), now);
  $("acts").innerHTML = `<div><p class="small" style="text-align:center">Did you know it? The app shows it again after:</p><div class="grades" role="group" aria-label="How well did you know it?">${[[1, "Forgot"], [2, "Hard"], [3, "Good"], [4, "Easy"]].map(([g, l]) => `<button class="g${g}" data-grade="${g}"><span>${l}</span><span>${gap(r[g].card.due - now)}</span></button>`).join("")}</div></div>`;
  if (deck === "de") Voice.say(isRev(cur) ? c.de : c.x);
}

function grade(g) {
  if (!shown || !cur) return;
  const p = P(), t = today(), now = new Date(), old = p.c[cur];
  last = { who, deck, id: cur, old: old ? [...old] : null, t: JSON.stringify(t) };
  const card = F.repeat(old ? unpack(old) : createEmptyCard(now), now)[g].card;
  p.c[cur] = pack(card);
  if (only) { only.early.delete(cur); if (!old) only.news--; }
  if (!old) isRev(cur) ? t.der++ : t[deck]++;
  t.n++;
  if (g === 1 && !t.miss.includes(base(cur))) t.miss.push(base(cur));
  count++; save(); draw();
}
function undo() {
  if (!last || last.who !== who) return;
  const p = P(); last.old ? p.c[last.id] = last.old : delete p.c[last.id];
  p.d[dayKey()] = JSON.parse(last.t); if (only && !last.old) only.news++; deck = last.deck; last = null; count = Math.max(0, count - 1); save(); draw();
}

function finish() {
  const t = today(), miss = t.miss.filter(id => inDeck(id, deck)).map(id => byId[id]).filter(Boolean).slice(0, 8);
  const p = P(), more = CARDS[deck].some(c => !p.c[c.id] && (!only || only.ids.has(c.id)));
  // finishing a deck ticks today's flashcard task on the Lessons page
  const n = courseDay();
  if (!only && t.de + t.der + t.n > 0 && n >= 1 && n <= 84) { const s = load("study-v1", {}); s[who] = s[who] || {}; (s[who][n] = s[who][n] || {})[deck === "de" ? "g0" : "v0"] = true; store("study-v1", s); }
  const other = deck === "de" ? "cs" : "de", waiting = left(queue(other));
  frame(0, `<div class="p-in done" id="card"><span class="medal">${icon("trophy")}</span><h2>${only ? "Well done" : "Done for today"}</h2><p class="say">${only ? "That’s this set finished. The ones you forgot will come back in your daily cards." : `${deck === "de" ? "German" : "Visa test"} cards are finished. Come back tomorrow and the right ones will be waiting.`}</p></div>
    ${miss.length ? `<h3>Write these by hand once</h3><div class="pairs">${miss.map(c => c.de ? pair(c.de, c.en) : `<div class="card"><b>${esc(c.q)}</b><p class="small">${esc(answer(c))}</p></div>`).join("")}</div>` : ""}
    <div class="row" style="justify-content:center">${waiting ? `<button class="btn" data-next="${other}">${other === "cs" ? "Visa test" : "German"} cards (${waiting})</button>` : ""}${more ? '<button class="btn" id="more">Learn 5 more</button>' : ""}</div>`, `<button class="btn btn--main wide" id="fin">Finish</button>`);
  $("fin").onclick = () => history.back();
  if ($("more")) $("more").onclick = () => { if (only) only.news = 5; else extra = Math.max(0, today()[deck] - P().limit[deck]) + 5; draw(); };
}

function search() {
  const s = $("find").value.trim().toLowerCase(), out = $("found");
  if (s.length < 2) { out.innerHTML = ""; return; }
  const hits = [...CARDS.de.filter(c => (c.de + " " + c.en).toLowerCase().includes(s)), ...CARDS.cs.filter(c => (c.q + " " + answer(c)).toLowerCase().includes(s))].slice(0, 25);
  out.innerHTML = hits.length ? hits.map(c => c.de ? pair(c.de, c.en + (c.pl ? ` (plural ${c.pl})` : "")) : `<div class="card"><b>${esc(c.q)}</b><p class="small">${esc(answer(c))}</p></div>`).join("") : "<p>Nothing found.</p>";
}

document.addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.deck) { deck = d.deck; save(); render(); }
  else if (d.start) session(d.start);
  else if (d.next) { deck = d.next; extra = 0; only = null; last = null; count = 0; $("player").dataset.area = deck === "de" ? "cards" : "test"; save(); draw(); }
  else if (d.topic) openTopic(+d.topic);
  else if (d.grade) grade(+d.grade);
});
document.addEventListener("keydown", ev => {
  if (!live) return; if (ev.key === "Escape") return history.back();
  if (/TEXTAREA|INPUT|SELECT|BUTTON|SUMMARY/.test(ev.target.tagName)) return;
  if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); flip(); } else if (shown && "1234".includes(ev.key)) grade(+ev.key);
});
$("limit").onchange = ev => { P().limit[deck] = +ev.target.value; save(); render(); };
$("find").oninput = search;
$("bsave").onclick = backupDownload;
$("bload").onchange = async ev => {
  const f = ev.target.files[0]; if (!f) return;
  if (!confirm("Replace the progress on this phone with the backup?")) { ev.target.value = ""; return; }
  try { await backupRestore(f); location.reload(); } catch { $("bmsg").textContent = "That isn’t a backup from this app. Nothing was changed."; }
};
render();
if (location.hash === "#visa" && ME.done) { history.replaceState(null, "", "cards.html"); session("cs"); }
if (location.hash === "#asked" && ME.done) { history.replaceState(null, "", "cards.html"); const r = CARDS.cs.filter(c => c.r && !c.me); practise(r.length ? r : CARDS.cs, "cs"); }
