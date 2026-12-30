// The Lessons page: this week, today's two lessons, and the map of the whole course.
extendLessons(D);
const KEY = "study-v1", TOTAL = 84, S = load(KEY, {});
const LINE = ["#2b5ce6", "#0b7a5c", "#c2410c", "#86328c", "#0e7490", "#b4236a", "#4a7510", "#5b3fd6", "#8f5a06", "#1d5fc4", "#c4291c", "#0f6e66"];
const todayNum = () => Math.min(TOTAL, Math.max(1, courseDay()));
let day = todayNum();
const save = () => store(KEY, S), me = () => (S.me = S.me || {}), rec = n => (me()[n] = me()[n] || {}), peek = n => (S.me || {})[n] || {};
const isRest = n => n % 7 === 0, lesson = n => D.cs[String(n)], pass = q => Math.ceil(q.length * 0.8), dateOf = n => new Date(COURSE_START.getFullYear(), COURSE_START.getMonth(), COURSE_START.getDate() + n - 1);
const gDone = n => { const r = peek(n); return isRest(n) ? !!r.g0 : [0, 1, 2, 3].every(i => r["g" + i]); };
// people who did not study computer science practise their own subject instead of the computer science lesson
const cDone = n => { const r = peek(n), L = lesson(n); if (!hasCS()) return isRest(n) || !!r.v0; return isRest(n) || !L || (!!r.read && (r.quiz || 0) >= pass(L.quiz)); };
const state = n => gDone(n) && cDone(n) ? "full" : !isRest(n) && (gDone(n) || (cDone(n) && (peek(n).read || peek(n).v0)) || peek(n).g1 || peek(n).g0) ? "half" : "";
const gParts = r => new Set([...(r.gp || []), ...(r.g1 ? ["Learn", "Listen", "Quiz"] : []), ...(r.g2 ? ["Speak"] : []), ...(r.g3 ? ["Write"] : [])]);
const cParts = (r, L) => new Set([...(r.cp || []), ...(r.read ? ["Read", "Try"] : []), ...((r.quiz || 0) >= pass(L.quiz) ? ["Quiz"] : [])]);

function openGerman(n, part) {
  const r = rec(n), mark = p => { r.gp = [...new Set([...(r.gp || []), p])]; if (p === "Quiz") r.g1 = true; if (p === "Speak") r.g2 = true; if (p === "Write") r.g3 = true; save(); };
  const scr = germanScreens(n, r, mark, save), at = part ? scr.findIndex(s => s.part === part) : (r.gi || 0) < scr.length - 1 ? r.gi || 0 : 0;
  Player.open({ screens: scr, at, area: "learn", moved: i => { r.gi = i; save(); }, closed: render });
}
function openCS(n, part) {
  const L = lesson(n), r = rec(n), mark = p => { r.cp = [...new Set([...(r.cp || []), p])]; if (p === "Try") r.read = true; save(); };
  const scr = csScreens(L, r, pass(L.quiz), mark), at = part ? scr.findIndex(s => s.part === part) : (r.ci || 0) < scr.length - 1 ? r.ci || 0 : 0;
  Player.open({ screens: scr, at, area: "test", moved: i => { r.ci = i; save(); }, closed: render });
}
const chips = (parts, done) => `<div class="chips">${parts.map(([p, ic]) => `<span class="${done.has(p) ? "ok" : ""}">${icon(done.has(p) ? "check" : ic)}${p}</span>`).join("")}</div>`;
const btnText = (done, parts) => done.size >= parts.length ? "Do it again" : done.size ? "Continue" : "Start";

function render() {
  const wk = Math.ceil(day / 7), from = (wk - 1) * 7 + 1, d = dateOf(day), W = D.weeks[wk - 1];
  $("wktitle").textContent = `Week ${wk}`; $("wktheme").textContent = W.theme; $("prev").disabled = wk <= 1; $("next").disabled = wk >= 12;
  $("days").innerHTML = Array.from({ length: 7 }, (_, k) => { const n = from + k, x = dateOf(n), s = state(n); return `<button data-day="${n}" class="${s}${n === todayNum() ? " now" : ""}" aria-pressed="${n === day}" aria-label="${x.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${s === "full" ? ", done" : ""}"><span>${n === todayNum() ? "Today" : x.toLocaleDateString("en-GB", { weekday: "short" })}</span><span class="dot">${s === "full" ? icon("check") : x.getDate()}</span></button>`; }).join("");
  $("dtitle").textContent = isRest(day) ? "Rest day" : `Day ${day}`; $("ddate").textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  $("today").hidden = day === todayNum();
  const r = peek(day), G = germanOf(day), C = isRest(day) || !hasCS() ? null : lesson(day), gd = gParts(r), h = [];
  if (G) h.push(`<section class="hero lesson" data-area="learn"><div class="row"><span class="pill">German</span><span class="small">about 45 min</span></div><h2>${esc(shortTitle(G.title))}</h2>${chips(G_PARTS, gd)}<button class="btn btn--white" id="gstart">${icon("play")}${btnText(gd, G_PARTS)}</button></section>`);
  if (C) { const cd = cParts(r, C); h.push(`<section class="hero lesson" data-area="test"><div class="row"><span class="pill">Computer science</span><span class="small">about 1 hour</span></div><h2>${esc(shortTitle(C.title))}</h2>${chips(C_PARTS, cd)}<button class="btn btn--white" id="cstart">${icon("play")}${btnText(cd, C_PARTS)}</button></section>`); }
  if (!hasCS() && !isRest(day)) h.push(`<section class="hero lesson" data-area="test"><div class="row"><span class="pill">Visa test</span><span class="small">about 15 min</span></div><h2>${esc(subjectName())}</h2>${r.v0 ? `<div class="chips"><span class="ok">${icon("check")}Done for this day</span></div>` : "<p>Ten new questions, plus the ones you got wrong.</p>"}<a class="btn btn--white" href="cards.html#visa">${icon("play")}${r.v0 ? "Do more" : "Start"}</a></section>`);
  if (day % 7 === 6) h.push(`<a class="go" href="test.html" data-area="test"><span class="badge">${icon("clipboard-check")}</span><span><b>Mock visa test</b><span class="small">Nine questions, once a week</span></span>${icon("chevron-right")}</a>`);
  if (isRest(day)) h.push(`<section class="hero lesson" data-area="learn"><span class="badge">${icon("coffee")}</span><h2>A light day</h2><p>Just your flashcards and this week’s phrases. Then rest.</p></section>`);
  h.push(`<a class="go" href="cards.html" data-area="cards"><span class="badge">${icon(r.g0 ? "check" : "layers")}</span><span><b>Flashcards</b><span class="small">${r.g0 ? "Done for this day" : "About 15 minutes of German words"}</span></span>${icon("chevron-right")}</a>`);
  $("lessons").innerHTML = h.join("");
  if ($("gstart")) $("gstart").onclick = () => openGerman(day);
  if ($("cstart")) $("cstart").onclick = () => openCS(day);
  $("phrases").innerHTML = pairList(W.phrases.map(p => p.split(" = ")));
  course(wk); stats();
}

const daysOf = w => Array.from({ length: 6 }, (_, k) => (w - 1) * 7 + k + 1);
function course(open) {
  $("weeks").innerHTML = D.weeks.map((W, i) => { const w = i + 1, done = daysOf(w).filter(n => state(n) === "full").length;
    return `<button data-week="${w}" style="--lc:${LINE[i]}" aria-pressed="${w === open}"><span class="wk">${w}</span><b>${esc(W.theme.replace(/ \(.*/, ""))}</b><span class="meter"><i style="transform:scaleX(${done / 6})"></i></span></button>`; }).join("");
  $("week").style.setProperty("--lc", LINE[open - 1]);
  $("week").innerHTML = `<h3>Week ${open}: ${esc(D.weeks[open - 1].theme)}</h3><ol class="line">${daysOf(open).map(n => `<li><button data-day="${n}" data-go class="${state(n)}${n === todayNum() ? " here" : ""}"><span class="stop"></span><span><b>${esc(shortTitle(germanOf(n)?.title || ""))}</b><span class="small">${n === todayNum() ? "Today. " : ""}${hasCS() ? `Computer science: ${esc(shortTitle(lesson(n)?.title || ""))}` : ""}</span></span></button></li>`).join("")}</ol>`;
}

function streakOf() { let s = 0, n = todayNum(); if (!(gDone(n) && cDone(n))) n--; while (n >= 1 && gDone(n) && cDone(n)) { s++; n--; } return s; }
function stats() {
  let full = 0, quizzes = 0, hd = 0; const t = todayNum(), from = Math.max(1, t - 13);
  for (let k = 1; k <= TOTAL; k++) { if (!isRest(k) && gDone(k) && cDone(k)) full++; const L = lesson(k); if (L && (peek(k).quiz || 0) >= pass(L.quiz)) quizzes++; }
  for (let k = from; k <= t; k++) if (gDone(k) && cDone(k)) hd++;
  $("nums").innerHTML = [[streakOf(), "day streak"], [full, "full days"], [Math.round(100 * hd / (t - from + 1)) + "%", "of the last 14 days"]].map(([v, l]) => `<div><strong>${v}</strong><span>${l}</span></div>`).join("");
}

document.addEventListener("click", ev => {
  const w = ev.target.closest("[data-week]"); if (w) return course(+w.dataset.week);
  const b = ev.target.closest("[data-day]");
  if (b) { day = +b.dataset.day; render(); if ("go" in b.dataset) scrollTo({ top: 0, behavior: "smooth" }); }
});
$("prev").onclick = () => { day = Math.max(1, day - 7); render(); };
$("next").onclick = () => { day = Math.min(TOTAL, day + 7); render(); };
$("today").onclick = () => { day = todayNum(); render(); };
$("share").onclick = async () => {
  const n = todayNum(), r = peek(n), L = lesson(n);
  const txt = `${ME.name ? ME.name + ", d" : "D"}ay ${n}: German ${gDone(n) ? "done" : "not yet"}, ${hasCS() ? "computer science" : "visa test cards"} ${isRest(n) ? "rest day" : cDone(n) ? "done" : "not yet"}${hasCS() && L && r.quiz != null ? ` (quiz ${r.quiz}/${L.quiz.length})` : ""}. Streak: ${streakOf()} days.`;
  try { await navigator.clipboard.writeText(txt); $("shared").textContent = "Copied. Send it to your study partner."; } catch { $("shared").textContent = txt; }
};
$("total").textContent = `${Object.values(LS.german).flat().length} German lessons${hasCS() ? `, ${Object.keys(D.cs).length} computer science lessons` : ""} and ${Object.keys(window.AUDIO || {}).length.toLocaleString("en-GB")} German recordings.`;
render(); tabs(["say", "course", "progress", "tips"]);
