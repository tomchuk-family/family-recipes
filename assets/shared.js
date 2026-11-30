// Helpers used by both the recipe pages and the add/edit page.
(function () {
  const cfg = window.RECIPE_SITE || {};

  // Work out the GitHub account and repo from the Pages address
  // (username.github.io/repo/), unless config.js sets them.
  function repoInfo() {
    let owner = cfg.owner, repo = cfg.repo;
    const host = location.hostname;
    if ((!owner || !repo) && host.endsWith(".github.io")) {
      const user = host.replace(".github.io", "");
      const first = location.pathname.split("/").filter(Boolean)[0];
      owner = owner || user;
      repo = repo || (first && !first.includes(".") ? first : host);
    }
    return { owner, repo, branch: cfg.branch || "main" };
  }

  async function loadRecipes() {
    const res = await fetch("recipes.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("recipes.json returned " + res.status);
    const list = await res.json();
    return list
      .map((r) => ({
        ...r,
        title: r.title || r.slug,
        dish: (r.dish || "").trim(),
        proteins: splitList(r.protein),
      }))
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  function splitList(v) {
    return String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  }

  // Turn a block of lines into groups. A line starting with # starts a new
  // heading; every other non-blank line is an item.
  function parseLines(text) {
    const groups = [];
    let current = { heading: "", items: [] };
    String(text || "").split(/\r?\n/).forEach((raw) => {
      const line = raw.trim();
      if (!line) return;
      if (line.startsWith("#")) {
        if (current.heading || current.items.length) groups.push(current);
        current = { heading: line.replace(/^#+\s*/, ""), items: [] };
      } else {
        current.items.push(line);
      }
    });
    if (current.heading || current.items.length) groups.push(current);
    return groups;
  }

  // Strip bullets and step numbers people paste in from Word docs.
  function cleanLines(text, isSteps) {
    return String(text || "")
      .replace(/\t/g, " ")
      .split(/\r?\n/)
      .map((l) => {
        let s = l.trim();
        if (s.startsWith("#")) return s;
        s = s.replace(/^[-•*▪◦·]\s+/, "");
        if (isSteps) s = s.replace(/^(step\s*)?\d+\s*[.):]\s*/i, "");
        return s;
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function slugify(s) {
    return String(s)
      .toLowerCase()
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[’']/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "recipe";
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  window.Recipes = { cfg, repoInfo, loadRecipes, splitList, parseLines, cleanLines, slugify, esc };
})();
