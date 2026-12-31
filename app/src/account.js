// The optional account: a private copy of this browser's data that another phone can open. Also the online count.
// Everything works without it. When the server has no database, or the page is opened as a file, it all stays hidden.
const Account = window.Account = (() => {
  const live = /^https?:$/.test(location.protocol), id = crypto.randomUUID?.() || "";
  // what this browser last exchanged with the account: whose it is, the versions it has seen, and what still has to go up
  let st = load("sync-v1", null), google = null, me = null, timer = 0, running = null, state = "";
  const keep = () => st ? localStorage.setItem("sync-v1", JSON.stringify(st)) : localStorage.removeItem("sync-v1");
  const send = (method, path, body) => fetch("/api/" + path, { method, ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
  const beacon = body => navigator.sendBeacon?.("/api/ping", new Blob([JSON.stringify(body)], { type: "application/json" }));
  const mine = () => navigator.webdriver || load("mine-v1", false);      // the owner's own phones and laptops, and automatic tests: not visitors
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ---- joining two copies: nothing that was done on either phone gets lost ----
  const union = (a, b) => [...new Map([...a, ...b].map(x => [JSON.stringify(x), x])).values()];
  function join(a, b) {
    if (a == null) return b; if (b == null) return a;
    if (Array.isArray(a) && Array.isArray(b)) return union(a, b);
    if (typeof a === "object" && typeof b === "object") return Object.fromEntries([...new Set([...Object.keys(b), ...Object.keys(a)])].map(k => [k, join(a[k], b[k])]));
    if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
    if (typeof a === "boolean" && typeof b === "boolean") return a || b;
    return a || b;
  }
  const JOIN = {
    "me-v1": (a, b, first) => first ? { ...a, ...b } : { ...b, ...a },      // a phone that just signed in takes the account's details
    "reminders-v1": (a, b) => ({ ...b, ...a }),
    "mock-v1": (a, b) => { const x = join(a, b); if (x.me?.runs) x.me.runs = x.me.runs.sort((p, q) => p.date < q.date ? -1 : 1).slice(-30); return x; },
    "cards-v1": (a, b) => { const p = a.me || {}, q = b.me || {}, c = { ...q.c }; for (const [k, v] of Object.entries(p.c || {})) if (!c[k] || v[8] >= c[k][8]) c[k] = v; return { ...b, ...a, me: { ...q, ...p, c, d: join(p.d || {}, q.d || {}) } }; },
  };
  const joined = (k, a, b, first) => (JOIN[k] || join)(a, b, first);

  // ---- sending and fetching ----
  const busy = () => Player.on || document.body.classList.contains("busy") || !!$("mend") || /TEXTAREA|INPUT/.test(document.activeElement?.tagName);
  async function push(k) {
    for (let n = 0; n < 4; n++) {
      const raw = localStorage.getItem(k); if (raw == null) { delete st.dirty[k]; return keep(); }
      const r = await send("PUT", "saves", { key: k, value: JSON.parse(raw), rev: st.rev[k] || 0 });
      if (r.status === 200) { st.rev[k] = r.rev; if (localStorage.getItem(k) === raw) delete st.dirty[k]; return keep(); }
      if (r.status !== 409) throw Error("not saved " + r.status);
      if (r.value) localStorage.setItem(k, JSON.stringify(joined(k, load(k, null), r.value, !st.rev[k])));
      st.rev[k] = r.rev; keep();
    }
  }
  async function exchange() {
    const who = st.who, seen = Object.values(st.rev), r = await send("GET", "saves?since=" + (seen.length === BACKUP_KEYS.length ? Math.min(...seen) : 0));
    if (st?.who !== who) return;                        // signed out or changed while waiting
    if (r.status === 401) { me = null; state = "out"; return paint(); }
    if (r.status !== 200 || r.person !== who) throw Error("not loaded " + r.status);
    let pulled = false;
    for (const k of BACKUP_KEYS) {
      const s = r.saves[k], mine = load(k, null), base = st.rev[k] || 0;
      if (s && s.rev > base) {
        if (busy() && mine) return;                     // never change what somebody is working on; the next round does it
        const next = mine && st.dirty[k] ? joined(k, mine, s.value, !base) : s.value;
        if (!same(next, mine)) { localStorage.setItem(k, JSON.stringify(next)); pulled = true; }
        st.rev[k] = s.rev; if (same(next, s.value)) delete st.dirty[k]; keep();
      }
      if (st.dirty[k]) await push(k);
    }
    state = "saved"; paint(); return pulled;
  }
  function sync() { if (!st || !me) return Promise.resolve(false); return running ||= exchange().then(pulled => { if (pulled) location.reload(); return true; }, () => { state = "wait"; paint(); return false; }).finally(() => { running = null; }); }
  function changed(k) { if (!st || !BACKUP_KEYS.includes(k)) return; st.dirty[k] = true; keep(); clearTimeout(timer); timer = setTimeout(sync, 4000); }
  const forget = () => { BACKUP_KEYS.forEach(k => localStorage.removeItem(k)); st = null; keep(); };

  // ---- signing in with Google ----
  let asked = null;
  const script = () => asked ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = ok; s.onerror = () => { asked = null; no(); }; document.head.append(s); });
  async function button(el, say, act) {
    try {
      const [{ nonce }] = await Promise.all([send("POST", "nonce", {}), script()]);
      window.google.accounts.id.initialize({ client_id: google, nonce, callback: c => act(c.credential) });
      el.innerHTML = ""; window.google.accounts.id.renderButton(el, { theme: "outline", size: "large", text: "continue_with", shape: "pill", width: Math.min(320, el.clientWidth || 300) });
    } catch { say("Google didn’t load. Check your connection and try again."); }
  }
  const FAILED = { 409: "That’s another Google account. Choose the one you signed in with.", 429: "Too many tries from this network today. Try again tomorrow." }, failed = r => FAILED[r.status] || "That didn’t work. Load the page again and try once more.";
  async function signIn(credential, say, updates) {
    document.activeElement?.blur(); say("Signing you in…"); const r = await send("POST", "login", { credential, updates });
    if (r.status !== 200) return say(failed(r));
    if (st && st.who !== r.me.id) forget();             // what is left of somebody else's account never mixes with this one
    me = r.me; st ||= { who: me.id, rev: {}, dirty: Object.fromEntries(BACKUP_KEYS.filter(k => localStorage.getItem(k) != null && (k !== "me-v1" || ME.done)).map(k => [k, true])) };
    if (!ME.done && !st.rev["me-v1"]) localStorage.removeItem("me-v1");
    keep(); await exchange().catch(() => {});
    const p = load("me-v1", {}); if (!p.done || (!p.name && me.name)) { p.done ||= !!p.subject; p.name ||= me.name.slice(0, 20); store("me-v1", p); await push("me-v1").catch(() => {}); }
    location.reload();
  }

  // ---- updates by email: only for people who tick the box, and off again with the same box ----
  const news = on => `<label class="tick"><input type="checkbox" data-news${on ? " checked" : ""}><span>Email me updates about this guide and other free tools</span></label>`;
  function bindNews(box) {
    const tick = box.querySelector("[data-news]"), ask = box.querySelector("[data-ask]"), say = t => { const p = box.querySelector("[data-said]"); p.hidden = !t; p.textContent = t; };
    tick.onchange = async () => {
      ask.hidden = !tick.checked || me.updates; say("");
      if (!ask.hidden) return button(ask.querySelector(".gbtn"), say, async credential => {
        const r = await send("POST", "updates", { credential }); if (r.status !== 200) return say(failed(r));
        me.updates = tick.checked = true; ask.hidden = true; say("Done. Updates will come to your Google address.");
      });
      if (tick.checked || !me.updates) return;
      const r = await send("DELETE", "updates").catch(() => ({})); if (r.status !== 200) { tick.checked = true; return say("That didn’t work. Check your connection and try again."); }
      me.updates = false; say("Stopped. Your email address is deleted.");
    };
  }
  const LINE = { saved: "Everything is saved to your account.", wait: "Not saved yet. It will try again when you’re online.", out: "You were signed out. Sign in again to keep saving.", off: "Sign in and your progress is there on any phone or laptop.", "": "Saving…" };
  function paint() {
    document.querySelectorAll("[data-account]").forEach(box => {
      if (!google && !me) { box.hidden = true; return; }
      box.hidden = false; const mode = me ? "in" : "off"; if (box.dataset.mode === mode) { const l = box.querySelector("[data-line]"); if (l && (me || state)) l.textContent = LINE[state]; return; }
      box.dataset.mode = mode;
      if (!me) {
        box.innerHTML = `<h3>${box.dataset.account || "Save it to an account"}</h3><p class="small" data-line>${state === "out" ? LINE.out : LINE.off}</p>${"plain" in box.dataset ? "" : news(false)}<div class="gbtn"></div><p class="small"><a href="${location.pathname.includes("/questions/") ? "../" : ""}about.html#privacy">What is saved</a></p>`;
        const say = t => { box.querySelector("[data-line]").textContent = t; }, tick = box.querySelector("[data-news]");
        if (tick) tick.onchange = () => say(tick.checked ? "Now continue with Google. Updates will come to that address." : LINE.off);
        button(box.querySelector(".gbtn"), say, credential => signIn(credential, say, !!tick?.checked));
      } else {
        box.innerHTML = `<h3>Signed in${me.name ? " as " + esc(me.name) : ""}</h3><p class="small" data-line aria-live="polite">${LINE[state]}</p><div class="row"><button class="btn btn--small" data-out>${icon("log-out")}Sign out</button>${me.owner ? '<a class="btn btn--small" href="admin.html">Site numbers</a>' : ""}</div>${news(me.updates)}<div data-ask hidden><p class="small">Confirm your address with Google.</p><div class="gbtn mt"></div></div><p class="small" data-said aria-live="polite" hidden></p><details class="sub"><summary><span>Delete my account</span></summary><p class="small">This deletes your account and the copy we hold, straight away. What is on this phone stays.</p><button class="btn btn--small" data-gone>Delete my account</button></details>`;
        bindNews(box);
        box.querySelector("[data-out]").onclick = async () => {
          clearTimeout(timer); if (running) await running;
          if (Object.keys(st?.dirty || {}).length && !(await sync()) && !confirm("Your last changes aren’t saved to your account yet. Sign out and lose them?")) return;
          await send("POST", "logout", {}).catch(() => {}); forget(); location.href = "index.html";
        };
        box.querySelector("[data-gone]").onclick = async () => { if (!confirm("Delete your account and everything saved in it?")) return; const r = await send("DELETE", "account").catch(() => ({})); if (r.status !== 200) return alert("That didn’t work. Check your connection and try again."); st = null; keep(); location.reload(); };
      }
    });
  }

  // ---- how many people are here, and one count for each visit ----
  const name = location.pathname.includes("/questions") ? "questions" : location.pathname.split("/").pop().replace(".html", "") || "index";
  const badge = n => { const b = $("online"); if (!b) return; b.hidden = !(n > 1); b.innerHTML = `<i></i>${n}<span class="vh"> people online</span>`; b.title = `${n} people online now`; };
  let gone = false;
  async function ping(first) {
    const via = new URLSearchParams(location.search).get("via"), day = load("seen-v1", ""), body = { id, page: name, ...(mine() && { mine: true }) };
    if (first) {
      const outside = document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).hostname : "";
      Object.assign(body, { first: true, from: via || outside }); if (day !== dayKey()) { body.visitor = day ? "back" : "new"; localStorage.setItem("seen-v1", JSON.stringify(dayKey())); }
      if (via) { const u = new URL(location); u.searchParams.delete("via"); history.replaceState(history.state, "", u); }
    }
    try { const r = await send("POST", "ping", body); if (!r.on) return false; badge(r.online); if (first) { google = r.google; me = r.me; if (me?.owner) localStorage.setItem("mine-v1", "true"); if (st && !me) state = "out"; if (st && me && st.who !== me.id) forget(); paint(); if (me && !st) { st = { who: me.id, rev: {}, dirty: {} }; keep(); } sync(); } return true; } catch { return null; }
  }
  if (live) {
    const start = async () => { const on = await ping(true); document.body.dataset.server = on ? "on" : "off"; if (on) document.querySelectorAll(".if-on").forEach(x => { x.hidden = false; }); document.dispatchEvent(new Event("server")); if (on === false) return;
      setInterval(() => { if (document.visibilityState !== "visible") return; ping(false); if (st && Object.keys(st.dirty).length) sync(); }, 60000);
      addEventListener("pagehide", () => { gone = true; beacon({ id, bye: true }); }); addEventListener("pageshow", ev => { if (ev.persisted && gone) { gone = false; ping(false); } });
      let last = Date.now(); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - last > 60000) { last = Date.now(); ping(false); sync(); } }); };
    setTimeout(start, 0);
    if (location.hostname.endsWith("vercel.app") && !mine()) { const s = document.createElement("script"); s.defer = true; s.src = "/_vercel/insights/script.js"; document.head.append(s); }
  }
  return {
    changed, paint, sync, joined, send,
    chose: (subject, stage) => { if (live && !mine()) beacon({ subject, stage }); },
    wipe: async () => { if (me) { clearTimeout(timer); const r = await send("DELETE", "saves").catch(() => ({})); if (r.status !== 200) return false; st = { who: me.id, rev: {}, dirty: {} }; keep(); } return true; },
    get me() { return me; }, get google() { return google; },
  };
})();
