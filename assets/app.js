(function () {
  const { cfg, loadRecipes, parseLines, esc } = window.Recipes;
  const app = document.getElementById("app");
  const DISH_ORDER = ["Appetizer", "Main", "Side", "Salad", "Bread", "Breakfast", "Dessert", "Drink", "Cocktail"];

  if (cfg.title) {
    document.getElementById("siteTitle").textContent = cfg.title;
    document.title = cfg.title;
  }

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

  function chips(label, key, values) {
    const all = key === "dish" ? "All" : "Any";
    const btn = (val, text) =>
      `<button class="chip" type="button" data-key="${key}" data-val="${esc(val)}" aria-pressed="${filters[key] === val}">${esc(text)}</button>`;
    return `<div class="filter-row" role="group" aria-label="${label}"><span>${label}</span>${btn("", all)}${values.map((v) => btn(v, v)).join("")}</div>`;
  }

  function tile(r) {
    const preview = parseLines(r.ingredients).flatMap((g) => g.items).slice(0, 3);
    const tags = [r.dish, ...r.proteins].filter(Boolean);
    return `<a class="tile" href="#${esc(r.slug)}">
      ${r.photo ? `<img src="${esc(r.photo)}" alt="" loading="lazy">` : ""}
      <div class="tile-head"><h2>${esc(r.title)}</h2></div>
      ${r.photo ? "" : `<ul class="tile-lines" aria-hidden="true">${preview.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`}
      <div class="tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
    </a>`;
  }

  function renderHome() {
    document.title = cfg.title || "Family Recipes";
    const dishes = uniqueSorted(recipes.map((r) => r.dish), DISH_ORDER);
    const proteins = uniqueSorted(recipes.flatMap((r) => r.proteins));
    app.innerHTML = `
      <div class="finder">
        <input class="search" type="search" placeholder="Search recipes or ingredients" aria-label="Search recipes or ingredients" value="${esc(filters.q)}">
        ${chips("Type", "dish", dishes)}
        ${proteins.length ? chips("Protein", "protein", proteins) : ""}
      </div>
      <p class="count"></p>
      <div class="grid"></div>`;
    const search = app.querySelector(".search");
    search.addEventListener("input", () => { filters.q = search.value.trim(); renderGrid(); });
    app.querySelectorAll(".chip").forEach((b) =>
      b.addEventListener("click", () => {
        filters[b.dataset.key] = b.dataset.val;
        app.querySelectorAll(`.chip[data-key="${b.dataset.key}"]`).forEach((o) =>
          o.setAttribute("aria-pressed", o === b ? "true" : "false"));
        renderGrid();
      }));
    renderGrid();
  }

  function renderGrid() {
    const shown = recipes.filter(matches);
    app.querySelector(".count").textContent =
      `${shown.length} of ${recipes.length} recipe${recipes.length === 1 ? "" : "s"}`;
    app.querySelector(".grid").innerHTML = shown.length
      ? shown.map(tile).join("")
      : `<div class="empty"><h2>No recipes match</h2><p>Try a different word, or set Type and Protein back to All and Any.</p></div>`;
  }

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
    const meta = [
      r.dish && `<span><b>${esc(r.dish)}</b></span>`,
      r.proteins.length && `<span>${esc(r.proteins.join(" or "))}</span>`,
      r.serves && `<span>Serves <b>${esc(r.serves)}</b></span>`,
      r.time && `<span>Time <b>${esc(r.time)}</b></span>`,
      r.from && `<span>From <b>${esc(r.from)}</b></span>`,
    ].filter(Boolean).join("");

    let n = 0, subCount = 0;
    app.innerHTML = `
      <article class="recipe">
        <a class="back" href="#">All recipes</a>
        <div class="recipe-card">
          <div class="recipe-top">
            <h1>${esc(r.title)}</h1>
            <div class="meta">${meta}</div>
            ${r.intro ? `<p class="intro">${esc(r.intro)}</p>` : ""}
          </div>
          ${r.photo ? `<img class="hero-photo" src="${esc(r.photo)}" alt="${esc(r.title)}">` : ""}
        </div>
        <div class="toolbar">
          ${"wakeLock" in navigator ? `<button class="btn" type="button" id="awake" aria-pressed="false">Keep screen on</button>` : ""}
          <a class="btn" href="add.html?edit=${encodeURIComponent(r.slug)}">Edit recipe</a>
        </div>
        <div class="columns">
          <section class="panel">
            <h2>Ingredients</h2>
            ${ing.length ? groupsHtml(ing, (items) => `<ul class="ingredients">${items.map((i) => {
              const sub = window.Subs ? window.Subs.suggest(i) : null;
              const id = "sub" + (subCount++);
              return `<li><label><input type="checkbox"><span>${esc(i)}</span></label>` +
                (sub ? `<button class="swap" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Substitutes for ${esc(sub.name)}">Swap</button>` +
                  `<div class="sub-panel" id="${id}" hidden>${subPanel(sub)}</div>` : "") + `</li>`;
            }).join("")}</ul>`)
              : `<p class="missing">No ingredients yet.</p>`}
          </section>
          <section class="panel">
            <h2>Directions</h2>
            ${steps.length ? groupsHtml(steps, (items) => `<ol class="steps">${items.map((s) =>
              `<li><button type="button" data-i="${n++}">${esc(s)}</button></li>`).join("")}</ol>`)
              : `<p class="missing">No directions yet. Use Edit recipe to add them.</p>`}
            ${notes.length ? `<div class="notes"><h3>Notes</h3>${notes.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""}
          </section>
        </div>
      </article>`;

    app.querySelectorAll(".swap").forEach((b) => b.addEventListener("click", () => {
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      const open = b.getAttribute("aria-expanded") === "true";
      b.setAttribute("aria-expanded", open ? "false" : "true");
      b.textContent = open ? "Swap" : "Close";
      panel.hidden = open;
    }));

    // Tap a step to mark it as the one you're on; earlier steps fade.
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
  }

  async function toggleWake() {
    const btn = document.getElementById("awake");
    try {
      if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      } else {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => { wakeLock = null; syncWake(); });
      }
    } catch (e) {
      btn.textContent = "Screen can't stay on here";
      return;
    }
    syncWake();
  }
  function syncWake() {
    const btn = document.getElementById("awake");
    if (!btn) return;
    btn.setAttribute("aria-pressed", wakeLock ? "true" : "false");
    btn.textContent = wakeLock ? "Screen stays on" : "Keep screen on";
    btn.classList.toggle("solid", !!wakeLock);
  }
  document.addEventListener("visibilitychange", async () => {
    // The browser drops the lock when the page is hidden; take it back.
    if (document.visibilityState === "visible" && document.getElementById("awake")?.getAttribute("aria-pressed") === "true" && !wakeLock) {
      try { wakeLock = await navigator.wakeLock.request("screen"); } catch (e) {}
    }
  });

  function route() {
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    const slug = decodeURIComponent(location.hash.slice(1));
    if (!slug) return renderHome();
    const r = recipes.find((x) => x.slug === slug);
    if (r) return renderRecipe(r);
    app.innerHTML = `<div class="empty"><h2>This recipe isn't published yet</h2>
      <p>New and edited recipes show up about a minute after saving. Refresh the page in a moment.</p>
      <p><a href="#">Back to all recipes</a></p></div>`;
  }

  window.addEventListener("hashchange", route);
  loadRecipes()
    .then((list) => { recipes = list; route(); })
    .catch(() => {
      app.innerHTML = `<div class="empty"><h2>Recipes didn't load</h2>
        <p>The recipe list (recipes.json) couldn't be read. If you just set up the site, GitHub Pages may still be building it; refresh in a minute.</p></div>`;
    });
})();
