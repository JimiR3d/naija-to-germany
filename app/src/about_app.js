// The message form. It replaces the GitHub link when the server can take messages.
document.addEventListener("server", () => {
  if (document.body.dataset.server !== "on") return;
  const box = $("tellbox"), kinds = [["question", "Questions I got at the test"], ["news", "Something new or changed"], ["mistake", "A mistake on the site"], ["other", "Something else"]];
  box.innerHTML = `<label class="lab">What is it about? <select class="field" id="mkind">${kinds.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>
    <label class="lab" id="msubl">What did you study? <select class="field" id="msub">${SUBJECTS.map(s => `<option value="${s.id}"${s.id === SUBJECT() ? " selected" : ""}>${esc(s.id === "general" ? "Another subject" : s.label)}</option>`).join("")}</select></label>
    <label class="lab">Your message <textarea class="field" id="mbody" rows="5" maxlength="2000"></textarea></label>
    <p class="small">It’s anonymous, so nobody can write back. Please leave out names, passport numbers and phone numbers.</p>
    <button class="btn btn--main" id="msend">${icon("send")}Send</button><p id="msay" aria-live="polite" class="small" hidden></p>`;
  $("mkind").onchange = () => { $("msubl").hidden = $("mkind").value !== "question"; };
  $("msend").onclick = async () => {
    const say = t => { $("msay").hidden = false; $("msay").textContent = t; }, body = $("mbody").value.trim();
    if (body.length < 3) return say("Write a few words first.");
    $("msend").disabled = true; const kind = $("mkind").value, r = await Account.send("POST", "message", { kind, subject: kind === "question" ? $("msub").value : "", body }).catch(() => ({}));
    if (r.status === 200) box.innerHTML = `<div class="point"><span class="badge">${icon("check")}</span><span><b>Thank you. It arrived.</b><span class="small">Every message is read before anything goes on the site.</span></span></div>`;
    else { $("msend").disabled = false; say(r.status === 429 ? "That’s a lot of messages from this network today. Try again tomorrow." : "It didn’t send. Check your connection and try again."); }
  };
});
