const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const malformedRecipeJsonLd = [
  '{"@context":"https://schema.org/","@type":"Recipe","name":"Tomato Soup",',
  '"description":"Author information with an unescaped line break',
  'inside this string.","recipeIngredient":["1 cup water"],',
  '"recipeInstructions":[{"@type":"HowToStep","text":"Heat the soup."}]}'
].join("\n");

function extractRecipe(backgroundPath) {
  const source = fs.readFileSync(backgroundPath, "utf8");
  const context = {
    chrome: { action: { onClicked: { addListener() {} } } },
    document: {
      contentType: "text/html",
      title: "Tomato Soup Recipe",
      body: { innerText: "" },
      querySelectorAll: () => [{ textContent: malformedRecipeJsonLd }]
    },
    window: { location: { href: "https://example.test/tomato-soup" } }
  };
  vm.runInNewContext(source, context);
  return context.grabRecipe();
}

test("parses JSON-LD with raw newlines in strings (../background.js)", () => {
  const result = extractRecipe(path.join(__dirname, "../background.js"));
  assert.equal(result.title, "Tomato Soup");
  assert.deepEqual(Array.from(result.ingredients), ["1 cup water"]);
  assert.deepEqual(Array.from(result.instructions), ["Heat the soup."]);
});
