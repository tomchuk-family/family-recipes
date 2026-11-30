(function () {
  const { cfg, loadRecipes, parseLines, esc } = window.Recipes;
  const app = document.getElementById("app");

  const DISH_ORDER = ["Appetizer", "Main", "Side", "Salad", "Bread", "Breakfast", "Dessert", "Drink", "Cocktail"];
  const PLURAL = {
    Appetizer: "Appetizers", Main: "Mains", Side: "Sides", Salad: "Salads", Bread: "Breads",
    Breakfast: "Breakfast", Dessert: "Desserts", Drink: "Drinks", Cocktail: "Cocktails",
  };
  const plural = (d) => PLURAL[d] || (d ? d + "s" : "Recipes");
  const typeKey = (d) => String(d || "").toLowerCase().replace(/[^a-z]/g, "");

  // Simple line icons, one per type, drawn white on the color gradient.
  const ICON = {
    main: '<path d="M8 3v7a3 3 0 0 0 6 0V3M11 3v18M18 3c-2 2-2 7 0 9v9"/>',
    dessert: '<path d="M3 20h18L12 6z"/><path d="M6.5 15h11"/><circle cx="12" cy="4" r="1.3"/>',
    drink: '<path d="M6 4h12l-1.5 16h-9z"/><path d="M6.5 9h11"/>',
    cocktail: '<path d="M4 4h16l-8 9z"/><path d="M12 13v7M8 20h8"/>',
    salad: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 11c0-3 2-5 4-6M14 11c0-2 1.5-4 4-5"/>',
    side: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7h8"/>',
    bread: '<path d="M4 10a4 4 0 0 1 3-6h10a4 4 0 0 1 3 6v9H4z"/>',
    breakfast: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    appetizer: '<path d="M3 17l15-9 3 9z"/><circle cx="12" cy="14" r="1"/><circle cx="16" cy="12" r="1"/>',
  };
  const icon = (d, size) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[typeKey(d)] || ICON.main}</svg>`;

  // Each recipe has its own page at r/<slug>/ (built by GitHub Pages).
  const recipeUrl = (slug) => "r/" + encodeURIComponent(slug) + "/";

  const titleParts = () => {
    const t = cfg.title || "Family Recipes";
    const m = t.match(/^(.*?)\s*Recipes$/i);
    return { big: "Recipes", small: m && m[1] ? m[1] : t };
  };
  document.title = cfg.title || "Recipes";

  let recipes = [];
  const filters = { q: "", dish: "", protein: "" };
  let wakeLock = null;

  function uniqueSorted(values, order) {
    const set = [...new Set(values.filter(Boolean))];
    return set.sort((a, b) => {
      const ia = order ? order.indexOf(a) : -1, ib = order ? order.indexOf(b) : -1;
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b);
    });
  }

  function matches(r) {
    if (filters.dish && r.dish !== filters.dish) return false;
    if (filters.protein && !r.proteins.includes(filters.protein)) return false;
    if (filters.q) {
      const hay = [r.title, r.dish, r.protein, r.from, r.intro, r.ingredients].join(" ").toLowerCase();
      return filters.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  }

  function subline(r, withDish) {
    const bits = [];
    if (withDish && r.dish) bits.push(r.dish);
    if (r.proteins.length) bits.push(withDish ? r.proteins.join(" or ").toLowerCase() : r.proteins.join(" or "));
    let s = bits.join(", ");
    if (r.from) s += (s ? ", " : "") + "from " + r.from;
    return s;
  }

  function art(r, size) {
    return r.photo
      ? `<img src="${esc(r.photo)}" alt="" loading="lazy">`
      : icon(r.dish, size);
  }

  function card(r, withDish) {
    return `<a class="card" href="${recipeUrl(r.slug)}" data-type="${typeKey(r.dish)}">
      <div class="art">${art(r, 44)}</div>
      <div class="card-text"><div class="card-title">${esc(r.title)}</div>
      <div class="card-sub">${esc(subline(r, withDish))}</div></div></a>`;
  }

  // ---------- Home ----------
  function renderHome() {
    document.title = cfg.title || "Recipes";
    const t = titleParts();
    const dishes = uniqueSorted(recipes.map((r) => r.dish), DISH_ORDER);
    const proteins = uniqueSorted(recipes.flatMap((r) => r.proteins));
    const seg = (key, all, values) =>
      [["", all], ...values.map((v) => [v, v])].map(([v, label]) =>
        `<button type="button" class="seg-btn" data-key="${key}" data-val="${esc(v)}" aria-pressed="${filters[key] === v}">${esc(label)}</button>`).join("");

    app.innerHTML = `
      <div class="wrap home">
        <header class="topbar">
          <div class="titles">
            <h1 id="pageTitle">${esc(t.big)}</h1>
            <p class="family">${esc(t.small)}</p>
          </div>
          <div class="actions">
            <label class="search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
              <input type="search" placeholder="Search" aria-label="Search recipes or ingredients" value="${esc(filters.q)}"></label>
            <button class="icon-btn" type="button" data-theme-toggle></button>
            <a class="btn-primary" href="add.html">Add Recipe</a>
          </div>
        </header>
        <div class="controls">
          <div class="segmented" role="group" aria-label="Type">${seg("dish", "All", dishes)}</div>
          ${proteins.length ? `<div class="pills" role="group" aria-label="Protein">${seg("protein", "Any protein", proteins)}</div>` : ""}
        </div>
        <div id="results"></div>
      </div>`;

    const input = app.querySelector(".search input");
    input.addEventListener("input", () => { filters.q = input.value.trim(); renderResults(); });
    app.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
      filters[b.dataset.key] = b.dataset.val;
      app.querySelectorAll(`.seg-btn[data-key="${b.dataset.key}"]`).forEach((o) =>
        o.setAttribute("aria-pressed", o === b ? "true" : "false"));
      renderResults();
    }));
    window.Recipes.theme.bind(app);
    renderResults();
  }

  function renderResults() {
    const out = document.getElementById("results");
    const title = document.getElementById("pageTitle");
    const browsing = !filters.dish && !filters.protein && !filters.q;

    if (browsing) {
      title.textContent = "Recipes";
      const groups = DISH_ORDER.concat(uniqueSorted(recipes.map((r) => r.dish)).filter((d) => !DISH_ORDER.includes(d)))
        .map((d) => [d, recipes.filter((r) => r.dish === d)])
        .filter(([, list]) => list.length);
      out.innerHTML = groups.map(([d, list]) => `
        <section class="shelf">
          <div class="shelf-head"><h2>${esc(plural(d))}</h2>
            <button type="button" class="see-all" data-dish="${esc(d)}">See All ${list.length}</button></div>
          <div class="shelf-row">${list.map((r) => card(r, false)).join("")}</div>
        </section>`).join("");
      out.querySelectorAll(".see-all").forEach((b) => b.addEventListener("click", () => {
        const seg = app.querySelector(`.seg-btn[data-key="dish"][data-val="${CSS.escape(b.dataset.dish)}"]`);
        if (seg) seg.click();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      return;
    }

    const shown = recipes.filter(matches);
    title.textContent = filters.q ? "Search" : filters.dish ? plural(filters.dish) : filters.protein || "Recipes";
    out.innerHTML = `<p class="count">${shown.length} recipe${shown.length === 1 ? "" : "s"}</p>` + (shown.length
      ? `<div class="grid">${shown.map((r) => card(r, !filters.dish)).join("")}</div>`
      : `<div class="empty"><h2>No recipes match</h2><p>Try a different word, or switch the type back to All.</p></div>`);
  }

  // ---------- Recipe ----------
  function groupsHtml(groups, renderItems) {
    return groups.map((g) => (g.heading ? `<h3>${esc(g.heading)}</h3>` : "") + renderItems(g.items)).join("");
  }
  function subPanel(sub) {
    return `<p class="sub-title">No ${esc(sub.name)}? Try:</p><ul class="sub-list">${sub.options.map((o) => `
      <li><b>${esc(o.name)}</b>${o.amount ? `<span class="sub-amount">For this recipe: about ${esc(o.amount)}</span>` : ""}
        <span class="sub-rule">${esc(o.text)}</span>${o.note ? `<span class="sub-note">${esc(o.note)}</span>` : ""}</li>`).join("")}</ul>`;
  }

  function renderRecipe(r) {
    document.title = r.title;
    window.scrollTo(0, 0);
    const ing = parseLines(r.ingredients);
    const steps = parseLines(r.steps);
    const notes = String(r.notes || "").trim().split(/\n\s*\n/).filter(Boolean);
    const kicker = [r.dish, r.proteins.join(" or ")].filter(Boolean).join(", ");
    const stats = [
      r.serves && `<div class="stat"><span>Serves</span><b>${esc(r.serves)}</b></div>`,
      r.time && `<div class="stat"><span>Time</span><b>${esc(r.time)}</b></div>`,
    ].filter(Boolean).join("");
    let n = 0, subCount = 0;

    app.innerHTML = `
      <article class="recipe" data-type="${typeKey(r.dish)}">
        <div class="hero">
          <div class="hero-bg">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : ""}</div>
          <nav class="hero-nav">
            <a class="glass" href="./">‹ Recipes</a>
            <div class="hero-actions">
              <button class="glass icon" type="button" data-theme-toggle></button>
              <a class="glass" href="add.html?edit=${encodeURIComponent(r.slug)}">Edit</a>
            </div>
          </nav>
          <div class="wrap hero-text">
            ${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ""}
            <h1>${esc(r.title)}</h1>
            ${r.from ? `<p class="from">From ${esc(r.from)}</p>` : ""}
          </div>
        </div>
        <div class="wrap recipe-body">
          <div class="stats">${stats}
            <div class="stat-actions">
              ${"wakeLock" in navigator ? `<button class="stat-btn" type="button" id="awake" aria-pressed="false">Keep Screen On</button>` : ""}
              ${steps.length ? `<button class="btn-primary start-cooking" type="button" id="startCooking">Start Cooking</button>` : ""}
            </div>
          </div>
          ${r.intro ? `<p class="intro">${esc(r.intro)}</p>` : ""}
          <div class="columns">
            <section class="panel">
              <h2>Ingredients</h2>
              ${ing.length ? groupsHtml(ing, (items) => `<ul class="ingredients">${items.map((i) => {
                const sub = window.Subs ? window.Subs.suggest(i) : null;
                const id = "sub" + (subCount++);
                return `<li><label><input type="checkbox"><span>${esc(i)}</span></label>` +
                  (sub ? `<button class="swap" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Substitutes for ${esc(sub.name)}">Swap</button>` +
                    `<div class="sub-panel" id="${id}" hidden>${subPanel(sub)}</div>` : "") + `</li>`;
              }).join("")}</ul>`) : `<p class="missing">No ingredients yet.</p>`}
            </section>
            <section class="panel">
              <h2>Directions</h2>
              ${steps.length ? groupsHtml(steps, (items) => `<ol class="steps">${items.map((s) =>
                `<li><button type="button" data-i="${n++}">${esc(s)}</button></li>`).join("")}</ol>`)
                : `<p class="missing">No directions yet. Tap Edit to add them.</p>`}
            </section>
          </div>
          ${notes.length ? `<section class="panel notes"><h2>Notes</h2>${notes.map((p) => `<p>${esc(p)}</p>`).join("")}</section>` : ""}
        </div>
      </article>`;

    window.Recipes.theme.bind(app);

    app.querySelectorAll(".swap").forEach((b) => b.addEventListener("click", () => {
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      const open = b.getAttribute("aria-expanded") === "true";
      b.setAttribute("aria-expanded", open ? "false" : "true");
      b.textContent = open ? "Swap" : "Close";
      panel.hidden = open;
    }));

    const stepBtns = [...app.querySelectorAll(".steps button")];
    stepBtns.forEach((b, i) => b.addEventListener("click", () => {
      const already = b.classList.contains("current");
      stepBtns.forEach((o, j) => {
        o.classList.toggle("current", !already && j === i);
        o.classList.toggle("done", !already && j < i);
      });
    }));

    const awake = document.getElementById("awake");
    if (awake) awake.addEventListener("click", toggleWake);
    const start = document.getElementById("startCooking");
    if (start && window.CookMode) start.addEventListener("click", () => window.CookMode.open(r));
  }

  async function toggleWake() {
    const btn = document.getElementById("awake");
    try {
      if (wakeLock) { await wakeLock.release(); wakeLock = null; }
      else {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => { wakeLock = null; syncWake(); });
      }
    } catch (e) { btn.textContent = "Screen can't stay on here"; return; }
    syncWake();
  }
  function syncWake() {
    const btn = document.getElementById("awake");
    if (!btn) return;
    btn.setAttribute("aria-pressed", wakeLock ? "true" : "false");
    btn.textContent = wakeLock ? "Screen Stays On" : "Keep Screen On";
  }
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && document.getElementById("awake")?.getAttribute("aria-pressed") === "true" && !wakeLock) {
      try { wakeLock = await navigator.wakeLock.request("screen"); } catch (e) {}
    }
  });

  function route() {
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    // On a recipe's own page, show that recipe.
    const pageSlug = app.dataset.recipe;
    if (pageSlug) {
      const r = recipes.find((x) => x.slug === pageSlug);
      if (r) renderRecipe(r);
      return;
    }
    // Old-style links (index.html#slug) jump to the recipe's own page.
    const slug = decodeURIComponent(location.hash.slice(1));
    if (slug && recipes.some((x) => x.slug === slug)) { location.replace(recipeUrl(slug)); return; }
    renderHome();
  }

  window.addEventListener("hashchange", route);
  loadRecipes()
    .then((list) => { recipes = list; route(); })
    .catch(() => {
      if (app.dataset.recipe) return; // the recipe page already shows a plain version
      app.innerHTML = `<div class="wrap"><div class="empty"><h2>Recipes didn't load</h2>
        <p>The recipe list couldn't be read. If you just set up the site, GitHub Pages may still be building it; refresh in a minute.</p></div></div>`;
    });
})();
