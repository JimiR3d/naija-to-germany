// My visa: the next thing for this person's stage, their steps, papers and reminders.
(() => {
  const stage = ME.stage ?? 0, done = new Set(load("steps-v1", [])), R = load("reminders-v1", {}), DS = load("docs-v1", { have: {}, print: {} }), openDocs = new Set();
  const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;

  function hero() {
    const q = D.queue, H = {
      0: ["You’re here", "Get your admission", "You need an admission letter before you can join the consulate’s waiting list."],
      1: ["You’re here", "Join the waiting list", "The day you register is your place in the queue, so do it soon."],
      2: ["The queue has reached", niceDate(q.reached), `That’s the registration date a member reported on ${niceDate(q.reported)}. ${!ME.reg ? "Add your own date to compare." : ME.reg <= q.reached ? `You registered on ${niceDate(ME.reg)}, so your email may already be there. Check your inbox and spam today.` : `You registered on ${niceDate(ME.reg)}, ${n(Math.round((new Date(ME.reg) - new Date(q.reached)) / DAY_MS), "day", "days")} later.`}`],
      3: ME.mail ? [`Email came ${niceDate(ME.mail)}`, 30 - -daysTo(ME.mail) > 0 ? `About ${n(30 + daysTo(ME.mail), "day", "days")} left` : "Check the portal today", "This counts 30 days from the email, which is what members usually report. The date in your portal is the one that counts."] : ["You’re here", "Edit and submit", "Members usually report about 30 days. Look up your real deadline in the portal today."],
      4: ME.appt && daysTo(ME.appt) >= 0 ? [`Appointment on ${niceDate(ME.appt)}`, daysTo(ME.appt) === 0 ? "It’s today" : n(daysTo(ME.appt), "day to go", "days to go"), daysTo(ME.appt) < 8 ? "Print everything, put the originals in order and sleep early." : "Get the papers ready and practise a few test questions every day."] : ["You’re here", "Get ready for the day", "Papers in order, originals with you, and the written test practised."],
      5: ["You have your visa", "Plan the move", ME.uni ? `Your course starts in ${new Date(ME.uni + "-01T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" })}. Find a place where you can register.` : "Find a place to stay where you can register your address."],
    }[stage];
    $("hero").innerHTML = `<p class="small">${H[0]}</p><strong class="big" style="margin:6px 0 12px">${H[1]}</strong><p>${H[2]}</p><button class="btn btn--small mt" id="move" style="background:none;color:#fff;box-shadow:inset 0 0 0 2px rgb(255 255 255 / .6)">${stage === 2 && !ME.reg ? "Add my date" : "Update my details"}</button>${stage === 2 || stage === 1 ? ` <a class="btn btn--small mt" style="background:none;color:#fff;box-shadow:inset 0 0 0 2px rgb(255 255 255 / .6)" href="timeline.html">See the timeline</a>` : ""}`;
    $("move").onclick = () => openDetails();
  }

  function today() {
    const day = courseDay(), s = (load("study-v1", {}).me || {})[day] || {}, p = load("cards-v1", {}).me || {}, end = new Date().setHours(24, 0, 0, 0);
    const wait = d => Object.entries(p.c || {}).filter(([id, a]) => (id[0] === "d") === (d === "de") && a[0] < end).length, t = p.d?.[dayKey()] || { de: 0, cs: 0 }, lim = p.limit || { de: 10, cs: 10 };
    const cards = d => { const x = wait(d), nw = Math.max(0, lim[d] - t[d]); return [x ? `${x} to review` : "", nw ? `${nw} new` : ""].filter(Boolean).join(", ") || "done for today"; };
    const L = day >= 1 && day <= 84 && day % 7 ? (window.LESSONS?.german[Math.ceil(day / 7)] || [])[(day - 1) % 7] : null, tips = (window.LESSONS?.reminders || []).filter(x => x.kind === "daily").map(x => x.text);
    const go = (href, area, ic, title, text) => `<a class="go" href="${href}" data-area="${area}"><span class="badge">${icon(ic)}</span><span><b>${title}</b><span class="small">${text}</span></span>${icon("chevron-right")}</a>`;
    $("todaybox").innerHTML = `<h2>Today</h2><p class="small" style="margin:4px 0 16px">${esc(tips.length ? tips[((day % tips.length) + tips.length) % tips.length] : "A little every day gets you there.")}</p><div class="stack">
      ${go("study.html", "learn", "graduation-cap", day > 84 ? "Lessons" : day % 7 ? `German, day ${Math.max(1, day)}` : "A light day", L ? esc(shortTitle(L.title)) : "Phrases and flashcards only")}
      ${go("cards.html", "cards", "layers", "German flashcards", cards("de"))}
      ${go("cards.html#visa", "test", "clipboard-check", "Visa test cards", `${esc(subjectName())}: ${cards("cs")}`)}</div>`;
  }

  function steps() {
    const all = D.steps[stage].items, k = all.filter(i => done.has(i.k)).length;
    $("pb").style.transform = `scaleX(${k / all.length})`; $("pc").textContent = `${k} of ${all.length} done`;
    $("steps").innerHTML = D.steps.map((p, ix) => {
      const d = p.items.filter(i => done.has(i.k)).length, ready = d === p.items.length || ix < stage;
      const item = i => { const ok = done.has(i.k); return `<label class="task${ok ? " ok" : ""}"><input type="checkbox" data-k="${i.k}"${ok ? " checked" : ""}><b>${esc(i.step)}</b>${ok ? "" : `<span class="small">${esc(i.how)}</span>`}</label>`; };
      return `<details class="fold" style="background:none;box-shadow:none" data-ph="${ix}"${ix === openPhase ? " open" : ""}><summary class="card" style="border-radius:var(--r-md);padding:14px 18px"><span>${esc(p.phase)}<br><span class="small" style="font-weight:400">${ix === stage ? "You’re here" : esc(p.when)}</span></span><span class="pill${ready ? " pill--good" : ""}">${ix < stage && d < p.items.length ? "Earlier" : `${d}/${p.items.length}`}</span></summary>
        <div class="in" style="padding:14px 0 8px"><div class="tasks">${p.items.filter(i => !done.has(i.k)).map(item).join("")}${p.items.filter(i => done.has(i.k)).map(item).join("")}</div>${ix === stage && d === p.items.length && ix < D.steps.length - 1 ? `<button class="btn btn--main wide mt" id="onward">All done. Go to “${esc(D.steps[ix + 1].phase)}”</button>` : ""}</div></details>`;
    }).join("");
    $("steps").querySelectorAll("[data-ph]").forEach(x => x.ontoggle = () => { if (x.open) openPhase = +x.dataset.ph; else if (openPhase === +x.dataset.ph) openPhase = -1; });
    if ($("onward")) $("onward").onclick = () => { ME.stage = stage + 1; saveMe(); scrollTo(0, 0); location.reload(); };
  }
  let openPhase = stage;

  function papers() {
    const need = D.docs.filter(d => d.g === "need"), have = D.docs.filter(d => DS.have[d.id]);
    $("counts").innerHTML = [[need.filter(d => DS.have[d.id]).length + "/" + need.length, "main papers"], [have.length + "/" + D.docs.length, "all papers"], [have.filter(d => DS.print[d.id]).length, "printed"]].map(([v, l]) => `<div><strong>${v}</strong><span>${l}</span></div>`).join("");
    $("docs").innerHTML = D.groups.map(g => `<div class="mt2"><h3>${esc(g.t)}</h3><p class="small" style="margin:4px 0 12px">${esc(g.h)}</p><div class="tasks">${D.docs.filter(d => d.g === g.g).map(d => { const h = !!DS.have[d.id];
      return `<div class="dcard"><h4>${esc(d.name)}${d.num ? `<span class="pill pill--grey">No. ${d.num}</span>` : ""}</h4><div class="ticks"><label class="tick"><input type="checkbox" data-have="${d.id}"${h ? " checked" : ""}><span>Have it</span></label><label class="tick"><input type="checkbox" data-print="${d.id}"${DS.print[d.id] && h ? " checked" : ""}${h ? "" : " disabled"}><span>Printed</span></label></div>
        <details${openDocs.has(d.id) ? " open" : ""} data-doc="${d.id}"><summary>What to know</summary><p class="small">${esc(d.note)}</p></details></div>`; }).join("")}</div></div>`).join("");
    $("docs").querySelectorAll("[data-doc]").forEach(x => x.ontoggle = () => x.open ? openDocs.add(x.dataset.doc) : openDocs.delete(x.dataset.doc));
  }

  // ---- reminders, as calendar entries ----
  const at = (d, t) => `${d.replace(/-/g, "")}T${t.replace(":", "")}00`, plus = (d, k) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + k); return dayKey(x); };
  function list() {
    const t0 = dayKey(), daily = R.time || "19:00", until = plus(t0, 365).replace(/-/g, ""), every = `RRULE:FREQ=DAILY;UNTIL=${until}T220000Z`, out = [{ t: "Study: today’s lesson and flashcards", d: t0, h: daily, r: every, w: `Every day at ${daily}` }];
    if (stage < 5) out.push({ t: "Check email and spam for the consulate", d: t0, h: "09:00", r: every, w: "Every day at 09:00" });
    if (stage === 1 || stage === 2) out.push({ t: "Log in to the consular portal", d: plus(t0, 7), h: "10:00", r: `RRULE:FREQ=WEEKLY;UNTIL=${until}T220000Z`, w: "Once a week at 10:00" });
    if (ME.mail) for (const [k, t] of [[1, "Consulate form: look up the real deadline and start"], [10, "Consulate form: are all new documents uploaded?"], [20, "Consulate form: submit this week"]]) out.push({ t, d: plus(ME.mail, k), h: "09:00" });
    if (ME.appt) for (const [k, t] of [[-7, "Appointment in a week: certificates, prints, photo, envelope"], [-3, "Appointment in 3 days: mock test and check every original"], [-1, "Appointment tomorrow: pack everything, sleep early"]]) out.push({ t, d: plus(ME.appt, k), h: "09:00" });
    return out.filter(x => x.r || x.d >= t0);
  }
  const gcal = x => "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: x.t, dates: `${at(x.d, x.h)}/${at(x.d, x.h.slice(0, 3) + String(Math.min(59, +x.h.slice(3) + 15)).padStart(2, "0"))}`, ctz: "Africa/Lagos", ...(x.r ? { recur: x.r } : {}) });
  function ics() {
    const e = s => s.replace(/([,;\\])/g, "\\$1"), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//naija germany guide//EN", "CALSCALE:GREGORIAN", ...list().flatMap(x => ["BEGIN:VEVENT", `UID:${x.t.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${x.d}@naija-germany-guide`, `DTSTAMP:${stamp}`, `DTSTART:${at(x.d, x.h)}`, "DURATION:PT15M", `SUMMARY:${e(x.t)}`, ...(x.r ? [x.r] : []), "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${e(x.t)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n");
  }
  function reminders() {
    const nice = d => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    $("rembox").innerHTML = `<h2>Reminders on your phone</h2><p class="small" style="margin:4px 0 16px">Add these to your calendar once and your phone will alert you.</p>
      <div class="card stack"><label class="lab">Study time <input class="field" type="time" id="rtime" value="${R.time || "19:00"}"></label><button class="btn btn--main" id="rics">Get all reminders</button><p class="small">On an iPhone, open the file and add everything. On Android, tap each one below and press Save. Dates for the consulate’s email and your appointment come from Your details.</p></div>
      <div class="stack mt" style="gap:12px">${list().map(x => `<a class="go" href="${esc(gcal(x))}" target="_blank" rel="noopener"><span><b>${esc(x.t)}</b><span class="small">${x.w || `${nice(x.d)} at ${x.h}`}</span></span>${icon("calendar")}</a>`).join("")}</div>`;
    $("rtime").onchange = ev => { R.time = ev.target.value; store("reminders-v1", R); reminders(); };
    $("rics").onclick = () => saveFile("germany-reminders.ics", ics(), "text/calendar");
  }

  document.addEventListener("change", ev => {
    const d = ev.target.dataset, on = ev.target.checked;
    if (d.k) { on ? done.add(d.k) : done.delete(d.k); store("steps-v1", [...done]); steps(); }
    if (d.have) { DS.have[d.have] = on; if (!on) DS.print[d.have] = false; store("docs-v1", DS); papers(); }
    if (d.print) { DS.print[d.print] = on; store("docs-v1", DS); papers(); }
  });
  hero(); today(); steps(); papers(); reminders(); tabs(["todo", "papers", "rem", "help"]);
})();
