const assert = require("node:assert/strict");
const test = require("node:test");
const {
  convertAmount,
  convertLine,
  densityFor,
  getIngredientDensities,
  volumeToMilliliters,
  weightToGrams
} = require("../unit-conversions.js");

test("uses U.S. customary volume conversion constants", () => {
  assert.equal(volumeToMilliliters(1, "cup"), 236.5882365);
  assert.equal(volumeToMilliliters(1, "tbsp"), 14.78676478125);
  assert.equal(volumeToMilliliters(1, "tsp"), 4.92892159375);
});

test("uses standard avoirdupois weight conversion constants", () => {
  assert.equal(weightToGrams(1, "oz"), 28.349523125);
  assert.equal(weightToGrams(1, "lb"), 453.59237);
});

test("converts volume to ingredient-specific weight", () => {
  assert.equal(convertLine("1 cup all-purpose flour", "weight").text, "≈ 120 g all-purpose flour");
  assert.equal(convertLine("1 cup water", "weight").text, "≈ 237 g water");
  assert.equal(convertLine("2 tbsp butter", "weight").text, "≈ 28 g butter");
  assert.equal(convertLine("1 cup packed brown sugar", "weight").text, "≈ 213 g packed brown sugar");
  assert.equal(convertLine("1 cup granulated sugar", "weight").text, "≈ 200 g granulated sugar");
  assert.equal(convertLine("1 tbsp Diamond Crystal kosher salt", "weight").text, "≈ 8.7 g Diamond Crystal kosher salt");
  assert.equal(convertLine("1 tbsp Morton kosher salt", "weight").text, "≈ 14 g Morton kosher salt");
});

test("uses the JSON densities and includes all listed ingredients", () => {
  assert.equal(densityFor("water"), 1);
  assert.equal(densityFor("bread flour"), 0.5368);
  assert.equal(densityFor("Morton kosher salt"), 0.97384);
  assert.equal(convertLine("1 cup bread flour", "weight").text, "≈ 127 g bread flour");
  assert.equal(convertLine("1 cup buttermilk", "weight").text, "≈ 245 g buttermilk");
  assert.equal(convertLine("1 cup peanut butter", "weight").text, "≈ 258 g peanut butter");
  assert.equal(convertLine("1 cup salt", "weight").text, "≈ 288 g salt");
  assert.equal(convertLine("1 cup sea salt", "weight").text, "1 cup sea salt");
  const ingredients = getIngredientDensities();
  assert.equal(ingredients.length, 95);
  ingredients.forEach((ingredient) => {
    assert.equal(
      Math.round(densityFor(ingredient.name) * 236.5882365 * 10) / 10,
      ingredient.gramsPerCup,
      `${ingredient.name} should resolve to its JSON density`
    );
  });
});

test("parses mixed fractions and measurements inside instruction lines", () => {
  assert.equal(convertLine("1 1/2 cups water", "weight").text, "≈ 355 g water");
  assert.equal(
    convertLine("Add 1 cup water and 1 tbsp olive oil", "weight").text,
    "Add ≈ 237 g water and ≈ 14 g olive oil"
  );
});

test("converts weight back to ingredient-specific U.S. volume", () => {
  assert.equal(convertLine("120 g all-purpose flour", "volume").text, "≈ 1 cup all-purpose flour");
});

test("converts volume units without requiring density", () => {
  const result = convertAmount(1, "cup", "ml", 0, 1);
  assert.deepEqual(result, { value: 236.6, unit: "mL", approximate: false });
  assert.deepEqual(convertAmount(1, "cup", "tbsp", 0, 1), {
    value: 16,
    unit: "tbsp",
    approximate: false
  });
});

test("requires a density for manual volume-to-weight conversion", () => {
  assert.equal(convertAmount(1, "cup", "g", 0, 1), null);
  assert.deepEqual(convertAmount(1, "cup", "g", 120, 1), {
    value: 120,
    unit: "g",
    approximate: true
  });
});

test("leaves unsupported ingredients and ranged quantities unchanged", () => {
  assert.equal(convertLine("1 cup unknown powder", "weight").text, "1 cup unknown powder");
  assert.equal(convertLine("1-2 cups flour", "weight").text, "1-2 cups flour");
});

test("leaves non-measurement quantities unchanged", () => {
  assert.equal(convertLine("Bake at 350°F for 20 minutes", "weight").text, "Bake at 350°F for 20 minutes");
});

test("does not let a short name grab a different ingredient", () => {
  ["cream of tartar", "ice cream", "cream corn", "cream style corn", "rice flour", "coconut flour", "garlic salt", "red pepper"].forEach((name) => {
    assert.equal(densityFor(name), null, name);
  });
  assert.equal(convertLine("1 cup whipped cream", "weight").text, "≈ 60 g whipped cream");
  assert.notEqual(densityFor("peanut butter"), densityFor("butter"));
  assert.notEqual(densityFor("brown sugar"), densityFor("sugar"));
  assert.notEqual(densityFor("almond flour"), densityFor("flour"));
  assert.notEqual(densityFor("coconut oil"), densityFor("olive oil"));
  assert.equal(densityFor("salted butter"), densityFor("unsalted butter"));
});

test("handles sifted, loose, ounce and can-size wording", () => {
  assert.equal(convertLine("1 cup sifted flour", "weight").text, "≈ 115 g sifted flour");
  assert.equal(convertLine("1 cup flour, sifted", "weight").text, "≈ 120 g flour, sifted");
  assert.equal(convertLine("1 cup loosely packed brown sugar", "weight").text, "≈ 145 g loosely packed brown sugar");
  assert.equal(convertLine("1 cup packed brown sugar", "weight").text, "≈ 213 g packed brown sugar");
  assert.equal(convertLine("8 oz milk", "weight").text, "≈ 244 g milk");
  assert.equal(convertLine("8 oz cheddar cheese", "weight").text, "≈ 227 g cheddar cheese");
  assert.equal(convertLine("8 oz cream cheese", "weight").text, "≈ 227 g cream cheese");
  assert.equal(convertLine("14 oz can diced tomatoes", "volume").text, "14 oz can diced tomatoes");
});

test("lists clean grams per cup", () => {
  const perCup = Object.fromEntries(getIngredientDensities().map((item) => [item.name, item.gramsPerCup]));
  assert.equal(perCup["All-purpose flour"], 120);
  assert.equal(perCup["Granulated sugar"], 200);
});

test("rounds manual results correctly and leaves grams as written", () => {
  assert.equal(convertAmount(1.005, "g", "g", 0, 2).value, 1.01);
  assert.equal(convertLine("1/2 cup butter", "weight").text, "≈ 113 g butter");
  assert.equal(convertLine("200 g all-purpose flour", "weight").text, "200 g all-purpose flour");
});

test("keeps cups and spoons as written in US volume", () => {
  ["1/3 cup sugar", "2/3 cup sugar", "1/8 tsp salt", "1/16 tsp cayenne pepper", "4 tsp sugar"].forEach((line) => {
    assert.equal(convertLine(line, "volume").text, line);
  });
});

test("rounds weights to amounts a cook can measure", () => {
  assert.equal(convertLine("40 g all-purpose flour", "volume").text, "≈ ⅓ cup all-purpose flour");
  assert.equal(convertLine("200 g all-purpose flour", "volume").text, "≈ 1 ⅔ cups all-purpose flour");
  assert.equal(convertLine("12.5 g sugar", "volume").text, "≈ 1 tbsp sugar");
  assert.equal(convertLine("50 g sugar", "volume").text, "≈ ¼ cup sugar");
  assert.equal(convertLine("0.75 g salt", "volume").text, "≈ ⅛ tsp salt");
  assert.equal(convertLine("0.1 g salt", "volume").text, "0.1 g salt");
});

test("leaves worded ranges unchanged", () => {
  assert.equal(convertLine("1 to 2 tbsp sugar", "weight").text, "1 to 2 tbsp sugar");
});
