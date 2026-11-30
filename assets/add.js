(function () {
  const { cfg, repoInfo, loadRecipes, cleanLines, slugify, splitList, esc } = window.Recipes;
  const TOKEN_KEY = "recipeSiteToken";
  const DEFAULT_DISHES = ["Appetizer", "Main", "Side", "Salad", "Bread", "Breakfast", "Dessert", "Drink", "Cocktail"];
  const DEFAULT_PROTEINS = ["Chicken", "Beef", "Pork", "Turkey", "Fish", "Shrimp", "Eggs"];

  const $ = (id) => document.getElementById(id);
  const form = $("recipeForm");
  const status = $("status");
  const editSlug = new URLSearchParams(location.search).get("edit");
  let existing = null;      // recipe being edited
  let newPhoto = null;      // resized Blob waiting to upload

  if (cfg.title) $("siteTitle").textContent = cfg.title;

  // ---------- token ----------
  function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } }
  function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  function say(el, msg, kind) {
    el.className = "status" + (kind ? " " + kind : "");
    el.innerHTML = msg;
  }

  // ---------- GitHub API ----------
  async function gh(path, opts = {}) {
    const { owner, repo } = repoInfo();
    if (!owner || !repo) throw new Error("The site couldn't work out its GitHub repository. Fill in owner and repo in assets/config.js.");
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, {
      ...opts,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${getToken()}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (res.status === 404 && opts.allow404) return null;
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).message || ""; } catch (e) {}
      if (res.status === 401) throw new Error("GitHub didn't accept the access key. It may have expired; create a new one below.");
      if (res.status === 403 || res.status === 404) throw new Error(`GitHub refused the change (${res.status}). Check that the access key has Contents: Read and write on this repository.`);
      throw new Error(`GitHub error ${res.status}${detail ? ": " + detail : ""}`);
    }
    return res.status === 204 ? {} : res.json();
  }
  const contentPath = (p) => "/contents/" + p.split("/").map(encodeURIComponent).join("/");

  async function getSha(path) {
    const { branch } = repoInfo();
    const r = await gh(`${contentPath(path)}?ref=${encodeURIComponent(branch)}`, { allow404: true });
    return r ? r.sha : null;
  }
  async function putFile(path, base64, message, sha) {
    const { branch } = repoInfo();
    return gh(contentPath(path), {
      method: "PUT",
      body: JSON.stringify({ message, content: base64, branch, ...(sha ? { sha } : {}) }),
    });
  }
  async function deleteFile(path, message) {
    const sha = await getSha(path);
    if (!sha) return;
    const { branch } = repoInfo();
    return gh(contentPath(path), { method: "DELETE", body: JSON.stringify({ message, sha, branch }) });
  }

  function textToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(",")[1]);
      fr.onerror = () => reject(new Error("Couldn't read the photo."));
      fr.readAsDataURL(blob);
    });
  }

  // ---------- photo ----------
  function resizeImage(file, max = 1600) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process the photo."))), "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file couldn't be opened as a photo. Try a JPEG or PNG.")); };
      img.src = url;
    });
  }

  $("photo").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    newPhoto = null;
    if (!file) return;
    try {
      newPhoto = await resizeImage(file);
      const prev = $("photoPreview");
      prev.src = URL.createObjectURL(newPhoto);
      prev.hidden = false;
      $("removePhoto").checked = false;
    } catch (err) {
      say(status, esc(err.message), "error");
    }
  });

  // ---------- recipe file ----------
  const q = (v) => JSON.stringify(String(v || "").trim());
  function block(key, text) {
    text = String(text || "").replace(/\t/g, "  ").trim();
    if (!text) return `${key}: ""\n`;
    return `${key}: |\n` + text.split(/\r?\n/).map((l) => (l.trim() ? "  " + l.trimEnd() : "")).join("\n") + "\n";
  }
  function buildFile(d) {
    return "---\n" +
      `title: ${q(d.title)}\n` +
      `dish: ${q(d.dish)}\n` +
      `protein: ${q(splitList(d.protein).join(", "))}\n` +
      `from: ${q(d.from)}\n` +
      `serves: ${q(d.serves)}\n` +
      `time: ${q(d.time)}\n` +
      `photo: ${q(d.photo)}\n` +
      block("intro", d.intro) +
      block("ingredients", cleanLines(d.ingredients, false)) +
      block("steps", cleanLines(d.steps, true)) +
      block("notes", d.notes) +
      "---\n";
  }

  function readForm() {
    const v = (id) => $(id).value.trim();
    return {
      title: v("title"), dish: v("dish"), protein: v("protein"), from: v("from"),
      serves: v("serves"), time: v("time"), intro: v("intro"),
      ingredients: $("ingredients").value, steps: $("steps").value, notes: $("notes").value,
    };
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = readForm();
    if (!d.title) { say(status, "Give the recipe a name first.", "error"); $("title").focus(); return; }
    if (!getToken()) { say(status, "Connect to GitHub below before saving.", "error"); $("token").focus(); return; }

    const btn = $("saveBtn");
    btn.disabled = true;
    try {
      const slug = existing ? existing.slug : slugify(d.title);
      const path = existing ? existing.path : `_recipes/${slug}.md`;
      let sha = null;
      if (existing) {
        sha = await getSha(path);
      } else if (await getSha(path)) {
        throw new Error(`There's already a recipe called "${esc(d.title)}". Change the name a little, or edit that recipe instead.`);
      }

      d.photo = existing ? existing.photo || "" : "";
      const oldPhoto = d.photo;
      if (newPhoto) {
        say(status, "Uploading photo…");
        const photoPath = `images/${slug}-${Date.now().toString(36)}.jpg`;
        await putFile(photoPath, await blobToBase64(newPhoto), `Add photo for ${d.title}`);
        d.photo = photoPath;
      } else if ($("removePhoto").checked) {
        d.photo = "";
      }

      say(status, "Saving recipe…");
      await putFile(path, textToBase64(buildFile(d)), `${existing ? "Update" : "Add"} recipe: ${d.title}`, sha);

      if (oldPhoto && oldPhoto !== d.photo) {
        try { await deleteFile(oldPhoto, `Remove old photo for ${d.title}`); } catch (err) { /* leaving an unused photo is harmless */ }
      }

      say(status,
        `Saved <b>${esc(d.title)}</b>. It shows up on the site in about a minute. ` +
        `<a href="index.html#${encodeURIComponent(slug)}">View recipe</a>` +
        (existing ? "" : ` or <a href="add.html">add another</a>.`), "ok");
      if (!existing) {
        form.reset();
        newPhoto = null;
        $("photoPreview").hidden = true;
      }
    } catch (err) {
      say(status, esc(err.message), "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("deleteBtn").addEventListener("click", async () => {
    if (!existing) return;
    if (!getToken()) { say(status, "Connect to GitHub below before deleting.", "error"); return; }
    if (!confirm(`Delete "${existing.title}"? You can get it back from the repository's history on GitHub if needed.`)) return;
    try {
      say(status, "Deleting…");
      await deleteFile(existing.path, `Delete recipe: ${existing.title}`);
      if (existing.photo) { try { await deleteFile(existing.photo, `Delete photo for ${existing.title}`); } catch (e) {} }
      say(status, `Deleted ${esc(existing.title)}. The site updates in about a minute. <a href="index.html">All recipes</a>`, "ok");
      form.querySelectorAll("input, textarea, button").forEach((el) => (el.disabled = true));
    } catch (err) {
      say(status, esc(err.message), "error");
    }
  });

  // ---------- token UI ----------
  async function checkConnection() {
    const state = $("connState");
    if (!getToken()) {
      state.textContent = "Saving needs a GitHub access key on this device. You only do this once per device.";
      return;
    }
    try {
      const r = await gh("");
      state.innerHTML = `<span class="connected">Connected</span> to ${esc(r.full_name)}. This device can save recipes.`;
    } catch (err) {
      state.textContent = err.message;
    }
  }
  $("saveToken").addEventListener("click", async () => {
    const t = $("token").value.trim();
    if (!t) { say($("tokenStatus"), "Paste the access key first.", "error"); return; }
    setToken(t);
    $("token").value = "";
    say($("tokenStatus"), "Key saved on this device.", "ok");
    checkConnection();
  });
  $("forgetToken").addEventListener("click", () => {
    setToken("");
    say($("tokenStatus"), "Key removed from this device.", "ok");
    checkConnection();
  });

  // ---------- startup ----------
  function fillList(id, values) {
    $(id).innerHTML = [...new Set(values.filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join("");
  }

  loadRecipes()
    .then((list) => {
      fillList("dishList", [...DEFAULT_DISHES, ...list.map((r) => r.dish)]);
      fillList("proteinList", [...DEFAULT_PROTEINS, ...list.flatMap((r) => r.proteins)]);
      if (editSlug) {
        existing = list.find((r) => r.slug === editSlug);
        if (!existing) { say(status, "That recipe couldn't be found. It may have just been added; try again in a minute.", "error"); return; }
        document.title = "Edit " + existing.title;
        $("formTitle").textContent = "Edit " + existing.title;
        ["title", "dish", "protein", "from", "serves", "time", "intro", "ingredients", "steps", "notes"]
          .forEach((k) => ($(k).value = String(existing[k] || "").trim()));
        if (existing.photo) {
          $("photoPreview").src = existing.photo;
          $("photoPreview").hidden = false;
          $("removePhotoWrap").hidden = false;
        }
        $("deleteBtn").hidden = false;
        $("saveBtn").textContent = "Save changes";
      }
    })
    .catch(() => {
      fillList("dishList", DEFAULT_DISHES);
      fillList("proteinList", DEFAULT_PROTEINS);
    });

  checkConnection();
})();
