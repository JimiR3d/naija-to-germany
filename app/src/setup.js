// The short set-up on the first visit, and the "Your details" screen behind the button at the top.
(() => {
  const opts = (rows, k, val) => `<div class="opts">${rows.map(([v, t]) => `<button class="btn opt" data-${k}="${esc(v)}" aria-pressed="${String(v) === String(val)}">${esc(t)}</button>`).join("")}</div>`;
  const subjects = () => SUBJECTS.map(s => [s.id, s.id === "general" ? "Another subject" : s.label]);
  const stages = () => STAGES.map((s, i) => [i, s[0]]);
  const date = (k, label, hint = "", type = "date") => `<label class="lab">${label} <input class="field" type="${type}" data-f="${k}" value="${esc(ME[k] || "")}"></label>${hint ? `<p class="small">${hint}</p>` : ""}`;
  // the one date that matters at each stage
  const stageDate = () => ({ 2: ["reg", "When did you register on the portal?"], 3: ["mail", "When did the consulate’s email come?"], 4: ["appt", "When is your appointment?"] })[ME.stage];
  const bindFields = el => el.querySelectorAll("[data-f]").forEach(x => x.onchange = () => { ME[x.dataset.f] = x.value; saveMe(); });
  const choose = (el, k, api, then) => el.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => {
    ME[k] = k === "stage" ? +b.dataset[k] : b.dataset[k]; saveMe();
    el.querySelectorAll(`[data-${k}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); api.ready(); then && then();
  });
  const point = (ic, b, t) => `<div class="point"><span class="badge">${icon(ic)}</span><span><b>${b}</b><span class="small">${t}</span></span></div>`;

  function first() {
    const screens = [
      { part: "Welcome", next: "Let’s start", html: () => `<h2>Going from Nigeria to study in Germany?</h2><p class="say">This guide takes you through the visa, the written test and your first German. Four quick questions make it fit you.</p>
        <div class="stack">${point("list-checks", "What to do next", "Steps and papers for the stage you are at")}${point("clipboard-check", "The visa test", "Practice for your own degree")}${point("graduation-cap", "German from zero", "Twelve weeks of short lessons with sound")}</div>
        <p class="small">It’s free and you don’t need an account.</p><div class="card stack" data-account="Been here before?" hidden></div>`, bind: () => Account.paint() },
      { part: "You", wait: !ME.subject, html: () => `<h2>What did you study for your bachelor’s?</h2><p class="say">The written test at the appointment is on this subject.</p>${opts(subjects(), "subject", ME.subject)}`, bind: (el, api) => choose(el, "subject", api) },
      { part: "You", wait: ME.stage == null, html: () => `<h2>Where are you now?</h2>${opts(stages(), "stage", ME.stage)}`, bind: (el, api) => choose(el, "stage", api) },
      { part: "You", html: () => { const d = stageDate(); return `<h2>${d ? "Two dates" : "One date"}</h2><div class="card stack">${d ? date(d[0], d[1]) : ""}${date("uni", "When does your course start?", "The month is enough. Leave it empty if you don’t know yet.", "month")}</div>`; }, bind: bindFields },
      { part: "You", next: "Open my guide", html: () => `<h2>What should we call you?</h2><div class="card stack"><label class="lab">First name or nickname <input class="field" data-f="name" maxlength="20" autocomplete="given-name" value="${esc(ME.name || "")}"></label><p class="small">You can skip this. You can change every answer later with the button at the top.</p></div>`,
        bind(el) { el.querySelector("[data-f]").oninput = ev => { ME.name = ev.target.value.trim(); saveMe(); }; }, leave() { ME.done = true; ME.start = dayKey(); saveMe(); Account.chose(ME.subject, ME.stage); } },
    ];
    Player.open({ screens, area: "visa", closed: () => { if (!ME.done) { ME.done = true; saveMe(); } location.reload(); } });
  }

  function details() {
    const was = JSON.stringify(ME), sel = (k, rows, val) => `<select class="field" data-s="${k}">${rows.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(val) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    Player.open({ area: "visa", closed: () => { if (JSON.stringify(ME) !== was) location.reload(); }, screens: [{ part: "Your details", next: "Save", html: () => `<h2>Your details</h2><div class="card stack" data-account hidden></div>
      <div class="card stack"><label class="lab">Name <input class="field" data-f="name" maxlength="20" value="${esc(ME.name || "")}"></label>
        <label class="lab">Bachelor’s subject ${sel("subject", subjects(), isSubject(ME.subject) ? ME.subject : "general")}</label><label class="lab">Where you are now ${sel("stage", stages(), ME.stage ?? 0)}</label></div>
      <div class="card stack">${date("reg", "Date you registered on the portal")}${date("mail", "Date the consulate’s email came")}${date("appt", "Appointment date")}${date("uni", "Month your course starts", "", "month")}</div>
      <div class="card stack">${date("start", "Day 1 of your lessons", "Fell behind? Move this forward and the plan moves with you. What you have finished stays ticked by day number.")}
        ${SUBJECT() === "cs" ? "" : `<label class="tick"><input type="checkbox" id="xcs"${ME.cs ? " checked" : ""}><span>Give me the computer science lessons too</span></label><p class="small">Useful if your master’s is in tech, business or data.</p>`}</div>
      <details class="fold"><summary><span>Start again from nothing</span></summary><div class="in"><p>This deletes your details, ticks and progress. If you’re signed in, the copy in your account goes too. Save a backup first if you might want them.</p><div class="row"><button class="btn btn--small" id="dsave">Save a backup</button><button class="btn btn--small" id="dwipe">Delete everything</button></div></div></details>`,
      bind(el) {
        bindFields(el); Account.paint(); el.querySelector('[data-f="name"]').oninput = ev => { ME.name = ev.target.value.trim(); saveMe(); };
        el.querySelector('[data-f="start"]').onchange = ev => { if (ev.target.value) { ME.start = ev.target.value; saveMe(); } };
        el.querySelectorAll("[data-s]").forEach(x => x.onchange = () => { ME[x.dataset.s] = x.dataset.s === "stage" ? +x.value : x.value; saveMe(); });
        if ($("xcs")) $("xcs").onchange = ev => { ME.cs = ev.target.checked; saveMe(); };
        $("dsave").onclick = backupDownload;
        $("dwipe").onclick = async () => { if (confirm("Delete all your details and progress?")) { if (!(await Account.wipe())) return alert("Your account couldn’t be reached, so nothing was deleted. Try again when you’re online."); BACKUP_KEYS.forEach(k => localStorage.removeItem(k)); location.href = "index.html"; } };
      } }] });
  }
  $("mebtn").hidden = false; $("mebtn").innerHTML = `${icon("user")}<span>${esc(ME.name || "Your details")}</span>`;
  $("mebtn").onclick = () => ME.done ? details() : first();
  window.openDetails = details;
  if (!ME.done && "welcome" in document.body.dataset && !isSubject(PICKED)) first();
})();
