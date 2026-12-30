// Builds the screens of a German lesson and of a computer science lesson.
const LS = window.LESSONS || { german: {}, cs: {}, reminders: [] };
function extendLessons(D) {
  for (const [w, list] of Object.entries(LS.cs)) list.forEach((l, i) => {
    D.cs[(w - 1) * 7 + i + 1] = { title: l.title, read: l.read, example: l.example, try: l.try, answer: l.try_answer, quiz: l.quiz.map(q => ({ q: q.q, o: q.options, a: q.answer, x: q.why })) };
  });
}
const germanOf = n => (n % 7 ? (LS.german[Math.ceil(n / 7)] || [])[(n - 1) % 7] : null);
const G_PARTS = [["Learn", "lightbulb", "Short cards, German with English"], ["Listen", "headphones", "A conversation you can play line by line"], ["Quiz", "circle-help", "Quick questions"], ["Speak", "messages-square", "A role play, with a friend or on your own"], ["Write", "pencil-line", "A few sentences, then a model answer"]];
const C_PARTS = [["Read", "book-open", "One idea per screen"], ["Try", "code", "An exercise with the answer"], ["Quiz", "circle-help", "Quick questions"]];

const blocksHtml = b => {
  let out = "", rows = [];
  const flush = () => { if (rows.length) out += pairList(rows); rows = []; };
  for (const x of b) if (typeof x === "string") { flush(); out += `<p class="say">${fmt(x)}</p>`; } else rows.push(x);
  flush(); return out;
};
const bubbles = (lines, people) => `<div class="chat" id="chat">${lines.map((d, i) => { const r = people.indexOf(d.who) % 2 === 1; return `<div class="bub${r ? " r" : ""}" data-i="${i}"><span class="av" aria-hidden="true">${esc(d.who.replace(/^(Partner|Person|Role|Speaker) /i, "").slice(0, 1).toUpperCase())}</span><button data-line="${i}"><span class="bub-play">${icon("volume-2")}</span><span class="de" lang="de">${esc(d.de)}</span><span class="en">${esc(d.en)}</span></button></div>`; }).join("")}</div>`;
// play one line or the whole conversation, lighting up the line that is speaking
function bindChat(el, lines, people) {
  let run = 0; const mark = i => { el.querySelectorAll(".bub").forEach((b, k) => b.classList.toggle("playing-now", k === i)); if (i >= 0) el.querySelector(`.bub[data-i="${i}"]`).scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const say = (i, rate, me, next) => { mark(i); Voice.say(lines[i].de, { rate, alt: people.indexOf(lines[i].who) % 2 === 1, done: () => { if (me !== run) return; mark(-1); next && next(); } }); };
  const all = rate => { const me = ++run, go = i => { if (me !== run) return; if (i < lines.length) say(i, rate, me, () => setTimeout(() => go(i + 1), 350)); else label(false); }; label(true); go(0); };
  const stop = () => { run++; Voice.stop(); mark(-1); label(false); };
  const label = on => { const b = el.querySelector("#gplay"); if (b) { b.innerHTML = icon(on ? "square" : "play"); b.setAttribute("aria-label", on ? "Stop" : "Play the conversation"); b.dataset.on = on ? 1 : ""; } };
  el.querySelectorAll("[data-line]").forEach(b => b.onclick = () => { label(false); run++; say(+b.dataset.line, 0.85, run); });
  if (el.querySelector("#gplay")) { $("gplay").onclick = () => $("gplay").dataset.on ? stop() : all(0.9); $("gslow").onclick = () => all(0.65); }
  Player.stop = () => { run++; };
}

function lessonDone(title, text, links) {
  return { part: "Done", cls: "done", html: () => `<span class="medal">${icon("trophy")}</span><h2>${esc(title)}</h2><p class="say">${text()}</p>${links ? `<div class="row">${links}</div>` : ""}` };
}

// mark(part) is called when a part is finished; save() stores changes
function germanScreens(n, r, mark, save) {
  const L = germanOf(n), S = [];
  L.cards.forEach((c, i) => S.push({ part: "Learn", html: () => `${i ? "" : `<p class="small">After this lesson you can: ${esc(L.goal.charAt(0).toLowerCase() + L.goal.slice(1))}</p>`}${c.h ? `<h2>${fmt(c.h)}</h2>` : ""}${blocksHtml(c.b)}`, leave: i + 1 === L.cards.length ? () => mark("Learn") : null }));
  const people = [...new Set(L.dialogue.map(d => d.who))];
  S.push({ part: "Listen", html: () => `<h2>Listen to the conversation</h2><div class="row"><button class="round round--big" id="gplay" aria-label="Play the conversation">${icon("play")}</button><button class="btn btn--small" id="gslow">${icon("turtle")}Slower</button><button class="btn btn--small" id="gen" aria-pressed="false">${icon("eye-off")}Hide English</button></div><p class="small">Tap any line to hear it again. Then play it once more and speak along.</p>${bubbles(L.dialogue, people)}`,
    bind(el) { bindChat(el, L.dialogue, people); $("gen").onclick = () => { const h = $("chat").classList.toggle("hide-en"); $("gen").innerHTML = icon(h ? "eye" : "eye-off") + (h ? "Show English" : "Hide English"); $("gen").setAttribute("aria-pressed", h); }; } });
  if (L.listen_questions?.length) S.push({ part: "Listen", html: () => `<h2>Did you catch it?</h2><p class="small">Answer out loud, then tap to check.</p><div>${L.listen_questions.map(q => `<details class="fold"><summary><span>${fmt(q.q)}</span></summary><div class="in"><p>${fmt(q.a)}</p></div></details>`).join("")}</div>` });
  S.at(-1).leave = () => mark("Listen");
  S.push(...quizScreens(L.quiz.map(q => ({ q: q.q, o: q.options, a: q.answer, x: q.why })), "Quiz", s => { r.gq = Math.max(r.gq || 0, s); r.gl = s; mark("Quiz"); }));
  const role = L.role, rp = role && [...new Set(role.lines.map(d => d.who))];
  S.push(role ? { part: "Speak", next: "I did it", leave: () => mark("Speak"), html: () => `<h2>Your turn to speak</h2><p class="say">${fmt(role.intro)}</p><p class="small">No partner? Play both parts out loud.</p>${bubbles(role.lines, rp)}${role.swap ? `<p class="say">${fmt(role.swap)}</p>` : ""}`, bind: el => bindChat(el, role.lines, rp) }
    : { part: "Speak", next: "I did it", leave: () => mark("Speak"), html: () => `<h2>Your turn to speak</h2>${L.speak.split(/\n|(?<=['.?!])\s+(?=(?:Partner |Person |Role |Round )?[A-Z0-9](?: |:|\.)(?:[a-z]+s)?[:' ])/).map(x => `<p class="say">${fmt(x)}</p>`).join("")}` });
  S.push({ part: "Write", next: "Done", leave: () => { const v = $("gw").value; if (v !== (r.gw || "")) r.gw = v; mark("Write"); }, html: () => `<h2>Write it yourself</h2><p class="say">${fmt(L.write)}</p><textarea id="gw" rows="5" lang="de" placeholder="Write in German here" aria-label="Your German writing">${esc(r.gw || "")}</textarea><details class="fold"><summary><span>Compare with a model answer</span></summary><div class="in"><p lang="de"><b>${codeOnly(L.write_model)}</b></p>${L.model_en ? `<p class="muted">${codeOnly(L.model_en)}</p>` : ""}</div></details>`,
    bind() { $("gw").oninput = ev => { r.gw = ev.target.value; save(); }; } });
  S.push(lessonDone("German done for today", () => `${r.gl != null ? `Quiz: ${r.gl} of ${L.quiz.length}. ` : ""}Now do your flashcards so the new words stay in your head.`, `<a class="btn" href="cards.html">${icon("layers")}Flashcards</a>`));
  return S;
}

function csScreens(L, r, pass, mark) {
  // short facts share a screen, longer ones get their own
  const packs = []; for (const x of L.read) { const p = packs.at(-1); if (p && p.join("").length + x.length < 260) p.push(x); else packs.push([x]); }
  const S = packs.map((p, i) => ({ part: "Read", html: () => `${i ? "" : `<h2>${esc(shortTitle(L.title))}</h2>`}${p.map(x => `<p class="say">${codeOnly(x)}</p>`).join("")}` }));
  if (L.example) S.push({ part: "Read", html: () => `<h2>Worked example</h2><p class="say">${codeOnly(L.example)}</p>` });
  S.at(-1).leave = () => mark("Read");
  S.push({ part: "Try", leave: () => mark("Try"), html: () => `<h2>Try it</h2><p class="say">${codeOnly(L.try)}</p>${L.answer ? `<details class="fold"><summary><span>Show the answer</span></summary><div class="in"><p>${codeOnly(L.answer)}</p></div></details>` : ""}` });
  let got = 0; S.push(...quizScreens(L.quiz, "Quiz", s => { got = s; r.quiz = Math.max(r.quiz || 0, s); mark("Quiz"); }));
  S.push({ part: "Done", cls: "done", html: () => { const ok = got >= pass; return `<span class="medal">${icon(ok ? "trophy" : "rotate-ccw")}</span><h2>${ok ? "Passed" : "Nearly there"}</h2><p class="say">${got} of ${L.quiz.length} right. ${ok ? "Computer science is done for today." : `You need ${pass} to pass. Read it once more and try again.`}</p>`; } });
  return S;
}
