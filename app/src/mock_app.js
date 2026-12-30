// Timed mock of the written visa test: about 9 questions, theory, sums, and one course with its lecturer.
(() => {
  const box = $("mock"); if (!box || !window.CARDS) return;
  const M = load("mock-v1", {}), mine = () => (M[person()] = M[person()] || { runs: [], course: "" });
  let tick = 0;
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function questions() {
    const cs = CARDS.cs, recent = new Set((mine().runs.slice(-2)).flatMap(r => r.ids || []));
    const take = (list, n, used) => { const s = shuffle(list.filter(c => !used.has(c.id))); const pool = [...s.filter(c => !recent.has(c.id)), ...s.filter(c => recent.has(c.id))]; const out = []; for (const c of pool) { if (out.length === n) break; if (n < 4 || !out.some(o => o.t === c.t && c.t)) out.push(c); } out.forEach(c => used.add(c.id)); return out; };
    const used = new Set(), th = c => !c.s && !/course|lecturer|module|why do you want/i.test(c.q);
    const list = [...take(cs.filter(c => c.r && th(c)), 3, used), ...take(cs.filter(c => !c.r && th(c)), 2, used), ...take(cs.filter(c => c.r && c.s), 1, used), ...take(cs.filter(c => c.s), 2, used)];
    if (list.length < 8) list.push(...take(cs.filter(c => !c.me), 8 - list.length, used));   // subjects with few reported questions
    return [...list.map(c => ({ id: c.id, q: c.q, a: c.a })), { id: "course", q: "Name one course from your bachelor’s and the lecturer who taught it.", a: about("course") || "You haven’t written yours down yet. Add it under Your answers on the Visa test page." }];
  }
  const field = (id, name, rows = 3, eg = "") => `<label class="lab">${name} <textarea class="field" id="${id}" rows="${rows}" placeholder="${esc(eg)}">${esc(about(id))}</textarea></label>`;
  function home() {
    clearInterval(tick); const m = mine(), r = m.runs.slice(-5).reverse();
    box.innerHTML = `<div class="hero"><span class="pill">${icon("clock")}10 minutes</span><h2 style="margin-top:14px">Take a mock test</h2><p style="margin-top:8px">Nine questions like the real one. No calculator, and don’t leave anything blank.</p>
      <div class="row mt"><button class="btn btn--white" data-min="10">${icon("play")}Start</button><button class="btn btn--small" style="background:none;color:#fff;box-shadow:inset 0 0 0 2px rgb(255 255 255 / .6)" data-min="5">Hard mode, 5 min</button></div></div>
      ${r.length ? `<div class="card mt"><h3>Last scores</h3><div class="row mt">${r.map(x => `<span class="pill${x.score >= 8 ? " pill--good" : ""}">${x.score} of 9 <span style="font-weight:400">${esc(x.date.slice(8) + "/" + x.date.slice(5, 7))}</span></span>`).join("")}</div></div>` : ""}
      <div class="card mt"><h3>Your answers</h3><p class="small" style="margin:4px 0 16px">People are nearly always asked for one course and its lecturer. Pick a real one from your transcript and use it every time.</p>${field("course", "Your course and lecturer", 3, "For example: Microeconomics (ECO201), taught by Dr. Bello")}</div>
      <details class="fold" style="margin-top:12px"><summary><span>Your other answers</span></summary><div class="in">${field("backup", "A second course, just in case")}${field("project", "Final-year project and supervisor", 4)}${field("why", "Why this course, and why Germany?", 6, "Use your own reason. Officers notice copied answers.")}<p class="small">These save on this phone only.</p></div></details>`;
    box.querySelectorAll("[data-min]").forEach(b => b.onclick = () => run(+b.dataset.min));
    box.querySelectorAll("textarea.field").forEach(t => t.onchange = () => { mine()[t.id] = t.value.trim(); store("mock-v1", M); });
  }
  function run(min) {
    const qs = questions(), end = Date.now() + min * 60000;
    box.innerHTML = `<h2>Mock test</h2><p class="mclock"><b id="mt" role="timer" style="font-size:1.375rem">${clock(min * 60)}</b> left</p>${qs.map((q, i) => `<div class="mq"><p><b>${i + 1}. ${esc(q.q)}</b></p><textarea rows="2" aria-label="Answer ${i + 1}" data-i="${i}" autocomplete="off"></textarea></div>`).join("")}<div class="row mt"><button class="btn btn--main wide" id="mend">Finish and check</button></div>`;
    const finish = () => { clearInterval(tick); mark(qs, qs.map((_, i) => box.querySelector(`[data-i="${i}"]`).value.trim())); };
    $("mend").onclick = finish;
    tick = setInterval(() => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); $("mt").textContent = clock(s); if (!s) finish(); }, 500);
    box.scrollIntoView({ block: "start" });
  }
  function mark(qs, ans) {
    const ok = ans.map(() => null);
    box.innerHTML = `<h2>Check your answers</h2><p>Mark each one honestly. Would the officer accept it?</p>${qs.map((q, i) => `<div class="mq"><p><b>${i + 1}. ${esc(q.q)}</b></p><p class="small">You wrote: ${ans[i] ? esc(ans[i]) : "nothing"}</p><div class="exbox" style="background:var(--soft)"><p>${esc(q.a)}</p></div><div class="row"><button class="btn" data-m="${i}" data-v="1">Right</button><button class="btn" data-m="${i}" data-v="0">Not yet</button></div></div>`).join("")}<p id="mres" class="mt" aria-live="polite"></p><div class="row mt"><button class="btn btn--main wide" id="msave" disabled>Save my score</button></div>`;
    box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      ok[+b.dataset.m] = b.dataset.v === "1"; box.querySelectorAll(`[data-m="${b.dataset.m}"]`).forEach(x => x.setAttribute("aria-pressed", x === b));
      const left = ok.filter(x => x === null).length; $("msave").disabled = left > 0; $("mres").textContent = left ? `${left} left to mark` : `${ok.filter(Boolean).length} of 9`;
    });
    $("msave").onclick = () => {
      const score = ok.filter(Boolean).length; mine().runs.push({ date: dayKey(), score, ids: qs.map(q => q.id) }); mine().runs = mine().runs.slice(-30); store("mock-v1", M);
      home(); box.insertAdjacentHTML("afterbegin", `<p class="pill pill--good" style="margin-bottom:16px">${score} of 9 saved. ${score >= 8 ? "Test ready." : "The ones you missed are in the Visa test flashcards."}</p>`); box.scrollIntoView({ block: "start" });
    };
    box.scrollIntoView({ block: "start" });
  }
  home();
  // questions people really reported for this subject, folded until tapped
  const real = CARDS.cs.filter(c => c.r && !c.me), show = real.length ? real : CARDS.cs.filter(c => !c.me).slice(0, 12);
  $("asked").innerHTML = `<h2>${real.length ? "Questions people really got" : "Questions to expect"}</h2><p class="small" style="margin:4px 0 16px">${esc(subjectName())}. ${real.length ? "Reported in the groups, sometimes by people with a related degree." : "Nobody has reported questions for this subject yet, so these are likely ones."}</p>
    <div class="card one"><p class="small" id="onen"></p><p class="oneq" id="oneq" tabindex="-1"></p><div id="onea" hidden></div><div class="acts"><button class="round" id="oneb" aria-label="Previous question">${icon("chevron-left")}</button><button class="btn btn--main" id="ones"></button><button class="round" id="onex" aria-label="Next question">${icon("chevron-right")}</button></div></div>
    <a class="btn btn--small mt" href="cards.html#asked">${icon("layers")}Practise these as flashcards</a>
    <details class="fold mt"><summary><span>See all ${show.length} in a list</span></summary><div class="in" data-one>${show.map(c => `<details class="sub"><summary><span>${esc(c.q)}</span></summary><p>${esc(c.a)}</p></details>`).join("")}</div></details>`;
  let at = 0, open = false;
  const ask = () => { const c = show[at]; $("onen").textContent = `${at + 1} of ${show.length}`; $("oneq").textContent = c.q; $("onea").hidden = !open; $("onea").innerHTML = `<p>${esc(c.a)}</p>${c.w ? `<p class="small">${esc(c.w)}</p>` : ""}`; $("ones").textContent = open ? "Next question" : "Show the answer"; };
  const go = k => { at = (at + k + show.length) % show.length; open = false; ask(); };
  $("ones").onclick = () => { if (open) go(1); else { open = true; ask(); } }; $("oneb").onclick = () => go(-1); $("onex").onclick = () => go(1); ask();
  $("deckname").textContent = `${CARDS.cs.length} cards for ${subjectName()}`;
})();
