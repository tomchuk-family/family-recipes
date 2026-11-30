// Ingredient substitutions.
//
// Each entry says which ingredient lines it matches and what can stand in.
// Amounts in "parts" are for the amount of the original named by "per"
// (per: CUP means "for 1 cup of the original"). The site uses them to work out
// the amount for the recipe you're looking at. "text" is the rule shown to
// people, so keep it in sync with the parts.
(function () {
  const CUP = 48, TBSP = 3, TSP = 1; // in teaspoons

  // Part helpers: v = volume in tsp, o = weight in oz, n = a count.
  const v = (q, w) => ({ q, u: "tsp", w });
  const o = (q, w) => ({ q, u: "oz", w });
  const n = (q, one, many, w = "") => ({ q, u: "n", one, many, w });
  const S = (name, text, parts, note) => ({ name, text, parts: parts || [], note });

  // base: "vol" (measured in tsp), "count" (onions, eggs, cloves), "wt" (oz)
  // tspPer: teaspoons of chopped/measured ingredient in one counted item
  // oz: teaspoons per ounce, for liquids and butter
  const E = [];
  const add = (name, match, not, base, subs) => E.push({ name, match, not, ...base, subs });

  // ---- onions and garlic ----
  add("green onion", /\b(green onions?|scallions?)\b/i, null,
    { base: "count", tspPer: 6, per: 1 }, [
      S("Chives", "1 green onion ≈ 2 tbsp chopped chives", [v(6, "chopped chives")]),
      S("Onion", "1 green onion ≈ 1 tbsp minced onion", [v(3, "minced onion")]),
      S("Onion powder", "1 green onion ≈ ¼ tsp onion powder", [v(0.25, "onion powder")]),
    ]);
  add("shallot", /\bshallots?\b/i, null, { base: "count", tspPer: 9, per: 1 }, [
    S("Onion", "1 shallot ≈ 3 tbsp minced yellow or red onion", [v(9, "minced onion")], "Add a pinch of garlic to get closer to shallot flavor."),
  ]);
  add("onion powder", /\bonion powder\b/i, null, { base: "vol", per: TSP }, [
    S("Fresh onion", "1 tsp onion powder ≈ ⅓ cup chopped onion", [v(16, "chopped onion")]),
    S("Dried minced onion", "1 tsp onion powder ≈ 1 tbsp dried minced onion", [v(3, "dried minced onion")]),
  ]);
  add("onion", /\bonions?\b/i, /powder|minced onion|green|soup/i,
    { base: "count", tspPer: CUP, per: 1 }, [
      S("Onion powder", "1 medium onion (about 1 cup chopped) ≈ 1 tbsp onion powder", [v(3, "onion powder")], "Add it with the spices instead of sautéing it."),
      S("Dried minced onion", "1 medium onion ≈ 3 tbsp dried minced onion", [v(9, "dried minced onion")], "In dry recipes, soak it in a little water first."),
      S("Shallots", "1 medium onion ≈ 4 shallots", [n(4, "shallot", "shallots")]),
    ]);
  add("garlic powder", /\bgarlic powder\b/i, null, { base: "vol", per: TSP }, [
    S("Fresh garlic", "⅛ tsp garlic powder ≈ 1 clove, so 1 tsp ≈ 8 cloves", [n(8, "clove", "cloves", "fresh garlic")]),
    S("Jarred minced garlic", "1 tsp garlic powder ≈ 4 tsp jarred minced garlic", [v(4, "jarred minced garlic")]),
  ]);
  add("garlic", /\bgarlic\b/i, /powder|salt|bread|sauce/i,
    { base: "count", tspPer: 1, per: 1, clove: true }, [
      S("Garlic powder", "1 clove ≈ ⅛ tsp garlic powder", [v(0.125, "garlic powder")]),
      S("Jarred minced garlic", "1 clove ≈ ½ tsp jarred minced garlic", [v(0.5, "jarred minced garlic")]),
      S("Granulated garlic", "1 clove ≈ ¼ tsp granulated garlic", [v(0.25, "granulated garlic")]),
    ]);

  // ---- herbs ----
  const HERBS = ["basil", "parsley", "cilantro", "dill", "oregano", "thyme", "rosemary", "mint", "sage", "chives"];
  HERBS.forEach((h) => {
    add("dried " + h, new RegExp("\\bdried\\s+" + h + "\\b", "i"), null, { base: "vol", per: TSP }, [
      S("Fresh " + h, "1 tsp dried ≈ 1 tbsp fresh, chopped", [v(3, "fresh " + h + ", chopped")], "Add fresh herbs near the end of cooking."),
    ]);
  });
  HERBS.forEach((h) => {
    const subs = h === "cilantro"
      ? [S("Flat-leaf parsley + lime", "Same amount of parsley, plus a squeeze of lime", [v(1, "chopped parsley")], "Dried cilantro has very little flavor, so parsley is the better swap.")]
      : h === "chives"
        ? [S("Green onion tops", "Same amount of thinly sliced green onion tops", [v(1, "green onion tops")])]
        : [S("Dried " + h, "1 tbsp fresh ≈ 1 tsp dried", [v(1 / 3, "dried " + h)], "Add dried herbs early so they have time to soften.")];
    if (h === "parsley") subs.push(S("Cilantro", "Same amount of fresh cilantro (different flavor)", [v(1, "chopped cilantro")]));
    add("fresh " + h, new RegExp("\\b" + h + "\\b", "i"), /dried|pesto|seasoning|flakes|powder|\btea\b/i,
      { base: "vol", per: TSP, when: (l) => /fresh|chopped|leaves|sprig|handful|packed|torn|julienn|minced|garnish|bunch/i.test(l) || !/teaspoon|tsp|tablespoon|tbsp/i.test(l) }, subs);
  });
  // A herb measured in spoons with no "fresh" or "dried" cue could be either.
  HERBS.forEach((h) => {
    add(h, new RegExp("\\b" + h + "\\b", "i"), /dried|pesto|seasoning|flakes|powder|\btea\b/i, { base: "vol", per: TSP }, [
      S("If yours is fresh: dried " + h, "1 tbsp fresh ≈ 1 tsp dried", [v(1 / 3, "dried " + h)]),
      S("If yours is dried: fresh " + h, "1 tsp dried ≈ 1 tbsp fresh, chopped", [v(3, "fresh " + h + ", chopped")]),
    ]);
  });

  // ---- dairy ----
  add("buttermilk", /\bbuttermilk\b/i, null, { base: "vol", per: CUP, oz: 6 }, [
    S("Milk + lemon juice", "1 cup buttermilk = 1 tbsp lemon juice or white vinegar, plus milk to make 1 cup. Let sit 5 minutes.",
      [v(3, "lemon juice or white vinegar"), v(45, "milk")]),
    S("Yogurt + milk", "1 cup buttermilk = ¾ cup plain yogurt + ¼ cup milk", [v(36, "plain yogurt"), v(12, "milk")]),
  ]);
  add("sour cream", /\bsour cream\b/i, null, { base: "vol", per: CUP }, [
    S("Plain Greek yogurt", "Same amount of plain Greek yogurt", [v(48, "plain Greek yogurt")]),
  ]);
  add("Greek yogurt", /\b(greek )?yogurt\b/i, /frozen/i, { base: "vol", per: CUP, oz: 6 }, [
    S("Sour cream", "Same amount of sour cream", [v(48, "sour cream")]),
  ]);
  add("heavy cream", /\b(heavy|whipping) (whipping )?cream\b/i, null, { base: "vol", per: CUP }, [
    S("Milk + butter", "1 cup heavy cream = ¾ cup milk + ¼ cup melted butter (for sauces and baking, won’t whip)", [v(36, "whole milk"), v(12, "melted butter")]),
    S("Half-and-half", "Same amount of half-and-half (thinner, won’t whip)", [v(48, "half-and-half")]),
  ]);
  add("half-and-half", /\bhalf[- ]and[- ]half\b/i, null, { base: "vol", per: CUP }, [
    S("Milk + heavy cream", "1 cup = ½ cup milk + ½ cup heavy cream", [v(24, "whole milk"), v(24, "heavy cream")]),
    S("Milk + butter", "1 cup = ⅞ cup milk + 2 tbsp melted butter", [v(42, "whole milk"), v(6, "melted butter")]),
  ]);
  add("evaporated milk", /\bevaporated milk\b/i, null, { base: "vol", per: CUP, oz: 6 }, [
    S("Half-and-half", "Same amount of half-and-half", [v(48, "half-and-half")]),
    S("Reduced milk", "Simmer 2¼ cups milk down to 1 cup", [v(108, "milk, simmered down to the amount needed")]),
  ]);
  add("milk", /\bmilk\b/i, /buttermilk|evaporated|condensed|coconut|almond|oat|chocolate/i, { base: "vol", per: CUP }, [
    S("Water + evaporated milk", "1 cup milk = ½ cup evaporated milk + ½ cup water", [v(24, "evaporated milk"), v(24, "water")]),
    S("Half-and-half + water", "1 cup milk = ½ cup half-and-half + ½ cup water", [v(24, "half-and-half"), v(24, "water")]),
    S("Plant milk", "Same amount of unsweetened oat, almond or soy milk", [v(48, "plant milk")]),
  ]);
  add("cream cheese", /\bcream cheese\b/i, null, { base: "wt", per: 1, tspPerOz: 6 }, [
    S("Neufchâtel", "Same amount of Neufchâtel (⅓ less fat)", [o(1, "Neufchâtel")]),
    S("Mascarpone", "Same amount of mascarpone (richer, a little sweeter)", [o(1, "mascarpone")]),
  ]);
  add("butter", /\bbutter\b/i, /peanut butter|buttermilk|butterscotch|cookies|rolls|crackers|butternut|apple butter|olive oil/i,
    { base: "vol", per: CUP, oz: 6, stick: true }, [
      S("Vegetable oil", "1 cup butter ≈ ¾ cup vegetable oil", [v(36, "vegetable oil")], "Works where the butter is melted. In cookies that cream butter and sugar, oil changes the texture."),
      S("Margarine", "Same amount of stick margarine", [v(48, "stick margarine")]),
      S("Coconut oil", "Same amount of coconut oil", [v(48, "coconut oil")]),
    ]);
  add("shortening", /\b(shortening|crisco)\b/i, null, { base: "vol", per: CUP }, [
    S("Butter", "Same amount of butter", [v(48, "butter")], "Cookies will spread a little more and taste richer."),
  ]);
  add("Parmesan", /\bparmesan\b/i, null, { base: "vol", per: CUP }, [
    S("Pecorino Romano", "Same amount of Pecorino Romano (saltier, so ease up on salt)", [v(48, "Pecorino Romano")]),
    S("Asiago", "Same amount of Asiago", [v(48, "grated Asiago")]),
  ]);

  // ---- oils and eggs ----
  add("vegetable oil", /\b(vegetable|canola) oil\b/i, /frying|spray|drizzl/i, { base: "vol", per: CUP }, [
    S("Melted butter", "Same amount of melted butter", [v(48, "melted butter")]),
    S("Applesauce (baking)", "Same amount of unsweetened applesauce", [v(48, "unsweetened applesauce")], "For cakes, breads and brownies only. Makes them denser and less rich."),
  ]);
  add("egg", /\beggs?\b/i, /hard[- ]?boiled|noodles|egg wash|eggplant|beaten with|brushing/i, { base: "count", per: 1 }, [
    S("Flax egg", "1 egg = 1 tbsp ground flaxseed + 3 tbsp water, rested 5 minutes", [v(3, "ground flaxseed"), v(9, "water")], "Best in cookies, muffins and quick breads."),
    S("Applesauce", "1 egg = ¼ cup unsweetened applesauce", [v(12, "unsweetened applesauce")], "Baking only. Adds moisture and a little sweetness."),
    S("Aquafaba", "1 egg = 3 tbsp liquid from a can of chickpeas", [v(9, "chickpea liquid (aquafaba)")]),
  ]);

  // ---- sugars and syrups ----
  add("brown sugar", /\bbrown sugar\b/i, null, { base: "vol", per: CUP }, [
    S("White sugar + molasses", "1 cup brown sugar = 1 cup white sugar + 1 tbsp molasses", [v(48, "white sugar"), v(3, "molasses")]),
    S("White sugar", "Same amount of white sugar", [v(48, "white sugar")], "Cookies come out crisper and less chewy."),
  ]);
  add("powdered sugar", /\b(powdered|confectioners[’']?) sugar\b/i, null, { base: "vol", per: CUP }, [
    S("Blended granulated sugar", "Blend granulated sugar with 1 tbsp cornstarch per cup until powdery, then measure", [v(48, "blended sugar and cornstarch, measured after blending")]),
  ]);
  add("honey", /\bhoney\b/i, /honey mustard/i, { base: "vol", per: CUP }, [
    S("Maple syrup", "Same amount of maple syrup", [v(48, "maple syrup")]),
    S("Agave", "Same amount of agave", [v(48, "agave")]),
  ]);
  add("maple syrup", /\bmaple syrup\b/i, null, { base: "vol", per: CUP }, [
    S("Honey", "Same amount of honey", [v(48, "honey")]),
  ]);
  add("corn syrup", /\bcorn syrup\b/i, null, { base: "vol", per: CUP }, [
    S("Honey", "Same amount of honey (adds honey flavor)", [v(48, "honey")]),
  ]);
  add("molasses", /\bmolasses\b/i, null, { base: "vol", per: CUP }, [
    S("Dark corn syrup or honey", "Same amount", [v(48, "dark corn syrup or honey")]),
  ]);

  // ---- baking ----
  add("self-rising flour", /\bself[- ]rising flour\b/i, null, { base: "vol", per: CUP }, [
    S("All-purpose flour + baking powder + salt", "1 cup = 1 cup all-purpose flour + 1½ tsp baking powder + ¼ tsp salt",
      [v(48, "all-purpose flour"), v(1.5, "baking powder"), v(0.25, "salt")]),
  ]);
  add("cake flour", /\bcake flour\b/i, null, { base: "vol", per: CUP }, [
    S("All-purpose flour + cornstarch", "1 cup = 1 cup all-purpose flour minus 2 tbsp, plus 2 tbsp cornstarch", [v(42, "all-purpose flour"), v(6, "cornstarch")]),
  ]);
  add("Bisquick", /\bbisquick\b/i, null, { base: "vol", per: CUP }, [
    S("Homemade baking mix", "1 cup = 1 cup flour + 1½ tsp baking powder + ¼ tsp salt + 1 tbsp cold butter, cut in",
      [v(48, "all-purpose flour"), v(1.5, "baking powder"), v(0.25, "salt"), v(3, "cold butter")]),
  ]);
  add("baking powder", /\bbaking powder\b/i, null, { base: "vol", per: TSP }, [
    S("Baking soda + cream of tartar", "1 tsp baking powder = ¼ tsp baking soda + ½ tsp cream of tartar", [v(0.25, "baking soda"), v(0.5, "cream of tartar")]),
  ]);
  add("baking soda", /\bbaking soda\b/i, null, { base: "vol", per: TSP }, [
    S("Baking powder", "1 tsp baking soda ≈ 3 tsp baking powder", [v(3, "baking powder")], "Leave out any salt the recipe calls for alongside it, and expect a slightly different texture."),
  ]);
  add("cornstarch", /\b(corn ?starch)\b/i, null, { base: "vol", per: TBSP }, [
    S("Flour (for thickening)", "1 tbsp cornstarch = 2 tbsp all-purpose flour", [v(6, "all-purpose flour")], "Cook a minute or two longer so the sauce doesn’t taste floury."),
  ]);
  add("vanilla extract", /\bvanilla extract\b/i, null, { base: "vol", per: TSP }, [
    S("Maple syrup", "Same amount of maple syrup", [v(1, "maple syrup")]),
    S("Almond extract", "Use half as much almond extract (much stronger)", [v(0.5, "almond extract")]),
  ]);
  add("almond extract", /\balmond extract\b/i, null, { base: "vol", per: TSP }, [
    S("Vanilla extract", "Use twice as much vanilla (different flavor)", [v(2, "vanilla extract")]),
  ]);

  // ---- acids, wine, broth ----
  add("lemon juice", /\blemon juice\b/i, null, { base: "vol", per: TBSP }, [
    S("Lime juice", "Same amount of lime juice", [v(3, "lime juice")]),
    S("White wine vinegar", "Use half as much white wine vinegar", [v(1.5, "white wine vinegar")]),
  ]);
  add("lime juice", /\blime juice\b/i, null, { base: "vol", per: TBSP }, [
    S("Lemon juice", "Same amount of lemon juice", [v(3, "lemon juice")]),
  ]);
  add("lemon zest", /\blemon zest\b/i, null, { base: "vol", per: TSP }, [
    S("Lemon extract", "1 tsp zest = ½ tsp lemon extract", [v(0.5, "lemon extract")]),
    S("Lime or orange zest", "Same amount of another citrus zest", [v(1, "lime or orange zest")]),
  ]);
  add("lime zest", /\blime zest\b/i, null, { base: "vol", per: TSP }, [
    S("Lemon zest", "Same amount of lemon zest", [v(1, "lemon zest")]),
  ]);
  add("apple cider vinegar", /\b(apple )?cider vinegar\b/i, null, { base: "vol", per: TBSP }, [
    S("White wine or rice vinegar", "Same amount", [v(3, "white wine or rice vinegar")]),
    S("Lemon juice", "Same amount of lemon juice", [v(3, "lemon juice")]),
  ]);
  add("balsamic vinegar", /\bbalsamic\b/i, null, { base: "vol", per: TBSP }, [
    S("Red wine vinegar + sugar", "1 tbsp = 1 tbsp red wine vinegar + ½ tsp sugar", [v(3, "red wine vinegar"), v(0.5, "sugar")]),
  ]);
  add("wine vinegar", /\b(red|white) wine vinegar\b/i, null, { base: "vol", per: TBSP }, [
    S("Apple cider vinegar", "Same amount of apple cider vinegar", [v(3, "apple cider vinegar")]),
  ]);
  add("white wine", /\b(dry )?(white wine|sherry)\b/i, /vinegar/i, { base: "vol", per: CUP }, [
    S("Broth + vinegar", "1 cup = 1 cup chicken broth + 1 tbsp white wine vinegar or lemon juice", [v(48, "chicken broth"), v(3, "white wine vinegar or lemon juice")]),
  ]);
  add("red wine", /\bred wine\b/i, /vinegar/i, { base: "vol", per: CUP }, [
    S("Broth + vinegar", "1 cup = 1 cup beef broth + 1 tbsp red wine vinegar", [v(48, "beef broth"), v(3, "red wine vinegar")]),
  ]);
  add("chicken broth", /\bchicken (broth|stock)\b/i, null, { base: "vol", per: CUP, oz: 6 }, [
    S("Bouillon + water", "1 cup = 1 tsp chicken bouillon granules (or 1 cube) + 1 cup hot water", [v(1, "bouillon granules"), v(48, "hot water")], "Bouillon is salty, so taste before adding more salt."),
    S("Vegetable broth", "Same amount of vegetable broth", [v(48, "vegetable broth")]),
  ]);
  add("beef broth", /\bbeef (broth|stock)\b/i, null, { base: "vol", per: CUP, oz: 6 }, [
    S("Bouillon + water", "1 cup = 1 tsp beef bouillon granules (or 1 cube) + 1 cup hot water", [v(1, "beef bouillon granules"), v(48, "hot water")], "Bouillon is salty, so taste before adding more salt."),
  ]);
  add("soy sauce", /\bsoy sauce\b/i, null, { base: "vol", per: TBSP }, [
    S("Tamari or coconut aminos", "Same amount (coconut aminos is sweeter and less salty)", [v(3, "tamari or coconut aminos")]),
  ]);

  // ---- condiments and pantry ----
  add("Dijon mustard", /\bdijon\b/i, null, { base: "vol", per: TBSP }, [
    S("Dry mustard", "1 tbsp Dijon = 1 tsp dry mustard + 1 tsp water + ½ tsp white vinegar", [v(1, "dry mustard"), v(1, "water"), v(0.5, "white vinegar")]),
    S("Yellow mustard", "Same amount of yellow mustard (milder)", [v(3, "yellow mustard")]),
  ]);
  add("mayonnaise", /\bmayo(nnaise)?\b/i, null, { base: "vol", per: CUP }, [
    S("Plain Greek yogurt", "Same amount of plain Greek yogurt (tangier, lighter)", [v(48, "plain Greek yogurt")]),
    S("Sour cream", "Same amount of sour cream", [v(48, "sour cream")]),
  ]);
  add("panko", /\bpanko\b/i, null, { base: "vol", per: CUP }, [
    S("Regular breadcrumbs", "Same amount (less crunchy)", [v(48, "breadcrumbs")]),
    S("Crushed cornflakes", "Same amount of crushed cornflakes", [v(48, "crushed cornflakes")]),
  ]);
  add("breadcrumbs", /\bbread ?crumbs\b/i, null, { base: "vol", per: CUP }, [
    S("Panko", "Same amount of panko", [v(48, "panko")]),
    S("Crushed crackers", "Same amount of crushed Ritz or saltines (cut back on salt)", [v(48, "crushed crackers")]),
  ]);
  add("tomato paste", /\btomato paste\b/i, null, { base: "vol", per: TBSP, oz: 6 }, [
    S("Tomato sauce", "1 tbsp paste ≈ 3 tbsp tomato sauce; cook a little longer or use less other liquid", [v(9, "tomato sauce")]),
    S("Ketchup", "Same amount of ketchup (sweeter)", [v(3, "ketchup")]),
  ]);
  add("tomato sauce", /\btomato sauce\b/i, null, { base: "vol", per: CUP, oz: 6 }, [
    S("Tomato paste + water", "1 cup = ⅓ cup tomato paste + ⅔ cup water, seasoned to taste", [v(16, "tomato paste"), v(32, "water")]),
  ]);
  add("jalapeño", /\bjalape[ñn]os?\b/i, null, { base: "count", per: 1 }, [
    S("Red pepper flakes", "1 jalapeño ≈ ¼ tsp crushed red pepper flakes", [v(0.25, "red pepper flakes")]),
    S("Canned green chiles", "1 jalapeño ≈ 2 tbsp canned diced green chiles (milder)", [v(6, "diced green chiles")]),
    S("Serrano", "Use about half as many serranos (hotter)", [n(0.5, "serrano", "serranos")]),
  ]);

  // ---- spices and blends ----
  add("red pepper flakes", /\b(red pepper flakes|crushed red (chili )?pepper)\b/i, null, { base: "vol", per: TSP }, [
    S("Cayenne", "Use about half as much cayenne (hotter)", [v(0.5, "cayenne")]),
  ]);
  add("cayenne", /\bcayenne\b/i, /sauce/i, { base: "vol", per: TSP }, [
    S("Red pepper flakes", "Use about twice as much red pepper flakes", [v(2, "red pepper flakes")]),
  ]);
  add("smoked paprika", /\bsmoked paprika\b/i, null, { base: "vol", per: TSP }, [
    S("Paprika + cumin", "Same amount of regular paprika, plus a pinch of cumin", [v(1, "paprika")]),
  ]);
  add("chili powder", /\bchili powder\b/i, /ancho/i, { base: "vol", per: TSP }, [
    S("Homemade chili powder", "1 tsp = ½ tsp paprika + ¼ tsp cumin + ⅛ tsp garlic powder + ⅛ tsp cayenne",
      [v(0.5, "paprika"), v(0.25, "cumin"), v(0.125, "garlic powder"), v(0.125, "cayenne")]),
  ]);
  add("pumpkin pie spice", /\bpumpkin pie spice\b/i, null, { base: "vol", per: TSP }, [
    S("Homemade blend", "1 tsp = ½ tsp cinnamon + ¼ tsp ginger + ⅛ tsp nutmeg + ⅛ tsp cloves or allspice",
      [v(0.5, "cinnamon"), v(0.25, "ground ginger"), v(0.125, "nutmeg"), v(0.125, "cloves or allspice")]),
  ]);
  add("allspice", /\ballspice\b/i, null, { base: "vol", per: TSP }, [
    S("Cinnamon + nutmeg + cloves", "1 tsp = ½ tsp cinnamon + ¼ tsp nutmeg + ¼ tsp cloves", [v(0.5, "cinnamon"), v(0.25, "nutmeg"), v(0.25, "cloves")]),
  ]);
  add("Italian seasoning", /\bitalian seasoning\b/i, null, { base: "vol", per: TSP }, [
    S("Dried herbs", "1 tsp = equal parts dried oregano, basil and thyme", [v(1 / 3, "dried oregano"), v(1 / 3, "dried basil"), v(1 / 3, "dried thyme")]),
  ]);
  add("poultry seasoning", /\bpoultry seasoning\b/i, null, { base: "vol", per: TSP }, [
    S("Sage + thyme", "1 tsp = ¾ tsp dried sage + ¼ tsp dried thyme", [v(0.75, "dried sage"), v(0.25, "dried thyme")]),
  ]);
  add("taco seasoning", /\btaco seasoning\b/i, null, { base: "count", per: 1, pkg: true, tspPer: 7 }, [
    S("Homemade taco seasoning", "1 packet ≈ 1 tbsp chili powder + 1½ tsp cumin + ½ tsp each paprika, garlic powder, onion powder + ¼ tsp oregano + 1 tsp salt",
      [v(3, "chili powder"), v(1.5, "cumin"), v(0.5, "paprika"), v(0.5, "garlic powder"), v(0.5, "onion powder"), v(0.25, "oregano"), v(1, "salt")]),
  ]);
  add("ranch mix", /\branch\b.*\b(mix|seasoning|powdered dressing)\b|\bhidden valley ranch powdered/i, null, { base: "count", per: 1, pkg: true }, [
    S("Homemade ranch seasoning", "1 packet ≈ 2 tsp dried parsley + 1 tsp each dill, garlic powder, onion powder + ½ tsp each salt, pepper",
      [v(2, "dried parsley"), v(1, "dried dill"), v(1, "garlic powder"), v(1, "onion powder"), v(0.5, "salt"), v(0.5, "pepper")]),
  ]);

  // ---------- quantity parsing ----------
  const UF = { "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8 };
  const NUM = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+\\s*[½⅓⅔¼¾⅛⅜⅝⅞]?|[½⅓⅔¼¾⅛⅜⅝⅞])";
  const QTY_RE = new RegExp("^(" + NUM + ")(?:\\s*(?:-|–|to)\\s*(" + NUM + "))?\\s*");
  const UNIT_RE = /^(cups?|tablespoons?|tbsps?\.?|tbs\.?|teaspoons?|tsps?\.?|fl\.?\s*oz\.?|ounces?|oz\.?|pounds?|lbs?\.?|sticks?|cloves?|pints?|quarts?|packets?|envelopes?|packages?|pkgs?\.?|cans?|jars?|bags?|box(es)?|bunch(es)?|sprigs?|handfuls?|pinch(es)?|dash(es)?|heads?|slices?|tubs?)\b\.?\s*/i;

  function toNum(t) {
    t = t.trim();
    const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed) return +mixed[1] + mixed[2] / mixed[3];
    const frac = t.match(/^(\d+)\/(\d+)$/);
    if (frac) return frac[1] / frac[2];
    const m = t.match(/^(\d*\.?\d+)?\s*([½⅓⅔¼¾⅛⅜⅝⅞])?$/);
    if (!m) return NaN;
    return (m[1] ? parseFloat(m[1]) : 0) + (m[2] ? UF[m[2]] : 0);
  }

  function parseAmount(line) {
    let s = line.replace(/(\d)-(\d+\/\d+)/g, "$1 $2").replace(/^about\s+/i, "");
    const q = s.match(QTY_RE);
    if (!q) return null;
    const lo = toNum(q[1]), hi = q[2] ? toNum(q[2]) : lo;
    if (!isFinite(lo) || !lo) return null;
    s = s.slice(q[0].length).replace(/^(heaping|rounded|level|scant|generous)\s+/i, "");
    let parenOz = null;
    const paren = () => {
      const p = s.match(/^\(([^)]*)\)\s*/);
      if (p) {
        const oz = p[1].match(/([\d.\/ ½⅓⅔¼¾⅛⅜⅝⅞]+)\s*-?\s*(oz|ounce)/i);
        if (oz) parenOz = toNum(oz[1]);
        s = s.slice(p[0].length);
      }
    };
    paren();
    let unit = null;
    const u = s.match(UNIT_RE);
    if (u) {
      const w = u[1].toLowerCase().replace(/\./g, "");
      if (/^cup/.test(w)) unit = { k: "vol", f: 48 };
      else if (/^(tablespoon|tbsp|tbs)/.test(w)) unit = { k: "vol", f: 3 };
      else if (/^(teaspoon|tsp)/.test(w)) unit = { k: "vol", f: 1 };
      else if (/^pint/.test(w)) unit = { k: "vol", f: 96 };
      else if (/^quart/.test(w)) unit = { k: "vol", f: 192 };
      else if (/^(fl ?oz|ounce|oz)/.test(w)) unit = { k: "oz", f: 1 };
      else if (/^(pound|lb)/.test(w)) unit = { k: "oz", f: 16 };
      else if (/^stick/.test(w)) unit = { k: "stick" };
      else if (/^clove/.test(w)) unit = { k: "clove" };
      else if (/^(packet|envelope|package|pkg)/.test(w)) unit = { k: "pkg" };
      else unit = { k: "other" };
      s = s.slice(u[0].length);
      paren();
    }
    if (unit && (unit.k === "other" || unit.k === "pkg") && parenOz) unit = { k: "oz", f: parenOz, pkg: unit.k === "pkg" };
    return { lo, hi, unit };
  }

  // Convert a parsed amount into the entry's base units (tsp, count, or oz).
  function toBase(e, q, unit) {
    const b = e.base;
    if (!unit) return b === "count" ? q : null;
    switch (unit.k) {
      case "vol": {
        const tsp = q * unit.f;
        if (b === "vol") return tsp;
        if (b === "count" && e.tspPer) return tsp / e.tspPer;
        if (b === "wt" && e.tspPerOz) return tsp / e.tspPerOz;
        return null;
      }
      case "oz": {
        if (unit.pkg && b === "count" && e.pkg) return q;
        const oz = q * unit.f;
        if (b === "wt") return oz;
        if (b === "vol" && e.oz) return oz * e.oz;
        return null;
      }
      case "stick": return b === "vol" && e.stick ? q * 24 : null;
      case "clove": return b === "count" && e.clove ? q : null;
      case "pkg": return b === "count" && e.pkg ? q : null;
      default: return null;
    }
  }

  // ---------- formatting ----------
  const FR = [[0, ""], [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [3 / 8, "⅜"], [1 / 2, "½"], [5 / 8, "⅝"], [2 / 3, "⅔"], [3 / 4, "¾"], [7 / 8, "⅞"], [1, ""]];
  function nice(x, allowed) {
    let w = Math.floor(x), f = x - w;
    let best = FR[0];
    FR.filter(([val]) => val === 0 || val === 1 || allowed.includes(val))
      .forEach((c) => { if (Math.abs(c[0] - f) < Math.abs(best[0] - f)) best = c; });
    if (best[0] === 1) { w += 1; best = FR[0]; }
    return (w ? String(w) : "") + best[1] || "0";
  }
  function fmtVol(tsp) {
    if (tsp < 0.07) return { n: "a pinch", u: "" };
    if (tsp >= 12) { const c = nice(tsp / 48, [1 / 8, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]); return { n: c, u: tsp / 48 > 1.06 ? "cups" : "cup" }; }
    if (tsp >= 3) return { n: nice(tsp / 3, [1 / 2]), u: "tbsp" };
    return { n: nice(tsp, [1 / 8, 1 / 4, 1 / 2, 3 / 4]), u: "tsp" };
  }
  function fmtPart(p, lo, hi) {
    const one = (amt) => {
      if (p.u === "tsp") return fmtVol(amt);
      if (p.u === "oz") return { n: nice(amt, [1 / 2]), u: "oz" };
      const c = nice(amt, amt < 3 ? [1 / 4, 1 / 2, 3 / 4] : [1 / 2]);
      return { n: c, u: amt > 1.01 ? p.many : p.one };
    };
    const a = one(lo), b = one(hi);
    if (a.n === "a pinch") return "a pinch of " + p.w;
    const amount = a.n === b.n && a.u === b.u ? `${a.n} ${a.u}` : a.u === b.u ? `${a.n}–${b.n} ${a.u}` : `${a.n} ${a.u} to ${b.n} ${b.u}`;
    return `${amount.trim()}${p.w ? " " + p.w : ""}`;
  }

  // ---------- public ----------
  function find(line) {
    // Ignore "(or …)" asides so an alternative doesn't hijack the match.
    const core = line.replace(/\([^)]*\)/g, " ");
    for (const e of E) {
      if (e.match.test(core) && !(e.not && e.not.test(core)) && (!e.when || e.when(core))) return e;
    }
    return null;
  }

  function suggest(line) {
    const e = find(line);
    if (!e) return null;
    const amt = parseAmount(line);
    const lo = amt ? toBase(e, amt.lo, amt.unit) : null;
    const hi = amt ? toBase(e, amt.hi, amt.unit) : null;
    return {
      name: e.name,
      options: e.subs.map((s) => ({
        name: s.name,
        text: s.text,
        note: s.note || "",
        amount: lo != null && s.parts.length
          ? s.parts.map((p) => fmtPart(p, (lo / e.per) * p.q, (hi / e.per) * p.q)).join(" + ")
          : "",
      })),
    };
  }

  window.Subs = { suggest, _parseAmount: parseAmount, _entries: E };
})();
