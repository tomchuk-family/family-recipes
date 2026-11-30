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

// ---------- Light / dark toggle ----------
// The page follows the device setting until someone taps the toggle; then
// their choice is remembered in this browser.
(function () {
  const root = document.documentElement;
  const KEY = "recipeSiteTheme";
  const prefersDark = () => window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  const current = () => root.dataset.theme || (prefersDark() ? "dark" : "light");
  const MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>';

  function paint() {
    const dark = current() === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      b.innerHTML = dark ? SUN : MOON;
      b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      b.title = b.getAttribute("aria-label");
    });
  }
  function bind(scope) {
    (scope || document).querySelectorAll("[data-theme-toggle]:not([data-bound])").forEach((b) => {
      b.dataset.bound = "1";
      b.addEventListener("click", () => {
        const next = current() === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try { localStorage.setItem(KEY, next); } catch (e) {}
        paint();
      });
    });
    paint();
  }
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", paint);
  window.Recipes.theme = { bind };
  document.addEventListener("DOMContentLoaded", () => bind());
})();
