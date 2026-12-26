(function (root) {
  // U.S. customary measures; volume-to-weight conversion also depends on ingredient density.
  const CUP_ML = 236.5882365;
  const VOLUME_TO_ML = {
    tsp: 4.92892159375,
    tbsp: 14.78676478125,
    cup: CUP_ML,
    floz: 29.5735295625,
    pint: 473.176473,
    quart: 946.352946,
    gallon: 3785.411784,
    ml: 1,
    liter: 1000
  };
  const WEIGHT_TO_GRAMS = {
    g: 1,
    kg: 1000,
    oz: 28.349523125,
    lb: 453.59237
  };
  const UNIT_ALIASES = {
    tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp",
    tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp",
    cup: "cup", cups: "cup", c: "cup",
    floz: "floz", "fl oz": "floz", "fluid ounce": "floz", "fluid ounces": "floz",
    pint: "pint", pints: "pint", pt: "pint",
    quart: "quart", quarts: "quart", qt: "quart",
    gallon: "gallon", gallons: "gallon", gal: "gallon",
    ml: "ml", milliliter: "ml", milliliters: "ml",
    liter: "liter", liters: "liter", l: "liter",
    g: "g", gram: "g", grams: "g",
    kg: "kg", kilogram: "kg", kilograms: "kg",
    oz: "oz", ounce: "oz", ounces: "oz",
    lb: "lb", lbs: "lb", pound: "lb", pounds: "lb"
  };
  // Same list and order as the Android app (UnitConverter.kt). First match wins. Values are grams per milliliter.
  const DENSITIES = [
    { name: "Water", match: /\bwater\b(?!\s+chestnuts?)/i, gramsPerMl: 1.0 },
    { name: "Chocolate chips", match: /\b(?:semi[- ]?sweet\s+|milk\s+|dark\s+|white\s+|bittersweet\s+|mini\s+)?chocolate chips?\b/i, gramsPerMl: 170.0 / CUP_ML },
    { name: "Sweetened condensed milk", match: /\b(?:sweetened\s+)?condensed milk\b/i, gramsPerMl: 312.0 / CUP_ML },
    { name: "Coconut milk", match: /\bcoconut milk\b/i, gramsPerMl: 240.0 / CUP_ML },
    { name: "Buttermilk", match: /\bbuttermilk\b/i, gramsPerMl: 1.035 },
    { name: "Milk", match: /\bmilk\b(?!\s+(?:chocolate|powder))/i, gramsPerMl: 1.03 },
    { name: "Half and half", match: /\bhalf[- ]and[- ]half\b/i, gramsPerMl: 1.02 },
    { name: "Cream cheese", match: /\bcream cheese\b/i, gramsPerMl: 227.0 / CUP_ML },
    { name: "Sour cream", match: /\bsour cream\b/i, gramsPerMl: 0.972 },
    { name: "Whipped cream", match: /\bwhipped\s+(?:heavy\s+)?cream\b(?!\s+cheese)/i, gramsPerMl: 60 / CUP_ML },
    { name: "Heavy cream", match: /(?<!whipped )(?<!whipped heavy )\b(?:heavy cream|whipping cream|(?<!ice )cream(?!\s+of\b|(?:[- ]style(?:d)?)?\s+corn\b|\s+soda\b))\b/i, gramsPerMl: 0.994 },
    { name: "Yogurt", match: /\byogurt\b/i, gramsPerMl: 1.036 },
    { name: "Parmesan cheese (grated)", match: /\b(?:grated\s+|shredded\s+|freshly\s+grated\s+)?parmesan(?:\s+cheese)?\b|\bparmigiano[- ]reggiano\b/i, gramsPerMl: 100.0 / CUP_ML },
    { name: "Ricotta cheese", match: /\bricotta(?:\s+cheese)?\b/i, gramsPerMl: 227.0 / CUP_ML },
    { name: "Shredded cheese (cheddar / mozzarella)", match: /\b(?:shredded|grated)\s+(?:cheddar|mozzarella|monterey jack|colby|swiss|gruyere|mexican|jack\s+)?cheese\b|\b(?:cheddar|mozzarella)\s+cheese\b/i, gramsPerMl: 113.0 / CUP_ML },
    { name: "Peanut butter", match: /\bpeanut butter\b/i, gramsPerMl: 1.0905 },
    { name: "Whipped butter", match: /\bwhipped butter\b/i, gramsPerMl: 151.0 / CUP_ML },
    { name: "Clarified butter / Ghee", match: /\b(?:clarified butter|ghee)\b/i, gramsPerMl: 205.0 / CUP_ML },
    { name: "Browned butter", match: /\b(?:browned|brown) butter\b/i, gramsPerMl: 205.0 / CUP_ML },
    { name: "Melted butter", match: /\bmelted(?: unsalted| salted)? butter\b|\bbutter,?\s*melted\b/i, gramsPerMl: 0.95947 },
    { name: "Creamed butter", match: /\bcreamed(?: unsalted| salted)? butter\b|\bbutter,?\s*creamed\b/i, gramsPerMl: 0.95947 },
    { name: "Softened butter", match: /\b(?:softened|room[- ]temperature|cold|chilled|cubed)(?: unsalted| salted)? butter\b|\bbutter,?\s*(?:softened|at room temperature|cold|cubed)\b/i, gramsPerMl: 0.95947 },
    { name: "Unsalted butter", match: /\bunsalted butter\b/i, gramsPerMl: 0.95947 },
    { name: "Salted butter", match: /\bsalted butter\b/i, gramsPerMl: 0.95947 },
    { name: "Butter", match: /\bbutter\b/i, gramsPerMl: 0.95947 },
    { name: "Vegetable shortening", match: /\b(?:vegetable\s+)?shortening\b/i, gramsPerMl: 184.0 / CUP_ML },
    { name: "Broth", match: /\b(?:broth|stock)\b/i, gramsPerMl: 1.01 },
    { name: "Coconut oil", match: /\bcoconut oil\b/i, gramsPerMl: 226.0 / CUP_ML },
    { name: "Olive oil", match: /\bolive oil\b/i, gramsPerMl: 0.916 },
    { name: "Vegetable oil", match: /\b(?:vegetable|canola) oil\b|\boil\b/i, gramsPerMl: 0.92 },
    { name: "Almond flour", match: /\balmond (?:flour|meal)\b/i, gramsPerMl: 96.0 / CUP_ML },
    { name: "Sifted cake flour", match: /\bsifted\s+cake\s+flour\b/i, gramsPerMl: 100 / CUP_ML },
    { name: "Sifted all-purpose flour", match: /\bsifted\s+(?:(?:all[- ]purpose|ap|plain)\s+)?flour\b/i, gramsPerMl: 115 / CUP_ML },
    { name: "Bread flour", match: /\bbread flour\b/i, gramsPerMl: 0.5368 },
    { name: "Cake flour", match: /\bcake flour\b/i, gramsPerMl: 0.48185 },
    { name: "Whole wheat flour", match: /\bwhole[- ]wheat flour\b/i, gramsPerMl: 0.50721 },
    { name: "All-purpose flour", match: /\b(?:all[- ]purpose|ap|plain) flour\b|(?<!rice )(?<!coconut )\bflour\b/i, gramsPerMl: 0.50721 },
    { name: "Cornstarch", match: /\bcorn\s*starch\b|\bcornflour\b/i, gramsPerMl: 112.0 / CUP_ML },
    { name: "Cornmeal", match: /\b(?:yellow\s+|white\s+)?corn\s*meal\b|\bpolenta\b/i, gramsPerMl: 156.0 / CUP_ML },
    { name: "Panko breadcrumbs", match: /\bpanko(?:\s+bread\s*crumbs?)?\b/i, gramsPerMl: 60.0 / CUP_ML },
    { name: "Breadcrumbs (dried)", match: /\b(?:dried\s+|dry\s+|seasoned\s+|plain\s+|italian\s+)?bread\s*crumbs?\b/i, gramsPerMl: 112.0 / CUP_ML },
    { name: "Loose brown sugar", match: /\b(?:loose|unpacked|loosely[- ]packed)\s+(?:(?:light|dark)\s+)?brown sugar\b|\bbrown sugar,?\s*\(?(?:loosely[- ]packed|unpacked)\b/i, gramsPerMl: 145 / CUP_ML },
    { name: "Brown sugar", match: /\bpacked brown sugar\b|\bbrown sugar\b/i, gramsPerMl: 0.9003 },
    { name: "Powdered sugar", match: /\b(?:powdered|confectioners'?|icing) sugar\b/i, gramsPerMl: 0.47762 },
    { name: "Granulated sugar", match: /\b(?:granulated|white) sugar\b|\bsugar\b/i, gramsPerMl: 0.84535 },
    { name: "Morton kosher salt", match: /\bmorton'?s? kosher salt\b/i, gramsPerMl: 0.97384 },
    { name: "Diamond Crystal kosher salt", match: /\b(?:diamond crystal|diamond) kosher salt\b|\bkosher salt\b/i, gramsPerMl: 0.58836 },
    { name: "Table salt", match: /\btable salt\b|(?<!sea )(?<!garlic )\bsalt\b/i, gramsPerMl: 1.2173 },
    { name: "Red pepper flakes", match: /\b(?:crushed\s+red\s+pepper(?:\s+flakes)?|red\s+(?:pepper|chil[ie])\s+flakes)\b/i, gramsPerMl: 96.0 / CUP_ML },
    { name: "Cayenne pepper", match: /\bcayenne(?:\s+pepper)?\b/i, gramsPerMl: 86.4 / CUP_ML },
    { name: "White pepper", match: /\b(?:freshly\s+ground\s+|ground\s+)?white\s+pepper(?:corns?)?\b/i, gramsPerMl: 113.6 / CUP_ML },
    { name: "Green bell pepper", match: /\bgreen\s+bell\s+peppers?\b/i, gramsPerMl: 149.0 / CUP_ML },
    { name: "Red bell pepper", match: /\bred\s+bell\s+peppers?\b/i, gramsPerMl: 149.0 / CUP_ML },
    { name: "Bell pepper", match: /\bbell\s+peppers?\b/i, gramsPerMl: 149.0 / CUP_ML },
    { name: "Black pepper (ground)", match: /\b(?:freshly\s+(?:ground|cracked)\s+|ground\s+|cracked\s+|coarse\s+)?black pepper\b|\bpeppercorns?\b/i, gramsPerMl: 110.4 / CUP_ML },
    { name: "Yeast (active dry / instant)", match: /(?<!nutritional )\b(?:active\s+dry\s+|instant\s+|rapid[- ]rise\s+|quick[- ]rise\s+|bread\s+machine\s+|dry\s+)?yeast\b/i, gramsPerMl: 149.0 / CUP_ML },
    { name: "Baking powder", match: /\bbaking powder\b/i, gramsPerMl: 0.97384 },
    { name: "Baking soda", match: /\bbaking soda\b/i, gramsPerMl: 0.93327 },
    { name: "Ground cinnamon", match: /\b(?:ground\s+)?cinnamon\b/i, gramsPerMl: 125.0 / CUP_ML },
    { name: "Garlic powder", match: /\bgarlic powder\b/i, gramsPerMl: 155.0 / CUP_ML },
    { name: "Paprika", match: /\b(?:smoked\s+|sweet\s+|hot\s+|hungarian\s+)?paprika\b/i, gramsPerMl: 109.0 / CUP_ML },
    { name: "Vanilla extract", match: /\b(?:pure\s+)?vanilla(?:\s+extract)?\b/i, gramsPerMl: 208.0 / CUP_ML },
    { name: "Honey", match: /\bhoney\b/i, gramsPerMl: 1.4371 },
    { name: "Maple syrup", match: /\bmaple syrup\b/i, gramsPerMl: 1.32 },
    { name: "Molasses", match: /\b(?:dark\s+|light\s+|blackstrap\s+|unsulphured\s+)?molasses\b/i, gramsPerMl: 340.0 / CUP_ML },
    { name: "Corn syrup", match: /\b(?:light\s+|dark\s+)?corn syrup\b/i, gramsPerMl: 312.0 / CUP_ML },
    { name: "Vinegar", match: /\b(?:apple cider\s+|white wine\s+|red wine\s+|balsamic\s+|rice\s+|distilled\s+|white\s+)?vinegar\b/i, gramsPerMl: 239.0 / CUP_ML },
    { name: "Soy sauce", match: /\b(?:low[- ]sodium\s+|dark\s+|light\s+)?soy sauce\b|\btamari\b/i, gramsPerMl: 255.0 / CUP_ML },
    { name: "Lemon / lime juice", match: /\b(?:fresh(?:ly)?\s+(?:squeezed\s+)?)?(?:lemon|lime) juice\b/i, gramsPerMl: 244.0 / CUP_ML },
    { name: "Mayonnaise", match: /\b(?:mayonnaise|mayo)\b/i, gramsPerMl: 226.0 / CUP_ML },
    { name: "Ketchup", match: /\bketchup\b|\bcatsup\b/i, gramsPerMl: 240.0 / CUP_ML },
    { name: "Mustard (Dijon / yellow)", match: /\b(?:dijon\s+|yellow\s+|whole[- ]grain\s+|spicy\s+brown\s+|prepared\s+)?mustard\b(?!\s+(?:seed|powder|greens))/i, gramsPerMl: 249.0 / CUP_ML },
    { name: "Cocoa powder", match: /\bcocoa powder\b|\bcocoa\b/i, gramsPerMl: 0.35505 },
    { name: "Rolled oats", match: /\brolled oats\b|\boats\b/i, gramsPerMl: 0.38041 },
    { name: "White rice", match: /\b(?:uncooked|dry|white)?\s*rice\b(?!\s+flour)/i, gramsPerMl: 0.78195 },
    { name: "Tomato paste", match: /\btomato paste\b/i, gramsPerMl: 1.1074 },
    { name: "Tomato sauce / Marinara", match: /\b(?:tomato sauce|marinara(?:\s+sauce)?|crushed tomatoes|diced tomatoes)\b/i, gramsPerMl: 245.0 / CUP_ML },
    { name: "Walnuts / Pecans (chopped)", match: /\b(?:chopped\s+|toasted\s+)?(?:walnuts?|pecans?)\b/i, gramsPerMl: 113.0 / CUP_ML },
    { name: "Raisins / Dried cranberries", match: /\b(?:golden\s+)?raisins?\b|\bdried cranberries\b|\bcraisins?\b/i, gramsPerMl: 149.0 / CUP_ML },
    { name: "Chopped onion", match: /\b(?:chopped\s+|diced\s+|minced\s+)?(?:yellow\s+|white\s+|red\s+|sweet\s+)?onions?\b(?!\s+powder)/i, gramsPerMl: 160.0 / CUP_ML },
    { name: "Margarine", match: /\bmargarine\b/i, gramsPerMl: 227.0 / CUP_ML },
    { name: "Garlic (minced)", match: /\bgarlic\b(?!\s+(?:powder|salt|bread))/i, gramsPerMl: 136.0 / CUP_ML },
    { name: "Nutmeg", match: /\bnutmeg\b/i, gramsPerMl: 105.6 / CUP_ML },
    { name: "Worcestershire sauce", match: /\bworcestershire\b/i, gramsPerMl: 272.0 / CUP_ML },
    { name: "Dried parsley", match: /\bdried\s+parsley\b/i, gramsPerMl: 24.0 / CUP_ML },
    { name: "Parsley (fresh, chopped)", match: /\bparsley\b/i, gramsPerMl: 60.0 / CUP_ML },
    { name: "Dried basil", match: /\bdried\s+basil\b/i, gramsPerMl: 33.6 / CUP_ML },
    { name: "Basil (fresh, chopped)", match: /\bbasil\b(?!\s+pesto)/i, gramsPerMl: 24.0 / CUP_ML },
    { name: "Dried oregano", match: /(?<!fresh )\boregano\b/i, gramsPerMl: 48.0 / CUP_ML },
    { name: "Celery (chopped)", match: /\bcelery\b(?!\s+(?:salt|seed|soup))/i, gramsPerMl: 101.0 / CUP_ML },
    { name: "Carrots (chopped)", match: /\bcarrots?\b/i, gramsPerMl: 128.0 / CUP_ML },
    { name: "Mushrooms (sliced)", match: /\bmushrooms?\b(?!\s+(?:soup|broth))/i, gramsPerMl: 70.0 / CUP_ML },
    { name: "Potatoes (diced)", match: /(?<!sweet )\bpotato(?:es)?\b(?!\s+(?:starch|flakes|chips|flour))/i, gramsPerMl: 150.0 / CUP_ML },
    { name: "Tomatoes (chopped)", match: /(?<!dried )\btomato(?:es)?\b(?!\s+(?:soup|juice|puree|paste|sauce))/i, gramsPerMl: 180.0 / CUP_ML },
    { name: "Pepper", match: /^\s*(?:of\s+)?(?:(?:freshly\s+)?(?:ground|cracked)\s+)?pepper\b(?!\s*(?:flakes|jack|sauce|jelly))/i, gramsPerMl: 110.4 / CUP_ML }
  ];
  const QUANTITY_PATTERN = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*[¼½¾⅓⅔⅛⅜⅝⅞])?|[¼½¾⅓⅔⅛⅜⅝⅞])`;
  const UNIT_PATTERN = String.raw`(?:fluid\s+ounces?|fl\.?\s*oz|tablespoons?|tbsp\.?|teaspoons?|tsp\.?|cups?|c|pints?|pt\.?|quarts?|qt\.?|gallons?|gal\.?|milliliters?|ml|liters?|l|kilograms?|kg|grams?|g|ounces?|oz|pounds?|lbs?|lb)`;
  const MEASUREMENT_PATTERN = new RegExp(
    String.raw`(?<![\w./-])(?<quantity>${QUANTITY_PATTERN})\s+(?<unit>${UNIT_PATTERN})\b`,
    "giu"
  );
  const FRACTIONS = {
    "¼": 1 / 4,
    "½": 1 / 2,
    "¾": 3 / 4,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
    "⅛": 1 / 8,
    "⅜": 3 / 8,
    "⅝": 5 / 8,
    "⅞": 7 / 8
  };
  const FRACTION_LABELS = {
    "1/8": "⅛",
    "1/4": "¼",
    "1/3": "⅓",
    "3/8": "⅜",
    "1/2": "½",
    "5/8": "⅝",
    "2/3": "⅔",
    "3/4": "¾",
    "7/8": "⅞"
  };
  const UNIT_LABELS = {
    tsp: "tsp",
    tbsp: "tbsp",
    cup: "cup",
    floz: "fl oz",
    pint: "pint",
    quart: "quart",
    gallon: "gallon",
    ml: "mL",
    liter: "L",
    g: "g",
    kg: "kg",
    oz: "oz",
    lb: "lb"
  };

  function parseQuantity(raw) {
    const text = raw.trim();
    const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed && Number(mixed[3]) !== 0) {
      return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
    }
    const fraction = text.match(/^(\d+)\/(\d+)$/);
    if (fraction && Number(fraction[2]) !== 0) {
      return Number(fraction[1]) / Number(fraction[2]);
    }
    const compactMixed = text.match(/^(\d+(?:\.\d+)?)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);
    if (compactMixed) return Number(compactMixed[1]) + FRACTIONS[compactMixed[2]];
    if (FRACTIONS[text] !== undefined) return FRACTIONS[text];
    return Number(text);
  }

  function normalizeUnit(raw) {
    const key = raw.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
    return UNIT_ALIASES[key] || null;
  }

  function densityFor(text) {
    const ingredient = text.toLowerCase();
    const entry = DENSITIES.find((density) => density.match.test(ingredient));
    return entry ? entry.gramsPerMl : null;
  }

  // Densities are stored per milliliter, so 120 g/cup comes back as 119.9999. One decimal restores it for display.
  function gramsPerCup(gramsPerMl) {
    return Math.round(gramsPerMl * CUP_ML * 10) / 10;
  }

  // The nudge keeps floating-point noise from turning an exact half, such as 0.75 at one decimal, down.
  function roundTo(value, places) {
    return Number((value * (1 + 1e-9)).toFixed(places));
  }

  function getIngredientDensities() {
    return DENSITIES.map(({ name, gramsPerMl }) => ({
      name,
      gramsPerCup: gramsPerCup(gramsPerMl)
    }));
  }

  // Nearest amount a cook can measure, e.g. with denominators 8 and 3: ⅛, ¼, ⅓, ⅜, ½...
  function roundFraction(value, denominators) {
    let best = null;
    denominators.forEach((denominator) => {
      const numerator = Math.round(value * denominator);
      const error = Math.abs(value - numerator / denominator);
      if (!best || error < best.error - 1e-9) best = { numerator, denominator, error };
    });
    const whole = Math.floor(best.numerator / best.denominator);
    const numerator = best.numerator % best.denominator;
    if (!numerator) return { value: whole, text: String(whole) };
    const divisor = gcd(numerator, best.denominator);
    const label = FRACTION_LABELS[`${numerator / divisor}/${best.denominator / divisor}`];
    return {
      value: best.numerator / best.denominator,
      text: whole ? `${whole} ${label}` : label
    };
  }

  function gcd(a, b) {
    return b ? gcd(b, a % b) : a;
  }

  // Null when the amount is too small to measure.
  function formatUSVolume(ml) {
    const teaspoons = roundFraction(ml / VOLUME_TO_ML.tsp, [8]);
    if (teaspoons.value < 1) return teaspoons.value ? { amount: teaspoons.text, unit: "tsp" } : null;
    const wholeTeaspoons = roundFraction(ml / VOLUME_TO_ML.tsp, [4]);
    if (wholeTeaspoons.value < 3) return { amount: wholeTeaspoons.text, unit: "tsp" };
    const tablespoons = roundFraction(ml / VOLUME_TO_ML.tbsp, [4]);
    if (tablespoons.value < 4) return { amount: tablespoons.text, unit: "tbsp" };
    const cups = roundFraction(ml / CUP_ML, [8, 3]);
    return { amount: cups.text, unit: cups.value <= 1 ? "cup" : "cups" };
  }

  // In recipes, "ounces" of a pourable liquid means fluid ounces.
  const LIQUID_START = /^\s*(?:of\s+)?(?:(?:whole|skim|2%|low[- ]fat|low[- ]sodium|warm|cold|hot|fresh|chicken|beef|vegetable|olive|canola|coconut|heavy|light|whipping|apple cider|white|lemon|lime)\s+)*(?:water|milk|buttermilk|half[- ]and[- ]half|cream|broth|stock|oil|vinegar|juice)\b(?!\s+(?:cheese|chocolate|chestnuts?|powder))/i;
  // Package sizes such as "14 oz can" are left alone in volume mode.
  const PACKAGE_START = /^\s*\)?\s*(?:cans?|jars?|packages?|pkg|bags?|box(?:es)?|bottles?|containers?)\b/i;

  const RANGE_BEFORE = /[\d¼½¾⅓⅔⅛⅜⅝⅞]\s*(?:to|or|-|–|—)\s*$/i;

  function convertMeasurement(quantity, rawUnit, context, target) {
    let unit = normalizeUnit(rawUnit);
    if (!unit) return null;
    if (target === "volume" && (unit === "oz" || unit === "lb") && PACKAGE_START.test(context)) return null;
    if (unit === "oz" && LIQUID_START.test(context)) unit = "floz";
    const amount = parseQuantity(quantity);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const isVolume = Object.prototype.hasOwnProperty.call(VOLUME_TO_ML, unit);
    const isWeight = Object.prototype.hasOwnProperty.call(WEIGHT_TO_GRAMS, unit);
    if (!isVolume && !isWeight) return null;

    // Already in the units asked for: keep the written amount instead of rounding it again.
    if (target === "weight" && unit === "g") return null;
    if (target === "volume" && (unit === "tsp" || unit === "tbsp" || unit === "cup")) return null;

    if (target === "weight") {
      let grams;
      if (isWeight) {
        grams = amount * WEIGHT_TO_GRAMS[unit];
      } else {
        const density = densityFor(context);
        if (density === null) return null;
        grams = amount * VOLUME_TO_ML[unit] * density;
      }
      const rounded = roundTo(grams, grams < 10 ? 1 : 0);
      if (!rounded) return null;
      return { amount: String(rounded), unit: "g" };
    }

    if (target === "volume") {
      let milliliters;
      if (isVolume) {
        milliliters = amount * VOLUME_TO_ML[unit];
      } else {
        const density = densityFor(context);
        if (density === null) return null;
        milliliters = amount * WEIGHT_TO_GRAMS[unit] / density;
      }
      return formatUSVolume(milliliters);
    }
    return null;
  }

  function convertAmount(amount, fromUnit, toUnit, densityGPerCup, decimalPlaces) {
    const from = normalizeUnit(fromUnit);
    const to = normalizeUnit(toUnit);
    const places = Math.min(4, Math.max(1, Number(decimalPlaces) || 1));
    if (!Number.isFinite(amount) || amount <= 0 || !from || !to) return null;

    const fromIsVolume = Object.prototype.hasOwnProperty.call(VOLUME_TO_ML, from);
    const toIsVolume = Object.prototype.hasOwnProperty.call(VOLUME_TO_ML, to);
    const fromIsWeight = Object.prototype.hasOwnProperty.call(WEIGHT_TO_GRAMS, from);
    const toIsWeight = Object.prototype.hasOwnProperty.call(WEIGHT_TO_GRAMS, to);
    if ((!fromIsVolume && !fromIsWeight) || (!toIsVolume && !toIsWeight)) return null;

    const approximate = fromIsVolume !== toIsVolume;
    let result;
    if (fromIsVolume && toIsVolume) {
      result = amount * VOLUME_TO_ML[from] / VOLUME_TO_ML[to];
    } else if (fromIsWeight && toIsWeight) {
      result = amount * WEIGHT_TO_GRAMS[from] / WEIGHT_TO_GRAMS[to];
    } else {
      const density = Number(densityGPerCup);
      if (!Number.isFinite(density) || density <= 0) return null;
      if (fromIsVolume) {
        const grams = amount * VOLUME_TO_ML[from] * density / CUP_ML;
        result = grams / WEIGHT_TO_GRAMS[to];
      } else {
        const grams = amount * WEIGHT_TO_GRAMS[from];
        const milliliters = grams * CUP_ML / density;
        result = milliliters / VOLUME_TO_ML[to];
      }
    }

    return {
      value: roundTo(result, places),
      unit: UNIT_LABELS[to],
      approximate
    };
  }

  function convertLine(line, target) {
    if (target !== "weight" && target !== "volume") {
      return { text: line, converted: false };
    }

    const matches = Array.from(line.matchAll(MEASUREMENT_PATTERN));
    if (!matches.length) return { text: line, converted: false };

    let result = "";
    let cursor = 0;
    let converted = false;
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const contextStart = match.index + match[0].length;
      const contextEnd = i + 1 < matches.length ? matches[i + 1].index : line.length;
      // "1 to 2 cups" is a range: converting only the second number would make it wrong.
      const isRange = RANGE_BEFORE.test(line.slice(cursor, match.index));
      const conversion = isRange ? null : convertMeasurement(
        match.groups.quantity,
        match.groups.unit,
        line.slice(contextStart, contextEnd),
        target
      );
      result += line.slice(cursor, match.index);
      if (conversion) {
        result += `≈ ${conversion.amount} ${conversion.unit}`;
        converted = true;
      } else {
        result += match[0];
      }
      cursor = contextStart;
    }
    result += line.slice(cursor);
    return { text: result, converted };
  }

  const api = {
    convertLine,
    convertAmount,
    densityFor,
    getIngredientDensities,
    volumeToMilliliters: (amount, unit) => amount * VOLUME_TO_ML[normalizeUnit(unit)],
    weightToGrams: (amount, unit) => amount * WEIGHT_TO_GRAMS[normalizeUnit(unit)]
  };
  root.JGMTRUnitConverter = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
