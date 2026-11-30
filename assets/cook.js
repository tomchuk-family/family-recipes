// Cook Mode: one step at a time in big type, with tap-to-start timers
// for any time mentioned in a step ("bake 25–30 minutes").
(function () {
  const { parseLines, esc } = window.Recipes;

  // ---------- Finding times in step text ----------
  const FR = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
  const NUM = "\\d+(?:\\.\\d+)?\\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔]";
  const DUR = new RegExp("(" + NUM + ")(?:\\s*(?:-|–|to)\\s*(" + NUM + "))?\\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\\b", "gi");
  const toNum = (t) => {
    const m = String(t).trim().match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔])?$/);
    return m ? (m[1] ? parseFloat(m[1]) : 0) + (m[2] ? FR[m[2]] : 0) : 0;
  };
  const unitSec = (u) => (/^h/i.test(u) ? 3600 : /^m/i.test(u) ? 60 : 1);

  function linkTimes(text, stepLabel) {
    // Wrap each time in a button that starts a timer for the low end of the range.
    return esc(text).replace(DUR, (all, a, b, u) => {
      const sec = Math.round(toNum(a) * unitSec(u));
      if (!sec) return all;
      return `<button type="button" class="time-link" data-sec="${sec}" data-label="${esc(stepLabel)}">${all}</button>`;
    });
  }

  // ---------- Timers ----------
  const timers = [];
  let tray, tick, audio, nextId = 1;

  function fmt(s) {
    s = Math.max(0, Math.ceil(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
  }
  function ensureTray() {
    if (tray) return;
    tray = document.createElement("div");
    tray.className = "timer-tray";
    tray.setAttribute("aria-live", "polite");
    document.body.appendChild(tray);
  }
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime;
      [0, 0.25, 0.5].forEach((d) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.type = "sine";
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);
        o.connect(g).connect(audio.destination);
        o.start(t0 + d); o.stop(t0 + d + 0.2);
      });
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function startTimer(sec, label) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
    ensureTray();
    timers.push({ id: nextId++, label, total: sec, end: Date.now() + sec * 1000, paused: null, done: false, lastBeep: 0 });
    if (!tick) tick = setInterval(render, 250);
    render();
  }
  function render() {
    const now = Date.now();
    timers.forEach((t) => {
      const left = t.paused != null ? t.paused : (t.end - now) / 1000;
      if (!t.done && t.paused == null && left <= 0) { t.done = true; }
      if (t.done && now - t.lastBeep > 1500) { t.lastBeep = now; beep(); }
    });
    tray.innerHTML = timers.map((t) => {
      const left = t.paused != null ? t.paused : (t.end - now) / 1000;
      return `<div class="timer-chip${t.done ? " done" : ""}${t.paused != null ? " paused" : ""}">
        <button type="button" class="tc-main" data-id="${t.id}" aria-label="${t.done ? "Dismiss" : t.paused != null ? "Resume" : "Pause"} timer for ${esc(t.label)}">
          <span class="tc-label">${esc(t.label)}</span><span class="tc-time">${t.done ? "Done" : fmt(left)}</span></button>
        <button type="button" class="tc-x" data-id="${t.id}" aria-label="Cancel timer for ${esc(t.label)}">×</button></div>`;
    }).join("");
    if (!timers.length) { clearInterval(tick); tick = null; }
  }
  document.addEventListener("click", (e) => {
    const main = e.target.closest(".tc-main"), x = e.target.closest(".tc-x");
    const id = Number((main || x)?.dataset.id);
    if (!id) return;
    const i = timers.findIndex((t) => t.id === id);
    if (i < 0) return;
    const t = timers[i];
    if (x || t.done) timers.splice(i, 1);
    else if (t.paused != null) { t.end = Date.now() + t.paused * 1000; t.paused = null; }
    else t.paused = (t.end - Date.now()) / 1000;
    render();
  });

  // ---------- Cook Mode screen ----------
  let el, idx = 0, screens = [], recipe = null, lock = null, pageBoxes = [];

  function buildScreens(r) {
    const steps = [];
    parseLines(r.steps).forEach((g) => g.items.forEach((text) => steps.push({ heading: g.heading, text })));
    return [{ kind: "ingredients" }, ...steps.map((s, i) => ({ kind: "step", n: i + 1, of: steps.length, ...s })), { kind: "done" }];
  }

  function ingredientList() {
    let i = 0;
    return parseLines(recipe.ingredients).map((g) =>
      (g.heading ? `<h3>${esc(g.heading)}</h3>` : "") + `<ul class="cook-ing-list">${g.items.map((item) => {
        const k = i++;
        const checked = pageBoxes[k] && pageBoxes[k].checked ? "checked" : "";
        return `<li><label><input type="checkbox" data-k="${k}" ${checked}><span>${esc(item)}</span></label></li>`;
      }).join("")}</ul>`).join("");
  }

  function show(i) {
    idx = Math.max(0, Math.min(screens.length - 1, i));
    const s = screens[idx];
    const stage = el.querySelector(".cook-stage");
    const total = screens.length - 2;
    el.querySelector(".cook-progress").textContent =
      s.kind === "ingredients" ? "Get ready" : s.kind === "done" ? "Finished" : `Step ${s.n} of ${total}`;
    el.querySelector(".cook-bar span").style.width = (s.kind === "ingredients" ? 0 : s.kind === "done" ? 100 : (s.n / total) * 100) + "%";

    if (s.kind === "ingredients") {
      stage.innerHTML = `<div class="cook-screen"><p class="cook-kicker">Gather your ingredients</p>
        <div class="cook-ing-grid">${ingredientList()}</div></div>`;
    } else if (s.kind === "done") {
      stage.innerHTML = `<div class="cook-screen cook-done"><p class="cook-kicker">All done</p><h2>Enjoy your ${esc(recipe.title)}.</h2>
        <button type="button" class="btn-primary" data-close>Back to Recipe</button></div>`;
    } else {
      stage.innerHTML = `<div class="cook-screen">
        <p class="cook-kicker">${s.heading ? esc(s.heading) + ", " : ""}Step ${s.n}</p>
        <p class="cook-step">${linkTimes(s.text, `Step ${s.n}`)}</p>
        ${DUR.test(s.text) ? `<p class="cook-hint">Tap a time to start a timer.</p>` : ""}</div>`;
      DUR.lastIndex = 0;
    }
    el.querySelector("[data-prev]").disabled = idx === 0;
    const next = el.querySelector("[data-next]");
    next.textContent = idx === 0 ? "Start" : idx >= screens.length - 2 ? "Finish" : "Next";
    next.hidden = idx === screens.length - 1;
  }

  async function open(r) {
    recipe = r;
    screens = buildScreens(r);
    pageBoxes = [...document.querySelectorAll(".ingredients input[type=checkbox]")];
    el = document.createElement("div");
    el.className = "cook";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Cooking " + r.title);
    el.dataset.type = String(r.dish || "").toLowerCase().replace(/[^a-z]/g, "");
    el.innerHTML = `
      <header class="cook-head">
        <div class="cook-titles"><p class="cook-recipe">${esc(r.title)}</p><p class="cook-progress"></p></div>
        <div class="cook-actions">
          <button type="button" class="btn-plain" data-ing>Ingredients</button>
          <button type="button" class="btn-plain" data-close>Close</button>
        </div>
      </header>
      <div class="cook-bar"><span></span></div>
      <div class="cook-stage"></div>
      <footer class="cook-foot">
        <button type="button" class="cook-nav" data-prev>Back</button>
        <button type="button" class="cook-nav primary" data-next>Next</button>
      </footer>
      <aside class="cook-sheet" hidden><div class="cook-sheet-head"><h2>Ingredients</h2>
        <button type="button" class="btn-plain" data-sheet-close>Done</button></div><div class="cook-sheet-body"></div></aside>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("cooking");
    show(0);

    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return close();
      if (e.target.closest("[data-prev]")) return show(idx - 1);
      if (e.target.closest("[data-next]")) return show(idx + 1);
      if (e.target.closest("[data-ing]")) {
        const sheet = el.querySelector(".cook-sheet");
        sheet.querySelector(".cook-sheet-body").innerHTML = ingredientList();
        sheet.hidden = false;
        return;
      }
      if (e.target.closest("[data-sheet-close]")) { el.querySelector(".cook-sheet").hidden = true; return; }
      const tl = e.target.closest(".time-link");
      if (tl) { startTimer(Number(tl.dataset.sec), tl.dataset.label); tl.classList.add("started"); }
    });
    el.addEventListener("change", (e) => {
      const k = e.target.dataset.k;
      if (k != null && pageBoxes[k]) pageBoxes[k].checked = e.target.checked;
    });
    // Swipe between steps
    let x0 = null;
    el.querySelector(".cook-stage").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    el.querySelector(".cook-stage").addEventListener("touchend", (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) show(idx + (dx < 0 ? 1 : -1));
    });
    document.addEventListener("keydown", onKey);
    try { if ("wakeLock" in navigator) lock = await navigator.wakeLock.request("screen"); } catch (e) {}
    el.querySelector("[data-next]").focus();
  }
  function onKey(e) {
    if (!el) return;
    if (e.key === "ArrowRight") show(idx + 1);
    else if (e.key === "ArrowLeft") show(idx - 1);
    else if (e.key === "Escape") close();
  }
  function close() {
    if (!el) return;
    el.remove(); el = null;
    document.documentElement.classList.remove("cooking");
    document.removeEventListener("keydown", onKey);
    if (lock) { lock.release().catch(() => {}); lock = null; }
  }
  document.addEventListener("visibilitychange", async () => {
    if (el && document.visibilityState === "visible" && !lock && "wakeLock" in navigator) {
      try { lock = await navigator.wakeLock.request("screen"); } catch (e) {}
    }
  });

  window.CookMode = { open, startTimer, _linkTimes: linkTimes };
})();
