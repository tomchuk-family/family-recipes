# Tomchuk Family Recipes

A recipe website that runs free on GitHub Pages. Recipes can be added, edited
and given photos from the site itself, from any phone or computer.

## One-time setup

1. **Create the repository.** Sign in to GitHub, choose New repository, name it
   `family-recipes`, set it to Public, and create it.
2. **Upload the files.** On the new repository's page, choose
   "uploading an existing file". Drag in everything from this folder
   (`index.html`, `add.html`, `recipes.json`, `_config.yml`, and the `assets`,
   `images` and `_recipes` folders), then Commit changes. Dragging whole
   folders works in Chrome and Edge.
3. **Turn on Pages.** Settings > Pages > Build and deployment: Source
   "Deploy from a branch", Branch `main`, folder `/ (root)`, Save. After a
   minute or two the site is live at `https://YOUR-USERNAME.github.io/family-recipes/`.
4. **Make an access key so the site can save.** Settings (your profile, not the
   repo) > Developer settings > Personal access tokens > Fine-grained tokens >
   Generate new token. Repository access: only `family-recipes`.
   Permissions: Contents = Read and write. Copy the token.
5. **Connect each device that will add recipes.** Open the site, choose
   Add a recipe, and paste the key under Connect to GitHub. It's stored only in
   that browser. When the key expires, make a new one and paste it in again.

## Adding and editing

- **Add a recipe** on the home page opens the form. Paste ingredients one per
  line and directions one step per line. Start a line with `#` to make a
  heading (`# Frosting`). Bullets and step numbers pasted from Word are cleaned
  up automatically.
- **Photo:** pick a photo or take one with the camera. It's shrunk to a
  reasonable size before uploading.
- **Edit recipe** is on every recipe page. It can also replace or remove the
  photo, or delete the recipe.
- Changes show on the site about a minute after saving (GitHub rebuilds it).

## How it's put together

- Each recipe is one file in `_recipes/`. You can also edit them directly on
  GitHub if you ever want to.
- Photos go in `images/`.
- GitHub's built-in Jekyll turns all the recipe files into `recipes.json`,
  which the pages read. No build tools needed.
- If you move to a custom domain, fill in `owner` and `repo` in
  `assets/config.js`. The site title is set there too.

## Ingredient swaps

Ingredients the site knows how to substitute get a Swap button on the recipe
page. It shows alternatives and, when it can read the amount, works out how
much to use for that recipe (for example, ½ cup chopped onion → about 1½ tsp
onion powder). The substitutions and conversion rates live in
`assets/subs.js`; each one is a short, readable entry you can edit or copy to
add new ones.

## Recipe pages and Cook Mode

Every recipe has its own page at `r/<recipe-name>/`, built automatically by
GitHub Pages from `_layouts/recipe.html`. Each page includes standard recipe
markup so devices and browsers that recognize recipes (like Safari's Start
Cooking) can pick it up.

The Start Cooking button on a recipe page opens Cook Mode: one step at a
time in large type, Back/Next buttons (or swipe), an ingredients checklist,
and a timer for any time mentioned in a step. Tap the highlighted time to
start it; several timers can run at once. Tap a running timer to pause it,
and × to cancel.
