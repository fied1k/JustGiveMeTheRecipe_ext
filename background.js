function saveExtractedRecipe(data) {
  var rid = "recipe_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  return chrome.storage.local.get(null).then(function (all) {
    var keysToRemove = ["pendingRecipe"];
    var recipeKeys = Object.keys(all || {})
      .filter(function (k) { return k.indexOf("recipe_") === 0; })
      .sort();
    while (recipeKeys.length >= 5) {
      keysToRemove.push(recipeKeys.shift());
    }
    return chrome.storage.local.remove(keysToRemove);
  }).then(function () {
    var payload = {};
    payload[rid] = data;
    payload.lastRecipeId = rid;
    return chrome.storage.local.set(payload);
  }).then(function () {
    return rid;
  });
}

chrome.action.onClicked.addListener(function (tab) {
  var baseOutUrl = chrome.runtime.getURL("workspace.html");
  var id = tab && typeof tab.id === "number" ? tab.id : null;
  var pageUrl = tab && typeof tab.url === "string" ? tab.url : "";
  var looksLikePdf = /\.pdf(?:[?#]|$)/i.test(pageUrl);

  if (!id || !pageUrl || pageUrl.indexOf("http") !== 0) {
    chrome.storage.local.remove("pendingRecipe").then(function () {
      if (looksLikePdf) {
        return saveExtractedRecipe({
          title: (tab && tab.title) || "PDF Recipe",
          sourceUrl: pageUrl,
          isPdf: true,
          rawFallback: ""
        }).then(function (rid) {
          chrome.tabs.create({ url: baseOutUrl + "?rid=" + encodeURIComponent(rid) });
        });
      }
      chrome.tabs.create({ url: baseOutUrl });
    });
    return;
  }

  var fallback = {
    title: (tab && tab.title) || "Untitled Recipe",
    sourceUrl: pageUrl,
    isPdf: looksLikePdf,
    rawFallback: ""
  };

  chrome.scripting
    .executeScript({ target: { tabId: id }, func: grabRecipe })
    .then(function (res) {
      var data = res && res[0] && res[0].result ? res[0].result : fallback;
      return saveExtractedRecipe(data);
    })
    .catch(function () {
      return saveExtractedRecipe(fallback);
    })
    .then(function (rid) {
      chrome.tabs.create({ url: baseOutUrl + "?rid=" + encodeURIComponent(rid) });
    });
});

function grabRecipe() {
  if (document.contentType === "application/pdf" || /\.pdf(?:[?#]|$)/i.test(window.location.href)) {
    return {
      title: (document.title || "PDF Recipe").replace(/\.pdf$/i, "").trim(),
      sourceUrl: window.location.href,
      isPdf: true,
      rawFallback: ""
    };
  }

  function decodeEntities(str) {
    if (!str || str.indexOf("&") === -1) return str;
    try {
      var doc = new DOMParser().parseFromString(str, "text/html");
      return (doc.documentElement && doc.documentElement.textContent) || str;
    } catch (e) {
      return str;
    }
  }

  function cleanText(val) {
    if (val === null || val === undefined) return "";
    var stripped = String(val)
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
      .replace(/<[^>]+>/g, " ");
    return decodeEntities(stripped).replace(/\s+/g, " ").trim();
  }

  function escapeControlCharsInStrings(raw) {
    var output = "";
    var inString = false;
    var escaped = false;
    var controlEscapes = {
      "\b": "\\b",
      "\f": "\\f",
      "\n": "\\n",
      "\r": "\\r",
      "\t": "\\t"
    };

    for (var i = 0; i < raw.length; i++) {
      var character = raw.charAt(i);
      if (inString && escaped) {
        output += character;
        escaped = false;
      } else if (inString && character === "\\") {
        output += character;
        escaped = true;
      } else if (character === '"') {
        output += character;
        inString = !inString;
      } else if (inString && character.charCodeAt(0) < 0x20) {
        output += controlEscapes[character] ||
          "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0");
      } else {
        output += character;
      }
    }

    return output;
  }

  function isRecipeType(t) {
    if (!t) return false;
    if (Array.isArray(t)) {
      for (var i = 0; i < t.length; i++) {
        if (isRecipeType(t[i])) return true;
      }
      return false;
    }
    return typeof t === "string" && /(?:^|[/:])Recipe$/i.test(t.trim());
  }

  function findJsonLdRecipe() {
    var scripts = Array.prototype.slice.call(
      document.querySelectorAll('script[type*="ld+json"]')
    );

    function walk(node, depth) {
      if (!node || typeof node !== "object" || depth > 12) return null;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) {
          var hit = walk(node[i], depth + 1);
          if (hit) return hit;
        }
        return null;
      }
      if (isRecipeType(node["@type"])) {
        return node;
      }
      var priorityKeys = ["@graph", "mainEntity", "mainEntityOfPage", "hasPart", "itemListElement", "about"];
      for (var p = 0; p < priorityKeys.length; p++) {
        var pk = priorityKeys[p];
        if (node[pk]) {
          var pHit = walk(node[pk], depth + 1);
          if (pHit) return pHit;
        }
      }
      var keys = Object.keys(node);
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        if (key === "@context" || key === "@type" || priorityKeys.indexOf(key) !== -1) continue;
        var val = node[key];
        if (val && typeof val === "object") {
          var kHit = walk(val, depth + 1);
          if (kHit) return kHit;
        }
      }
      return null;
    }

    for (var i = 0; i < scripts.length; i++) {
      var raw = (scripts[i].textContent || "").trim();
      if (!raw) continue;
      try {
        var parsed = JSON.parse(escapeControlCharsInStrings(raw));
        var found = walk(parsed, 0);
        if (found) return found;
      } catch (e) {}
    }
    return null;
  }

  function extractFromJsonLd(found) {
    var steps = [];
    function addSteps(raw) {
      if (!raw) return;
      if (typeof raw === "string") {
        var lines = String(raw)
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/(p|li|div)>/gi, "\n")
          .split(/\r?\n/);
        for (var l = 0; l < lines.length; l++) {
          var clean = cleanText(lines[l]);
          if (clean) steps.push(clean);
        }
      } else if (Array.isArray(raw)) {
        for (var j = 0; j < raw.length; j++) addSteps(raw[j]);
      } else if (typeof raw === "object") {
        if (raw.name && raw.itemListElement) {
          var secName = cleanText(raw.name);
          if (secName) steps.push("**" + secName + "**");
          addSteps(raw.itemListElement);
        } else if (raw.text) {
          addSteps(raw.text);
        } else if (raw.itemListElement) {
          addSteps(raw.itemListElement);
        } else if (raw.name) {
          var stepName = cleanText(raw.name);
          if (stepName) steps.push(stepName);
        }
      }
    }

    addSteps(found.recipeInstructions);

    var rawYield = Array.isArray(found.recipeYield) ? found.recipeYield[0] : (found.recipeYield || "");
    var rawIng = found.recipeIngredient || found.ingredients;
    var ings = Array.isArray(rawIng)
      ? rawIng.map(function (item) { return cleanText(item); }).filter(Boolean)
      : typeof rawIng === "string"
        ? rawIng.split(/\r?\n/).map(cleanText).filter(Boolean)
        : [];

    return {
      title: cleanText(found.name || document.title) || "Untitled Recipe",
      sourceUrl: window.location.href,
      prepTime: cleanText(found.prepTime || ""),
      cookTime: cleanText(found.cookTime || ""),
      totalTime: cleanText(found.totalTime || ""),
      yield: cleanText(rawYield),
      ingredients: ings,
      instructions: steps,
      nutrition: ""
    };
  }

  function extractFromMicrodata() {
    var root = document.querySelector('[itemtype*="schema.org/Recipe"], [itemtype$="/Recipe"]');
    if (!root) return null;

    function readPropValue(el, isTime) {
      if (!el) return "";
      var attr = el.getAttribute("content") || (isTime ? el.getAttribute("datetime") : "");
      return cleanText(attr || el.textContent || "");
    }

    function firstProp(propNames, isTime) {
      for (var i = 0; i < propNames.length; i++) {
        var el = root.querySelector('[itemprop="' + propNames[i] + '"]');
        if (el) {
          var val = readPropValue(el, isTime);
          if (val) return val;
        }
      }
      return "";
    }

    var ingNodes = Array.prototype.slice.call(
      root.querySelectorAll('[itemprop="recipeIngredient"], [itemprop="ingredients"]')
    );
    var ings = ingNodes.map(function (el) { return readPropValue(el, false); }).filter(Boolean);

    var steps = [];
    var instNodes = Array.prototype.slice.call(root.querySelectorAll('[itemprop="recipeInstructions"]'));
    for (var i = 0; i < instNodes.length; i++) {
      var node = instNodes[i];
      var subSteps = Array.prototype.slice.call(
        node.querySelectorAll('[itemtype*="HowToStep"], [itemprop="step"], [itemprop="itemListElement"]')
      );
      if (subSteps.length > 0) {
        subSteps.forEach(function (s) {
          var textEl = s.querySelector('[itemprop="text"]') || s;
          var val = readPropValue(textEl, false);
          if (val) steps.push(val);
        });
      } else {
        var listItems = Array.prototype.slice.call(node.querySelectorAll("li, p"));
        if (listItems.length > 1) {
          listItems.forEach(function (li) {
            var val = cleanText(li.textContent);
            if (val) steps.push(val);
          });
        } else {
          var rawLines = (node.innerText || node.textContent || "").split(/\r?\n/);
          rawLines.forEach(function (line) {
            var val = cleanText(line);
            if (val) steps.push(val);
          });
        }
      }
    }

    if (!ings.length && !steps.length) return null;

    return {
      title: firstProp(["name"], false) || cleanText(document.title) || "Untitled Recipe",
      sourceUrl: window.location.href,
      prepTime: firstProp(["prepTime"], true),
      cookTime: firstProp(["cookTime"], true),
      totalTime: firstProp(["totalTime"], true),
      yield: firstProp(["recipeYield", "yield"], false),
      ingredients: ings,
      instructions: steps,
      nutrition: ""
    };
  }

  var jsonLd = findJsonLdRecipe();
  if (jsonLd) {
    return extractFromJsonLd(jsonLd);
  }

  var micro = extractFromMicrodata();
  if (micro) {
    return micro;
  }

  return {
    title: cleanText(document.title) || "Untitled Recipe",
    sourceUrl: window.location.href,
    rawFallback: (document.body && document.body.innerText ? document.body.innerText : "").slice(0, 12000)
  };
}
