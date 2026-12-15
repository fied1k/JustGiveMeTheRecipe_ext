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
  // Densities come from the repository ingredients.json and are expressed in grams per milliliter.
  const DENSITIES = [
    { name: "Water", match: /\bwater\b/i, gramsPerMl: 1.0 },
    { name: "Milk", match: /\bmilk\b/i, gramsPerMl: 1.03 },
    { name: "Buttermilk", match: /\bbuttermilk\b/i, gramsPerMl: 1.035 },
    { name: "Half and half", match: /\bhalf[- ]and[- ]half\b/i, gramsPerMl: 1.02 },
    { name: "Sour cream", match: /\bsour cream\b/i, gramsPerMl: 0.972 },
    { name: "Heavy cream", match: /\b(?:heavy cream|whipping cream|cream)\b/i, gramsPerMl: 0.994 },
    { name: "Yogurt", match: /\byogurt\b/i, gramsPerMl: 1.036 },
    { name: "Peanut butter", match: /\bpeanut butter\b/i, gramsPerMl: 1.0905 },
    { name: "Butter", match: /\bbutter\b/i, gramsPerMl: 0.95947 },
    { name: "Broth", match: /\b(?:broth|stock)\b/i, gramsPerMl: 1.01 },
    { name: "Olive oil", match: /\bolive oil\b/i, gramsPerMl: 0.916 },
    { name: "Vegetable oil", match: /\b(?:vegetable|canola) oil\b|\boil\b/i, gramsPerMl: 0.92 },
    { name: "Bread flour", match: /\bbread flour\b/i, gramsPerMl: 0.5368 },
    { name: "Cake flour", match: /\bcake flour\b/i, gramsPerMl: 0.48185 },
    { name: "Whole wheat flour", match: /\bwhole[- ]wheat flour\b/i, gramsPerMl: 0.50721 },
    { name: "All-purpose flour", match: /\b(?:all[- ]purpose|ap|plain) flour\b|\bflour\b/i, gramsPerMl: 0.50721 },
    { name: "Brown sugar", match: /\bpacked brown sugar\b|\bbrown sugar\b/i, gramsPerMl: 0.9003 },
    { name: "Powdered sugar", match: /\b(?:powdered|confectioners'?|icing) sugar\b/i, gramsPerMl: 0.47762 },
    { name: "Granulated sugar", match: /\b(?:granulated|white) sugar\b|\bsugar\b/i, gramsPerMl: 0.84535 },
    { name: "Morton kosher salt", match: /\bmorton'?s? kosher salt\b/i, gramsPerMl: 0.97384 },
    { name: "Diamond Crystal kosher salt", match: /\b(?:diamond crystal|diamond) kosher salt\b|\bkosher salt\b/i, gramsPerMl: 0.58836 },
    { name: "Table salt", match: /\btable salt\b|(?<!sea )\bsalt\b/i, gramsPerMl: 1.2173 },
    { name: "Baking powder", match: /\bbaking powder\b/i, gramsPerMl: 0.97384 },
    { name: "Baking soda", match: /\bbaking soda\b/i, gramsPerMl: 0.93327 },
    { name: "Honey", match: /\bhoney\b/i, gramsPerMl: 1.4371 },
    { name: "Maple syrup", match: /\bmaple syrup\b/i, gramsPerMl: 1.32 },
    { name: "Cocoa powder", match: /\bcocoa powder\b|\bcocoa\b/i, gramsPerMl: 0.35505 },
    { name: "Rolled oats", match: /\brolled oats\b|\boats\b/i, gramsPerMl: 0.38041 },
    { name: "White rice", match: /\b(?:uncooked|dry|white)?\s*rice\b/i, gramsPerMl: 0.78195 },
    { name: "Tomato paste", match: /\btomato paste\b/i, gramsPerMl: 1.1074 }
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
    "3/8": "⅜",
    "1/2": "½",
    "5/8": "⅝",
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

  function getIngredientDensities() {
    return DENSITIES.map(({ name, gramsPerMl }) => ({
      name,
      gramsPerCup: gramsPerMl * CUP_ML
    }));
  }

  function roundFraction(value, denominator) {
    const rounded = Math.round(value * denominator) / denominator;
    const whole = Math.floor(rounded + 1e-9);
    const numerator = Math.round((rounded - whole) * denominator);
    if (!numerator) return String(whole);
    const divisor = gcd(numerator, denominator);
    const fraction = `${numerator / divisor}/${denominator / divisor}`;
    const label = FRACTION_LABELS[fraction];
    if (!label) return rounded.toFixed(2).replace(/\.?0+$/, "");
    return whole ? `${whole} ${label}` : label;
  }

  function gcd(a, b) {
    return b ? gcd(b, a % b) : a;
  }

  function formatUSVolume(ml) {
    const cups = ml / CUP_ML;
    if (cups >= 0.25) {
      const amount = roundFraction(cups, 8);
      return { amount, unit: Math.round(cups * 8) / 8 <= 1 ? "cup" : "cups" };
    }
    const tablespoons = ml / VOLUME_TO_ML.tbsp;
    if (tablespoons >= 1) {
      const amount = roundFraction(tablespoons, 4);
      return { amount, unit: amount === "1" ? "tbsp" : "tbsp" };
    }
    const teaspoons = ml / VOLUME_TO_ML.tsp;
    const amount = roundFraction(teaspoons, 4);
    return { amount, unit: amount === "1" ? "tsp" : "tsp" };
  }

  function convertMeasurement(quantity, rawUnit, context, target) {
    const unit = normalizeUnit(rawUnit);
    if (!unit) return null;
    const amount = parseQuantity(quantity);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const isVolume = Object.prototype.hasOwnProperty.call(VOLUME_TO_ML, unit);
    const isWeight = Object.prototype.hasOwnProperty.call(WEIGHT_TO_GRAMS, unit);
    if (!isVolume && !isWeight) return null;

    if (target === "weight") {
      let grams;
      if (isWeight) {
        grams = amount * WEIGHT_TO_GRAMS[unit];
      } else {
        const density = densityFor(context);
        if (density === null) return null;
        grams = amount * VOLUME_TO_ML[unit] * density;
      }
      const rounded = grams < 10 ? Math.round(grams * 10) / 10 : Math.round(grams);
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
      value: Number(result.toFixed(places)),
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
      const conversion = convertMeasurement(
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
