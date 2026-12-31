// A careful guess for one registration date: the pace of the last six months, and a slow case of one day for each day.
(() => {
  const PACE = 2.6, nice = d => d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }), box = $("reg");
  // 2.6: between 22 June and 30 December 2026 the list moved from November 2024 to 22 March 2026, 498 days in 191
  function guess() {
    const v = box.value; if (!/^20[2-9]\d-/.test(v)) return;
    const gap = Math.round((new Date(v) - new Date(QUEUE.reached)) / DAY_MS), from = new Date(QUEUE.reported + "T12:00:00"), at = k => new Date(Math.max(Date.now(), from.getTime() + k * DAY_MS));
    if (v > dayKey()) { $("guess").textContent = "That day hasn’t come yet. Use the day you joined the waiting list."; return; }
    const a = nice(at(gap / PACE)), b = nice(at(gap));
    $("guess").innerHTML = gap <= 0 ? "<b>People who registered on your day have already been called.</b> Check your email and spam folder today, then look in the portal. If there’s nothing, read the answer below." : `<b>${a === b ? `Around ${a}` : `Between ${a} and ${b}`}, going by these reports.</b> The early date is the pace of the last six months. The late one is if it slows down to one day at a time. Nobody can promise you either, so keep your papers ready.`;
  }
  box.oninput = guess; if (ME.reg) { box.value = ME.reg; guess(); }
})();
