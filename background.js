chrome.action.onClicked.addListener(function (tab) {
  var outUrl = chrome.runtime.getURL("workspace.html");
  var id = tab && typeof tab.id === "number" ? tab.id : null;
  var pageUrl = tab && typeof tab.url === "string" ? tab.url : "";

  if (!id || !pageUrl || pageUrl.indexOf("http") !== 0) {
    chrome.tabs.create({ url: outUrl });
    return;
  }

  var fallback = {
    title: (tab && tab.title) || "Untitled Recipe",
    sourceUrl: pageUrl,
    rawFallback: ""
  };

  chrome.scripting
    .executeScript({ target: { tabId: id }, func: grabRecipe })
    .then(function (res) {
      var data = res && res[0] && res[0].result ? res[0].result : fallback;
      return chrome.storage.local.set({ pendingRecipe: data });
    })
    .catch(function () {
      return chrome.storage.local.set({ pendingRecipe: fallback });
    })
    .then(function () {
      chrome.tabs.create({ url: outUrl });
    });
});

function grabRecipe() {
  var scripts = Array.prototype.slice.call(
    document.querySelectorAll('script[type="application/ld+json"]')
  );
  var found = null;

  function walk(node) {
    if (!node || typeof node !== "object") return null;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) {
        var hit = walk(node[i]);
        if (hit) return hit;
      }
      return null;
    }
    var t = node["@type"];
    if (t === "Recipe" || (Array.isArray(t) && t.indexOf("Recipe") !== -1)) {
      return node;
    }
    return node["@graph"] ? walk(node["@graph"]) : null;
  }

  for (var i = 0; i < scripts.length; i++) {
    try {
      found = walk(JSON.parse(scripts[i].textContent));
      if (found) break;
    } catch (e) {}
  }

  if (!found) {
    return {
      title: document.title || "Untitled Recipe",
      sourceUrl: window.location.href,
      rawFallback: (document.body && document.body.innerText ? document.body.innerText : "").slice(0, 12000)
    };
  }

  var steps = [];
  function addSteps(raw) {
    if (!raw) return;
    if (typeof raw === "string") {
      var clean = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (clean) steps.push(clean);
    } else if (Array.isArray(raw)) {
      for (var j = 0; j < raw.length; j++) addSteps(raw[j]);
    } else if (typeof raw === "object") {
      if (raw.name && raw.itemListElement) {
        steps.push("**" + raw.name.replace(/<[^>]+>/g, " ").trim() + "**");
        addSteps(raw.itemListElement);
      } else if (raw.text) {
        var txt = raw.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (txt) steps.push(txt);
      } else if (raw.itemListElement) {
        addSteps(raw.itemListElement);
      }
    }
  }

  addSteps(found.recipeInstructions);

  var yld = Array.isArray(found.recipeYield) ? found.recipeYield[0] : (found.recipeYield || "");
  var ings = Array.isArray(found.recipeIngredient)
    ? found.recipeIngredient.map(function (item) {
        return String(item).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      }).filter(Boolean)
    : [];

  return {
    title: String(found.name || document.title || "Untitled Recipe").trim(),
    sourceUrl: window.location.href,
    prepTime: found.prepTime || "",
    cookTime: found.cookTime || "",
    totalTime: found.totalTime || "",
    yield: String(yld),
    ingredients: ings,
    instructions: steps,
    nutrition: ""
  };
}