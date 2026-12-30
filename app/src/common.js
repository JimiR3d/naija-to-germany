// Shared by every page: this person's details, saving, German voice, backup. Everything is saved in this browser first.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); window.Account?.changed(k); };
const DAY_MS = 86400000;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// what the person told us in the set-up: name, subject, stage, reg, mail, appt, uni, start (their day 1), cs (extra computer science lessons)
const ME = load("me-v1", {}); if (!ME.start) ME.start = dayKey();
const saveMe = () => store("me-v1", ME);
const COURSE_START = new Date(ME.start + "T00:00:00");
// a link such as test.html?subject=law opens that subject without changing what the person chose
const PICKED = new URLSearchParams(location.search).get("subject");
const isSubject = id => (window.SUBJECTS || []).some(s => s.id === id);
const SUBJECT = () => isSubject(PICKED) ? PICKED : isSubject(ME.subject) ? ME.subject : "general";
const subjectName = () => (window.SUBJECTS || []).find(s => s.id === SUBJECT())?.label || "Visa test";
const hasCS = () => SUBJECT() === "cs" || !!ME.cs;
const niceDate = d => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const daysTo = d => Math.round((new Date(d + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / DAY_MS);
const courseDay = () => Math.floor((new Date().setHours(0, 0, 0, 0) - COURSE_START) / DAY_MS) + 1;
const person = () => "me";

// Their own answers (course, lecturer, project), typed on the Visa test page.
const about = k => (load("mock-v1", {})[person()] || {})[k] || "";
const answer = c => { const mine = c.me ? about(c.me) : ""; return !mine ? c.a : c.me === "course" && about("backup") ? `${mine}. If they ask for another: ${about("backup")}` : mine; };

const Voice = {
  list: [],
  init() {
    if (!("speechSynthesis" in window)) return;
    const get = () => { Voice.list = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)); };
    get(); speechSynthesis.addEventListener?.("voiceschanged", get);
  },
  // a recorded file wins; otherwise the phone's own German voice reads it
  say(text, { rate = 0.9, alt = false, done } = {}) {
    const f = window.AUDIO && ((alt && window.AUDIO["2|" + text]) || window.AUDIO[text]);
    if (f) { Voice.a?.pause(); const a = Voice.a = new Audio("audio/" + f); a.playbackRate = rate < 0.75 ? 0.8 : 1; a.preservesPitch = true; a.onended = () => done && done(); a.play().catch(() => {}); return true; }
    if (!("speechSynthesis" in window)) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\//g, ", ")); u.lang = "de-DE"; u.rate = rate;
    const v = Voice.list; if (v.length) u.voice = alt && v.length > 1 ? v[1] : v[0];
    if (alt) u.pitch = 1.25;
    if (done) u.onend = done;
    speechSynthesis.speak(u); return true;
  },
  stop() { Voice.a?.pause(); if ("speechSynthesis" in window) speechSynthesis.cancel(); },
};
Voice.init();

const BACKUP_KEYS = ["me-v1", "study-v1", "cards-v1", "mock-v1", "steps-v1", "docs-v1", "reminders-v1"];
function backupDownload() {
  const data = Object.fromEntries(BACKUP_KEYS.map(k => [k, load(k, null)]).filter(([, v]) => v !== null));
  saveFile(`germany-guide-backup-${dayKey()}.json`, JSON.stringify({ app: "germany", saved: new Date().toISOString(), data }), "application/json");
}
async function backupRestore(file) {
  const j = JSON.parse(await file.text());
  if (j.app !== "germany" || !j.data) throw new Error("not a backup");
  for (const k of BACKUP_KEYS) if (j.data[k] != null) store(k, j.data[k]);
}
function saveFile(name, text, type) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- shared look: icons, German/English pairs ----------
const icon = (n, c = "i") => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${(window.ICONS || {})[n] || ""}</svg>`;
const codeOnly = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>");
// explanation text: German in 'quotes' stands out, arrows are arrows
const fmt = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/(^|[\s(\/])'([^'<>]+(?:'[a-z][^'<>]*)?)'(?=[\s.,;:!?)\/]|$)/g, '$1<b class="q">$2</b>').replace(/-&gt;/g, "→").replace(/\n/g, "<br>");
const genderOf = de => (String(de).match(/^(der|die|das)\b(?!\/)/) || [])[1];
const deHtml = de => { const g = genderOf(de); return g ? `<span class="${g}">${g}</span> ${esc(de.slice(4))}` : esc(de); };
const pair = (de, en, alt) => `<button class="pair" data-say="${esc(de)}"${alt ? " data-alt" : ""}><span class="spk">${icon("volume-2")}</span><span><span class="de" lang="de">${deHtml(de)}</span><span class="en">${esc(en)}</span></span></button>`;
const pairList = rows => `<div class="${rows.length > 3 && rows.every(([d, e]) => d.length < 17 && e.length < 26) ? "tiles" : "pairs"}">${rows.map(([d, e]) => pair(d, e)).join("")}</div>`;
const shortTitle = t => t.replace(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Day \d+):\s*/, "");
function sayFrom(b) {
  document.querySelectorAll(".playing-now").forEach(x => x.classList.remove("playing-now"));
  b.classList.add("playing-now");
  const off = () => b.classList.remove("playing-now");
  if (!Voice.say(b.dataset.say, { alt: "alt" in b.dataset, done: off })) off();
  else setTimeout(off, 9000);
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-say]"); if (b) sayFrom(b); });

// ---------- opening one fold closes the others beside it, and what was tapped stays under the finger ----------
document.addEventListener("click", ev => {
  const s = ev.target.closest("summary"), d = s?.parentElement; if (!d || d.open) return;
  const box = d.closest(".p-body") || document.scrollingElement, top = s.getBoundingClientRect().top;
  (d.closest("[data-one]") || d.parentElement).querySelectorAll("details[open]").forEach(x => { if (!x.contains(d) && !d.contains(x)) x.open = false; });
  box.scrollTop += s.getBoundingClientRect().top - top;
});
// a row of section buttons: [data-tab="x"] shows #t-x and hides the others
function tabs(names) {
  const show = t => { t = names.includes(t) ? t : names[0]; names.forEach(k => { $("t-" + k).hidden = k !== t; }); document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t)); };
  document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { show(b.dataset.tab); history.replaceState(null, "", "#" + b.dataset.tab); }));
  addEventListener("hashchange", () => show(location.hash.slice(1))); show(location.hash.slice(1));
}

// ---------- full screen player: one thing per screen, Back and Next at the bottom ----------
// screen = { part, html, bind(el, api), next: "Next", wait: true (Next stays off until api.ready()), leave() }
const Player = {
  on: false,
  open({ screens, at = 0, area, moved, closed }) {
    const box = $("player"); let i = Math.min(Math.max(0, at), screens.length - 1);
    if (area) box.dataset.area = area;
    const rest = document.querySelectorAll("body > header, body > main, body > nav"), back = document.activeElement;
    const close = () => {
      if (!Player.on) return; Player.on = false; Voice.stop(); Player.stop?.(); box.hidden = true; box.innerHTML = ""; document.body.classList.remove("busy");
      rest.forEach(x => { x.inert = false; }); removeEventListener("popstate", close); closed && closed(); back?.isConnected && back.focus?.({ preventScroll: true });
    };
    const show = () => {
      Voice.stop(); Player.stop?.(); Player.stop = null; const s = screens[i], same = screens.filter(x => x.part === s.part), last = i === screens.length - 1;
      box.innerHTML = `<div class="p-top"><button class="round" id="pclose" aria-label="Close">${icon("x")}</button><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${screens.length}" aria-valuenow="${i + 1}"><i style="transform:scaleX(${(i + 1) / screens.length})"></i></div><span class="small">${esc(s.part)}${same.length > 1 ? ` ${same.indexOf(s) + 1}/${same.length}` : ""}</span></div>
        <div class="p-body"><div class="p-in${s.cls ? " " + s.cls : ""}" id="pin" tabindex="-1" style="outline:0">${s.html()}</div></div>
        <div class="p-foot" id="pfoot"><div><div class="fb" id="pfb" aria-live="polite" hidden></div><div class="acts">${i ? `<button class="round" id="pback" aria-label="Back" style="width:56px;height:56px">${icon("chevron-left")}</button>` : ""}<button class="btn btn--main" id="pnext"${s.wait ? " disabled" : ""}>${esc(s.next || (last ? "Finish" : "Next"))}</button></div></div></div>`;
      const api = {
        ready() { $("pnext").disabled = false; },
        feedback(ok, text) { $("pfoot").classList.add(ok ? "is-good" : "is-bad"); $("pfb").hidden = false; $("pfb").innerHTML = `<b>${ok ? "Right!" : "Not quite"}</b>${text ? `<p>${fmt(text)}</p>` : ""}`; api.ready(); },
      };
      $("pclose").onclick = () => history.back();
      if ($("pback")) $("pback").onclick = () => { i--; show(); };
      $("pnext").onclick = () => { s.leave && s.leave(); if (last) return history.back(); i++; moved && moved(i); show(); };
      s.bind && s.bind($("pin"), api);
      $("pin").focus({ preventScroll: true });
    };
    Player.on = true; box.hidden = false; document.body.classList.add("busy"); rest.forEach(x => { x.inert = true; });
    history.pushState({ player: 1 }, ""); addEventListener("popstate", close); show();
  },
};
document.addEventListener("keydown", ev => { if (Player.on && ev.key === "Escape") history.back(); });

// quiz questions as screens. qs = [{q, o:[..], a, x}]
function quizScreens(qs, part, finished) {
  const picks = [];
  return qs.map((Q, n) => ({
    part, wait: true, next: n + 1 < qs.length ? "Next question" : "See my score",
    html: () => `<h2>${fmt(Q.q)}</h2><div class="opts">${Q.o.map((o, k) => `<button class="btn opt" data-k="${k}">${codeOnly(o)}</button>`).join("")}</div>`,
    bind(el, api) {
      const paint = k => { el.querySelectorAll(".opt").forEach(b => { const v = +b.dataset.k; b.disabled = true; b.classList.add(v === Q.a ? "is-right" : v === k ? "is-wrong" : "dim"); }); api.feedback(k === Q.a, Q.x); };
      if (picks[n] != null) return paint(picks[n]);
      el.querySelectorAll(".opt").forEach(b => b.onclick = () => { picks[n] = +b.dataset.k; paint(picks[n]); $("pnext").focus(); });
    },
    leave() { if (n + 1 === qs.length) finished(qs.filter((q, j) => picks[j] === q.a).length); },
  }));
}
