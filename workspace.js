const el = (id) => document.getElementById(id);

const FORMAT_CONFIG = {
  "size-letter": {
    label: '8x11 Page (8.5" x 11")',
    maxFs: 20,
    minFs: 9.5,
    hardMinFs: 7.5,
    maxHeight: 1052,
    pageCss: "@media print { @page { size: letter portrait; margin: 0.25in 0.3in; } }"
  },
  // Index cards are landscape at true size. Text size is fixed too: a recipe that
  // runs over continues on another full-size card instead of shrinking.
  "size-3x5": {
    label: '3x5 Index Card (5" x 3")',
    width: "5in",
    cardFs: 12,
    pageCss: "@media print { @page { size: 5in 3in; margin: 0; } }"
  },
  "size-4x6": {
    label: '4x6 Index Card (6" x 4")',
    width: "6in",
    cardFs: 12,
    pageCss: "@media print { @page { size: 6in 4in; margin: 0; } }"
  },
  "size-5x7": {
    label: '5x7 Card (7" x 5")',
    width: "7in",
    cardFs: 14,
    pageCss: "@media print { @page { size: 7in 5in; margin: 0; } }"
  },
  "size-phone": {
    label: "Phone Cook View (390px)",
    maxFs: 16,
    minFs: 16,
    pageCss: "@media print { @page { size: auto; margin: 0.25in; } }"
  }
};

const BUNDLED_FONT_FAMILIES = {
  "font-opendyslexic": "OpenDyslexic",
  "font-atkinson": "Atkinson Hyperlegible",
  "font-lexend": "Lexend"
};

const UNIT_MODES = [
  { value: "original", label: "As Written" },
  { value: "weight", label: "Weight (g)" },
  { value: "volume", label: "Volume (US)" }
];

let currentRenderSeq = 0;
let debounceTimer = null;
let savedRecipes = [];
let currentSavedRecipeId = null;
let currentUnitMode = "original";

function setRecipeBoxStatus(message, isError) {
  const status = el("recipeBoxStatus");
  status.textContent = message;
  status.classList.toggle("has-error", Boolean(isError));
}

function updateSavedRecipeActions() {
  const hasSelection = savedRecipes.some((recipe) => recipe.id === el("savedRecipeSelect").value);
  el("renameSavedRecipeBtn").disabled = !hasSelection;
  el("removeSavedRecipeBtn").disabled = !hasSelection;
}

function setUnitMode(mode, shouldRender) {
  const selectedMode = UNIT_MODES.find((option) => option.value === mode) || UNIT_MODES[0];
  currentUnitMode = selectedMode.value;
  el("measurementModeSelect").value = selectedMode.value;
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.mode === selectedMode.value));
  });
  el("unitConversionNote").textContent = selectedMode.value === "original"
    ? "Unrecognized units and ingredients stay as written."
    : "Volume-to-weight conversions use ingredient-specific estimates; unsupported lines stay as written.";
  if (shouldRender) renderAndFit();
}

function renderSavedRecipes() {
  const select = el("savedRecipeSelect");
  const selectedId = select.value;
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = savedRecipes.length
    ? "Open a saved recipe..."
    : "No saved recipes yet";
  select.appendChild(placeholder);
  savedRecipes.forEach((recipe) => {
    const option = document.createElement("option");
    option.value = recipe.id;
    option.textContent = recipe.title || "Untitled Recipe";
    select.appendChild(option);
  });
  if (savedRecipes.some((recipe) => recipe.id === selectedId)) {
    select.value = selectedId;
  }
  updateSavedRecipeActions();
}

function readSavedRecipes() {
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get("savedRecipes", (result) => {
      if (chrome.runtime.lastError) {
        setRecipeBoxStatus(chrome.runtime.lastError.message, true);
        return;
      }
      savedRecipes = Array.isArray(result.savedRecipes) ? result.savedRecipes : [];
      renderSavedRecipes();
    });
    return;
  }
  try {
    const stored = localStorage.getItem("jgmtr_savedRecipes");
    savedRecipes = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(savedRecipes)) savedRecipes = [];
    renderSavedRecipes();
  } catch (error) {
    setRecipeBoxStatus("Could not read saved recipes from this browser.", true);
  }
}

function writeSavedRecipes(onSaved) {
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ savedRecipes }, () => {
      if (chrome.runtime.lastError) {
        setRecipeBoxStatus(chrome.runtime.lastError.message, true);
        return;
      }
      onSaved();
    });
    return;
  }
  try {
    localStorage.setItem("jgmtr_savedRecipes", JSON.stringify(savedRecipes));
    onSaved();
  } catch (error) {
    setRecipeBoxStatus("Could not update the Virtual Recipe Box in this browser.", true);
  }
}

// Apply a change to the latest stored list, not this tab's copy. Another
// workspace tab may have saved, renamed or removed recipes since this tab
// last read them, and writing back an old copy would erase that work.
function updateSavedRecipes(mutate, onSaved) {
  const apply = (latest) => {
    savedRecipes = mutate(latest);
    writeSavedRecipes(onSaved);
  };
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get("savedRecipes", (result) => {
      if (chrome.runtime.lastError) {
        setRecipeBoxStatus(chrome.runtime.lastError.message, true);
        return;
      }
      apply(Array.isArray(result.savedRecipes) ? result.savedRecipes : []);
    });
    return;
  }
  let latest = [];
  try {
    const stored = localStorage.getItem("jgmtr_savedRecipes");
    latest = stored ? JSON.parse(stored) : [];
  } catch (error) {
    latest = [];
  }
  apply(Array.isArray(latest) ? latest : []);
}

function saveCurrentRecipe() {
  const current = getRecipeData();
  const existingId = savedRecipes.some((saved) => saved.id === currentSavedRecipeId)
    ? currentSavedRecipeId
    : null;
  const normalizedTitle = current.title.trim().replace(/\s+/g, " ").toLowerCase();
  const duplicate = savedRecipes.find((saved) =>
    saved.id !== existingId &&
    String(saved.title || "").trim().replace(/\s+/g, " ").toLowerCase() === normalizedTitle
  );
  if (duplicate && !window.confirm(
    `A saved recipe titled "${duplicate.title}" already exists. Save another copy anyway?`
  )) {
    return;
  }
  const recipe = {
    id: existingId || `saved_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: current.title,
    times: current.times,
    yieldText: current.yieldText,
    ingredients: current.ingredients,
    steps: current.steps,
    notes: current.notes,
    rawPaste: el("rawPaste").value
  };
  updateSavedRecipes((list) => {
    const index = existingId ? list.findIndex((saved) => saved.id === existingId) : -1;
    if (index >= 0) {
      list[index] = recipe;
    } else {
      list.unshift(recipe);
    }
    return list;
  }, () => {
    currentSavedRecipeId = recipe.id;
    renderSavedRecipes();
    el("savedRecipeSelect").value = recipe.id;
    updateSavedRecipeActions();
    setRecipeBoxStatus("Saved in Virtual Recipe Box.", false);
  });
}

function renameSelectedSavedRecipe() {
  const recipe = savedRecipes.find((saved) => saved.id === el("savedRecipeSelect").value);
  if (!recipe) return;
  const title = window.prompt("Enter a new name for this saved recipe:", recipe.title || "");
  if (title === null) return;
  const newTitle = title.trim();
  if (!newTitle) {
    setRecipeBoxStatus("A saved recipe name cannot be empty.", true);
    return;
  }
  const normalizedTitle = newTitle.replace(/\s+/g, " ").toLowerCase();
  const duplicate = savedRecipes.find((saved) =>
    saved.id !== recipe.id &&
    String(saved.title || "").trim().replace(/\s+/g, " ").toLowerCase() === normalizedTitle
  );
  if (duplicate && !window.confirm(
    `Another saved recipe is already titled "${duplicate.title}". Rename this recipe anyway?`
  )) {
    return;
  }

  updateSavedRecipes((list) => {
    const stored = list.find((saved) => saved.id === recipe.id);
    if (stored) stored.title = newTitle;
    return list;
  }, () => {
    renderSavedRecipes();
    el("savedRecipeSelect").value = recipe.id;
    updateSavedRecipeActions();
    if (currentSavedRecipeId === recipe.id) {
      el("inTitle").value = newTitle;
      renderAndFit();
      persistLastWorkspaceRecipe();
    }
    setRecipeBoxStatus("Saved recipe renamed.", false);
  });
}

function removeSelectedSavedRecipe() {
  const recipe = savedRecipes.find((saved) => saved.id === el("savedRecipeSelect").value);
  if (!recipe || !window.confirm(`Remove "${recipe.title}" from the Virtual Recipe Box?`)) return;
  if (currentSavedRecipeId === recipe.id) currentSavedRecipeId = null;
  updateSavedRecipes((list) => list.filter((saved) => saved.id !== recipe.id), () => {
    renderSavedRecipes();
    setRecipeBoxStatus(`Removed "${recipe.title}" from the Virtual Recipe Box.`, false);
  });
}

function decodeEntities(str) {
  if (!str || typeof str !== "string" || str.indexOf("&") === -1) return str || "";
  try {
    const doc = new DOMParser().parseFromString(str, "text/html");
    return (doc.documentElement && doc.documentElement.textContent) || str;
  } catch (e) {
    return str;
  }
}

function formatTotalSeconds(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "";
  const roundedSecs = Math.round(totalSeconds);
  if (roundedSecs < 60) return `${roundedSecs} sec`;

  const totalMins = Math.round(roundedSecs / 60);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "hr" : "hrs"}`);
  if (mins > 0) parts.push(`${mins} min`);
  return parts.join(" ");
}

function formatDuration(raw) {
  if (!raw) return "";
  const cleaned = decodeEntities(String(raw)).trim();
  const secOnly = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)$/i);
  if (secOnly) {
    return formatTotalSeconds(parseFloat(secOnly[1]));
  }
  const m = cleaned.match(
    /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i
  );
  if (!m || cleaned.toUpperCase() === "P" || cleaned.toUpperCase() === "PT") {
    return cleaned;
  }
  const days = m[1] ? parseFloat(m[1]) : 0;
  const hours = m[2] ? parseFloat(m[2]) : 0;
  const mins = m[3] ? parseFloat(m[3]) : 0;
  const secs = m[4] ? parseFloat(m[4]) : 0;

  return formatTotalSeconds(days * 86400 + hours * 3600 + mins * 60 + secs);
}

function updatePrintPageRule(fmt) {
  const styleEl = el("dynamicPageStyle");
  const cfg = FORMAT_CONFIG[fmt] || FORMAT_CONFIG["size-letter"];
  if (styleEl && styleEl.textContent !== cfg.pageCss) {
    styleEl.textContent = cfg.pageCss;
  }
}

function getFontLoadPromise(fontClass) {
  const family = BUNDLED_FONT_FAMILIES[fontClass];
  if (!family || !document.fonts || typeof document.fonts.load !== "function") {
    return null;
  }
  const specRegular = `400 16px "${family}"`;
  const specBold = `700 16px "${family}"`;
  if (document.fonts.check(specRegular) && document.fonts.check(specBold)) {
    return null;
  }
  return Promise.all([
    document.fonts.load(specRegular),
    document.fonts.load(specBold)
  ]).catch(() => {});
}

function findBestFontSize(minFs, maxFs, fitsFn) {
  let lo = Math.round(minFs * 2);
  let hi = Math.round(maxFs * 2);
  if (hi < lo) return null;
  if (fitsFn(hi / 2)) return hi / 2;
  hi -= 1;
  let best = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (fitsFn(mid / 2)) {
      best = mid / 2;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

function getRecipeData() {
  return {
    title: decodeEntities(el("inTitle").value).trim() || "Untitled Recipe",
    times: decodeEntities(el("inTimes").value).trim(),
    yieldText: decodeEntities(el("inYield").value).trim(),
    ingredients: el("inIngredients").value
      .split("\n")
      .map((l) => decodeEntities(l).trim().replace(/^[-•*▪▫]\s*/, ""))
      .filter(Boolean),
    steps: el("inSteps").value
      .split("\n")
      .map((l) => decodeEntities(l).trim())
      .filter(Boolean),
    notes: decodeEntities(el("inNotes").value).trim()
  };
}

// Subheads are <li> elements too, so the browser would count them as steps.
// Numbered steps get an explicit value so the count skips subheads.
function makeStepElement(line, stepNumber) {
  const li = document.createElement("li");
  if (line.startsWith("**") && line.endsWith("**") && line.length > 4) {
    li.className = "step-subhead";
    li.textContent = line.slice(2, -2).trim();
  } else {
    li.value = stepNumber;
    li.textContent = line.replace(/^\d+[.)]\s*/, "");
  }
  return li;
}

function createCardShell(fmt, theme, font, title, metaText, isSingleCol) {
  const card = document.createElement("div");
  card.className = `card ${fmt} ${theme} ${font}`;

  const header = document.createElement("div");
  header.className = "card-header";

  const titleWrap = document.createElement("div");
  titleWrap.className = "card-title-wrap";

  const h1 = document.createElement("h1");
  h1.className = "card-title";
  h1.textContent = title;
  titleWrap.appendChild(h1);

  if (metaText) {
    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.textContent = metaText;
    titleWrap.appendChild(meta);
  }

  const badge = document.createElement("div");
  badge.className = "card-page-badge";
  header.appendChild(titleWrap);
  header.appendChild(badge);
  card.appendChild(header);

  const body = document.createElement("div");
  body.className = isSingleCol ? "card-body single-col" : "card-body";
  card.appendChild(body);

  return { card, body, badge };
}

function addSection(parent, headingText, listTag, className, startNum) {
  const col = document.createElement("div");
  const h3 = document.createElement("h3");
  h3.className = "section-label";
  h3.textContent = headingText;
  col.appendChild(h3);

  const list = document.createElement(listTag);
  list.className = className;
  if (listTag === "ol" && startNum && startNum > 1) {
    list.setAttribute("start", String(startNum));
  }
  col.appendChild(list);
  parent.appendChild(col);
  return { col, list };
}

function applyTypography(card, sizePx, fmt) {
  card.style.setProperty("--base-fs", `${sizePx}px`);
  if (fmt === "size-letter") {
    const lineH = sizePx >= 14.5 ? 1.44 : sizePx >= 12 ? 1.36 : 1.24;
    const gap = sizePx >= 14.5 ? 6 : sizePx >= 12 ? 4 : 2;
    card.style.setProperty("--line-h", String(lineH));
    card.style.setProperty("--item-gap", `${gap}px`);
  }
}

function buildMetaString(data) {
  const metaParts = [];
  if (data.times) metaParts.push(data.times);
  if (data.yieldText) metaParts.push(`Yield: ${data.yieldText}`);
  return metaParts.join("  |  ");
}

function buildFullSingleCard(data, fmt, theme, font) {
  const metaStr = buildMetaString(data);
  const { card, body } = createCardShell(fmt, theme, font, data.title, metaStr, fmt === "size-phone");

  if (data.ingredients.length > 0 || data.steps.length === 0) {
    const ingSec = addSection(body, "Ingredients", "ul", "ing-list");
    data.ingredients.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      ingSec.list.appendChild(li);
    });
  } else {
    body.classList.add("single-col");
  }

  if (data.steps.length > 0) {
    const stepSec = addSection(body, "Instructions", "ol", "step-list", 1);
    let stepNumber = 1;
    data.steps.forEach((line) => {
      const isSubhead = line.startsWith("**") && line.endsWith("**") && line.length > 4;
      stepSec.list.appendChild(makeStepElement(line, stepNumber));
      if (!isSubhead) stepNumber++;
    });
  } else {
    body.classList.add("single-col");
  }

  if (data.notes) {
    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.textContent = data.notes;
    card.appendChild(footer);
  }

  return card;
}

function cardOverflows(card) {
  return card.scrollHeight > card.clientHeight + 1;
}

// Longest start of the item's text that still fits on the card, cut at a space when possible.
function fitTextPrefix(li, text, fits) {
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    li.textContent = text.slice(0, mid);
    if (fits()) lo = mid;
    else hi = mid - 1;
  }
  if (lo === text.length) return lo;
  const lastSpace = text.lastIndexOf(" ", lo);
  return lastSpace > 0 ? lastSpace : lo;
}

function buildIndexCards(data, fmt, theme, font) {
  const container = el("cardContainer");
  container.replaceChildren();
  const metaStr = buildMetaString(data);
  const cards = [];

  function spawnCard(singleCol) {
    const isFirst = cards.length === 0;
    const title = isFirst ? data.title : `${data.title} (cont.)`;
    const shell = createCardShell(fmt, theme, font, title, isFirst ? metaStr : "", singleCol);
    if (!isFirst) shell.card.classList.add("is-continued");
    // Reserve room for the page badge while fitting; the real text is set at the end.
    shell.badge.textContent = "Card 10 of 10";
    container.appendChild(shell.card);
    cards.push(shell);
    return shell;
  }

  // Flow items through the cards from the first one, adding full-size cards as needed.
  function placeItems(items, heading, listTag, className, newCardSingleCol, startAt) {
    let index = startAt;
    let shell = cards[index] || spawnCard(newCardSingleCol);
    let section = addSection(shell.body, heading, listTag, className);
    let isContinued = false;
    let cardIsFresh = shell.body.children.length === 1 && index > 0;

    const nextCard = () => {
      if (section.list.children.length === 0) section.col.remove();
      else isContinued = true;
      index += 1;
      shell = cards[index] || spawnCard(newCardSingleCol);
      section = addSection(
        shell.body, isContinued ? `${heading} (cont.)` : heading, listTag, className
      );
      cardIsFresh = shell.body.children.length === 1;
    };
    const fits = () => !cardOverflows(shell.card);

    items.forEach((li) => {
      section.list.appendChild(li);
      while (!fits()) {
        const previous = li.previousElementSibling;
        const isSubhead = (node) => Boolean(node) && node.classList.contains("step-subhead");
        const hasEarlierItem = previous && !(isSubhead(previous) && !previous.previousElementSibling);

        if (hasEarlierItem) {
          // Move the whole item on, together with a subhead that would be left behind.
          li.remove();
          if (isSubhead(previous)) previous.remove();
          nextCard();
          if (isSubhead(previous)) section.list.appendChild(previous);
          section.list.appendChild(li);
          continue;
        }

        // The item alone is too long for this card, so split its text across cards.
        const text = li.textContent;
        let cut = fitTextPrefix(li, text, fits);
        if (cut === 0 && !cardIsFresh) {
          li.textContent = text;
          const moved = Array.from(section.list.children);
          moved.forEach((node) => node.remove());
          nextCard();
          moved.forEach((node) => section.list.appendChild(node));
          continue;
        }
        cut = Math.max(cut, 1);
        li.textContent = text.slice(0, cut).trim();
        const rest = document.createElement("li");
        rest.className = isSubhead(li) ? "step-subhead" : "item-cont";
        rest.textContent = text.slice(cut).trim();
        if (!rest.textContent) break;
        nextCard();
        section.list.appendChild(rest);
        li = rest;
      }
    });
  }

  const hasSteps = data.steps.length > 0;
  const hasIngredients = data.ingredients.length > 0;
  spawnCard(!(hasSteps && hasIngredients));

  if (hasIngredients) {
    const items = data.ingredients.map((line) => {
      const li = document.createElement("li");
      li.textContent = line;
      return li;
    });
    placeItems(items, "Ingredients", "ul", "ing-list", !hasSteps, 0);
  }

  if (hasSteps) {
    let stepNumber = 1;
    const items = data.steps.map((line) => {
      const li = makeStepElement(line, stepNumber);
      if (!li.classList.contains("step-subhead")) stepNumber += 1;
      return li;
    });
    placeItems(items, "Instructions", "ol", "step-list", true, 0);
  }

  // A card left with one section uses its full width.
  cards.forEach((shell) => {
    if (shell.body.children.length < 2) shell.body.classList.add("single-col");
  });

  if (data.notes) {
    const last = cards[cards.length - 1];
    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.textContent = data.notes;
    last.card.appendChild(footer);
    if (cardOverflows(last.card)) {
      footer.remove();
      const li = document.createElement("li");
      li.textContent = data.notes;
      placeItems([li], "Notes & Nutrition", "ul", "ing-list", true, cards.length);
    }
  }

  cards.forEach((shell, idx) => {
    shell.badge.textContent = cards.length > 1 ? `Card ${idx + 1} of ${cards.length}` : "";
  });
  return cards.length;
}

function setReadout(text, isWarning) {
  const bar = el("sizeReadout");
  bar.textContent = text;
  bar.classList.toggle("has-warning", Boolean(isWarning));
}

function performRenderAndFit() {
  const fmt = el("formatSelect").value;
  const theme = el("themeSelect").value;
  const font = el("fontSelect").value;
  const cfg = FORMAT_CONFIG[fmt] || FORMAT_CONFIG["size-letter"];
  const data = getRecipeData();
  const unitMode = currentUnitMode;
  if (unitMode === "weight" || unitMode === "volume") {
    data.ingredients = data.ingredients.map((line) => window.JGMTRUnitConverter.convertLine(line, unitMode).text);
    data.steps = data.steps.map((line) => window.JGMTRUnitConverter.convertLine(line, unitMode).text);
  }
  const container = el("cardContainer");
  const sandbox = el("measureSandbox") || container;
  const previewWidths = {
    "size-letter": "8.5in",
    "size-phone": "840px"
  };
  el("previewToolbar").style.width = `min(100%, ${cfg.width || previewWidths[fmt] || previewWidths["size-letter"]})`;

  updatePrintPageRule(fmt);

  if (fmt === "size-phone") {
    const card = buildFullSingleCard(data, fmt, theme, font);
    applyTypography(card, 16, fmt);
    container.replaceChildren(card);
    setReadout(`Format: ${cfg.label}  |  Font: 16px`, false);
    return;
  }

  if (fmt === "size-letter") {
    const card = buildFullSingleCard(data, fmt, theme, font);
    sandbox.replaceChildren(card);
    card.style.minHeight = "0";

    let chosenSize = findBestFontSize(cfg.minFs, cfg.maxFs, (s) => {
      applyTypography(card, s, fmt);
      return card.scrollHeight <= cfg.maxHeight;
    });

    let multiPage = false;
    if (chosenSize === null) {
      chosenSize = findBestFontSize(cfg.hardMinFs, cfg.minFs - 0.5, (s) => {
        applyTypography(card, s, fmt);
        return card.scrollHeight <= cfg.maxHeight;
      });
      if (chosenSize === null) {
        chosenSize = cfg.hardMinFs;
        multiPage = true;
      }
    }

    applyTypography(card, chosenSize, fmt);
    card.style.minHeight = "11in";
    container.replaceChildren(card);
    sandbox.innerHTML = "";

    const pageLabel = multiPage ? "Multi-Page (Long Recipe)" : "1 Page";
    setReadout(`Format: ${cfg.label}  |  ${pageLabel}  |  Font: ${chosenSize}px`, multiPage);
    return;
  }

  const totalCards = buildIndexCards(data, fmt, theme, font);
  const cardLabel = totalCards === 1 ? "1 Card" : `${totalCards} Cards`;
  setReadout(`Format: ${cfg.label}  |  ${cardLabel}  |  Font: ${cfg.cardFs}px`, false);
}

function renderAndFit() {
  updateControlLabels();
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  const seq = ++currentRenderSeq;
  const font = el("fontSelect").value;
  const fontPromise = getFontLoadPromise(font);

  performRenderAndFit();

  if (fontPromise) {
    return fontPromise.then(() => {
      if (seq === currentRenderSeq) {
        performRenderAndFit();
      }
    });
  }
  return Promise.resolve();
}

function scheduleRenderAndFit() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    persistLastWorkspaceRecipe();
    renderAndFit();
  }, 120);
}

function persistLastWorkspaceRecipe() {
  const recipe = getRecipeData();
  const storedRecipe = {
    title: recipe.title,
    times: recipe.times,
    yieldText: recipe.yieldText,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    notes: recipe.notes
  };
  try {
    localStorage.setItem("jgmtr_lastRecipe", JSON.stringify(storedRecipe));
  } catch (e) {}
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ lastRecipe: storedRecipe });
  }
}

function populateFromWorkspaceRecipe(recipe) {
  currentSavedRecipeId = recipe.id || null;
  el("inTitle").value = decodeEntities(recipe.title || "");
  el("inTimes").value = decodeEntities(recipe.times || "");
  el("inYield").value = decodeEntities(recipe.yieldText || "");
  el("inIngredients").value = (recipe.ingredients || []).map(decodeEntities).join("\n");
  el("inSteps").value = (recipe.steps || []).map(decodeEntities).join("\n");
  el("inNotes").value = decodeEntities(recipe.notes || "");
  el("rawPaste").value = recipe.rawPaste || "";
  renderAndFit();
  persistLastWorkspaceRecipe();
}

if (document.fonts && typeof document.fonts.addEventListener === "function") {
  document.fonts.addEventListener("loadingdone", () => {
    performRenderAndFit();
  });
}

function loadSampleTortilla() {
  currentSavedRecipeId = null;
  el("inTitle").value = "Best Ever Homemade Flour Tortillas";
  el("inTimes").value = "Prep: 25 mins | Rest: 15 mins | Cook: 25 mins";
  el("inYield").value = "16 tortillas";
  el("inIngredients").value = [
    "3 cups all-purpose flour",
    "1 tsp kosher salt (Morton's)",
    "1 tsp baking powder",
    "1/3 cup olive or vegetable oil",
    "1 cup warm water"
  ].join("\n");
  el("inSteps").value = [
    "**By Hand:**",
    "Combine flour, salt, and baking powder in a medium bowl.",
    "Make a well, add oil and warm water, and stir from the bottom up into a shaggy ball.",
    "Knead on a lightly floured surface 1-2 mins until smooth and no longer sticky.",
    "**Shaping & Cooking:**",
    "Divide into 16 equal portions, form smooth balls, flatten gently, cover, and rest 15+ mins.",
    "Roll each ball into a 6-7 inch circle on a lightly floured surface. Separate with parchment.",
    "Cook in a dry pan over medium heat 45-60 seconds until bubbles and golden spots form; flip 15-20 seconds.",
    "Stack cooked tortillas in a covered container or damp towel to stay soft."
  ].join("\n");
  el("inNotes").value =
    "125 kcal | Store airtight 24 hrs at room temp, 1 wk refrigerated, or freeze separated with parchment.";
  renderAndFit();
  persistLastWorkspaceRecipe();
}

function looksLikeIngredientLine(line) {
  if (/^[-•*▪▫]\s+/.test(line)) return true;
  if (/^(\d+|\d+\/\d+|[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])(\s|[a-zA-Z/-])/.test(line) && !/^\d+[.)]\s+[A-Z]/.test(line)) {
    return true;
  }
  if (/^(a\s+pinch|pinch\s+of|salt|pepper|kosher\s+salt|olive\s+oil|cooking\s+spray|to\s+taste|juice\s+of|zest\s+of)\b/i.test(line)) {
    return true;
  }
  return false;
}

function looksLikeStepStart(line) {
  if (/^(step\s+\d+\b|\d+[.)]\s+[A-Z])/i.test(line)) return true;
  if (
    /^(preheat|heat|bring|combine|whisk|stir|mix|bake|cook|roast|simmer|boil|place|add|pour|melt|season|serve|transfer|let|allow|cover|knead|roll|divide)\b/i.test(
      line
    ) &&
    (line.length >= 65 || /[.!]$/.test(line))
  ) {
    return true;
  }
  return false;
}

function parsePastedRecipe(rawText) {
  currentSavedRecipeId = null;
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => decodeEntities(l).trim())
    .filter(Boolean);
  if (!lines.length) return;

  const ING_HEADING = /^(ingredients?|shopping\s+list)\s*:?$/i;
  const STEP_HEADING = /^(instructions?|directions?|method|preparation|steps?|how\s+to\s+make(?:\s+it)?)\s*:?$/i;
  const NOTE_HEADING =
    /^(notes?|chef'?s?\s+notes?|cook'?s?\s+notes?|recipe\s+notes?|tips?(?:\s*&\s*tricks?)?|nutrition(?:\s+facts|\s+info(?:rmation)?)?|storage)\s*:?$/i;

  let startIdx = 0;
  let title = "Untitled Recipe";
  if (!ING_HEADING.test(lines[0]) && !STEP_HEADING.test(lines[0]) && !NOTE_HEADING.test(lines[0])) {
    title = lines[0];
    startIdx = 1;
  }

  const ing = [];
  const steps = [];
  const notes = [];
  const timeParts = [];
  let yieldVal = "";
  let mode = "ing";
  let sawExplicitIngHeading = false;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];

    if (ING_HEADING.test(line)) {
      mode = "ing";
      sawExplicitIngHeading = true;
      continue;
    }
    if (STEP_HEADING.test(line)) {
      mode = "steps";
      continue;
    }
    if (NOTE_HEADING.test(line)) {
      mode = "notes";
      continue;
    }

    const metaYield = line.match(/^(?:yield|servings?|serves|makes)\s*:\s*(.+)$/i);
    if (metaYield && ing.length === 0 && steps.length === 0) {
      yieldVal = metaYield[1].trim();
      continue;
    }
    const metaTime = line.match(/^(?:(prep|cook|rest|total)(?:\s+time)?)\s*:\s*(.+)$/i);
    if (metaTime && steps.length === 0) {
      const label = metaTime[1].charAt(0).toUpperCase() + metaTime[1].slice(1).toLowerCase();
      timeParts.push(`${label}: ${formatDuration(metaTime[2].trim())}`);
      continue;
    }

    if (mode === "notes") {
      notes.push(line);
      continue;
    }

    if (mode === "ing") {
      if (sawExplicitIngHeading) {
        if (/^(?:step\s+\d+\s*[:.-]|\d+[.)]\s+[A-Z].*[.!])$/i.test(line) && ing.length > 0) {
          mode = "steps";
          steps.push(line);
        } else {
          ing.push(line);
        }
      } else if (looksLikeStepStart(line) || (line.length >= 95 && !looksLikeIngredientLine(line))) {
        mode = "steps";
        steps.push(line);
      } else {
        ing.push(line);
      }
    } else {
      steps.push(line);
    }
  }

  el("inTitle").value = title;
  el("inTimes").value = timeParts.join(" | ");
  el("inYield").value = yieldVal;
  el("inIngredients").value = ing.join("\n");
  el("inSteps").value = steps.join("\n");
  el("inNotes").value = notes.join(" | ");
  renderAndFit();
  persistLastWorkspaceRecipe();
}

el("sampleBtn").addEventListener("click", loadSampleTortilla);
el("saveRecipeBtn").addEventListener("click", saveCurrentRecipe);
el("saveRecipePreviewBtn").addEventListener("click", saveCurrentRecipe);
el("formatCycleBtn").addEventListener("click", () => {
  const select = el("formatSelect");
  select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
  renderAndFit();
});
document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => setUnitMode(btn.dataset.mode, true));
});
el("measurementModeSelect").addEventListener("change", (event) => {
  setUnitMode(event.target.value, true);
});
el("settingsBtn").addEventListener("click", () => {
  const isOpen = el("settingsPanel").classList.toggle("is-open");
  el("settingsBtn").setAttribute("aria-expanded", String(isOpen));
});
// Show the current format on its button, and the chosen theme and font on their dropdowns.
function updateControlLabels() {
  const { options, selectedIndex } = el("formatSelect");
  const next = options[(selectedIndex + 1) % options.length];
  const name = options[selectedIndex].textContent;
  el("formatName").textContent = name;
  el("formatCount").textContent = `${selectedIndex + 1} of ${options.length}`;
  el("formatCycleBtn").setAttribute("aria-label", `Format: ${name}. Switch to ${next.textContent}`);
  el("themeSelect").className = el("themeSelect").value;
  el("fontSelect").className = el("fontSelect").value;
}
el("savedRecipeSelect").addEventListener("change", (event) => {
  const recipe = savedRecipes.find((saved) => saved.id === event.target.value);
  updateSavedRecipeActions();
  if (!recipe) return;
  currentSavedRecipeId = recipe.id;
  populateFromWorkspaceRecipe(recipe);
  setRecipeBoxStatus(`Loaded "${recipe.title}".`, false);
});
el("renameSavedRecipeBtn").addEventListener("click", renameSelectedSavedRecipe);
el("removeSavedRecipeBtn").addEventListener("click", removeSelectedSavedRecipe);
el("fitBtn").addEventListener("click", renderAndFit);
el("printBtn").addEventListener("click", () => window.print());
el("shareBtn").addEventListener("click", async () => {
  if (typeof navigator.share !== "function") {
    setRecipeBoxStatus("Sharing is not supported in this browser.", true);
    return;
  }
  const recipe = getRecipeData();
  let stepNumber = 1;
  const stepLines = recipe.steps.map((step) => {
    const li = makeStepElement(step, stepNumber);
    if (li.classList.contains("step-subhead")) return li.textContent;
    stepNumber += 1;
    return `${li.value}. ${li.textContent}`;
  });
  const recipeText = [
    recipe.title,
    recipe.times,
    recipe.yieldText,
    "",
    "Ingredients:",
    ...recipe.ingredients.map((item) => `• ${item}`),
    "",
    "Instructions:",
    ...stepLines,
    recipe.notes ? `\nNotes: ${recipe.notes}` : ""
  ].filter(Boolean).join("\n");
  try {
    await navigator.share({ title: recipe.title, text: recipeText });
  } catch (error) {
    if (error && error.name === "AbortError") return;
    setRecipeBoxStatus("Could not share this recipe.", true);
  }
});

["inTitle", "inTimes", "inYield", "inIngredients", "inSteps", "inNotes"].forEach((id) => {
  el(id).addEventListener("input", scheduleRenderAndFit);
});

el("formatSelect").addEventListener("change", renderAndFit);
el("themeSelect").addEventListener("change", renderAndFit);
el("fontSelect").addEventListener("change", renderAndFit);

function populateConversionIngredients() {
  const select = el("conversionIngredient");
  select.replaceChildren();
  const ingredients = window.JGMTRUnitConverter.getIngredientDensities();
  ingredients.forEach((ingredient) => {
    const option = document.createElement("option");
    option.value = ingredient.name;
    option.dataset.density = String(ingredient.gramsPerCup);
    option.textContent = `${ingredient.name} · ${ingredient.gramsPerCup.toFixed(1)} g/cup`;
    select.appendChild(option);
  });
  const customOption = document.createElement("option");
  customOption.value = "custom";
  customOption.textContent = "Custom density";
  select.appendChild(customOption);
  select.value = "All-purpose flour";
  el("densityGPerCup").value = select.selectedOptions[0].dataset.density;
}

populateConversionIngredients();

el("conversionIngredient").addEventListener("change", () => {
  const option = el("conversionIngredient").selectedOptions[0];
  el("densityGPerCup").value = option.dataset.density || "";
});

el("convertValueBtn").addEventListener("click", () => {
  const amount = Number(el("conversionValue").value);
  const from = el("conversionFrom");
  const to = el("conversionTo");
  const density = Number(el("densityGPerCup").value);
  const precision = Number(el("conversionPrecision").value);
  const result = window.JGMTRUnitConverter.convertAmount(
    amount,
    from.value,
    to.value,
    density,
    precision
  );
  const output = el("conversionResult");
  if (!result) {
    output.textContent = "Enter a positive value and a valid density for weight/volume conversions.";
    return;
  }
  const displayedValue = result.value.toFixed(precision);
  output.textContent = `${amount} ${from.options[from.selectedIndex].textContent} = ${result.approximate ? "≈ " : ""}${displayedValue} ${result.unit}${result.approximate ? " (density estimate)" : ""}`;
});

function applySavedDefaults(defaultTheme, defaultFont, defaultUnitMode) {
  const themeSel = el("themeSelect");
  const fontSel = el("fontSelect");
  // Ink-Saver Mono was removed; Editorial Clean is the remaining plain white card.
  if (defaultTheme === "theme-mono") defaultTheme = "theme-editorial";
  if (defaultTheme && Array.from(themeSel.options).some((o) => o.value === defaultTheme)) {
    themeSel.value = defaultTheme;
  }
  if (defaultFont && Array.from(fontSel.options).some((o) => o.value === defaultFont)) {
    fontSel.value = defaultFont;
  }
  setUnitMode(defaultUnitMode || "original", false);
}

el("saveDefaultBtn").addEventListener("click", () => {
  const defaultTheme = el("themeSelect").value;
  const defaultFont = el("fontSelect").value;
  const defaultUnitMode = el("measurementModeSelect").value;
  const defaults = { defaultTheme, defaultFont, defaultUnitMode };
  let localStorageError = null;
  try {
    localStorage.setItem("jgmtr_defaultTheme", defaultTheme);
    localStorage.setItem("jgmtr_defaultFont", defaultFont);
    localStorage.setItem("jgmtr_defaultUnitMode", defaultUnitMode);
  } catch (error) {
    localStorageError = error;
  }
  const showSaved = () => {
    const btn = el("saveDefaultBtn");
    btn.textContent = "Saved ✓";
    setRecipeBoxStatus("Default display settings saved.", false);
    setTimeout(() => {
      btn.textContent = "Make these my defaults";
    }, 1500);
  };
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set(defaults, () => {
      if (chrome.runtime.lastError) {
        setRecipeBoxStatus(chrome.runtime.lastError.message, true);
        return;
      }
      showSaved();
    });
    return;
  }
  if (localStorageError) {
    setRecipeBoxStatus("Could not save display defaults in this browser.", true);
    return;
  }
  showSaved();
});

el("parseBtn").addEventListener("click", () => {
  parsePastedRecipe(el("rawPaste").value);
});

function populateFromExtracted(recipe) {
  currentSavedRecipeId = null;
  if (recipe.isPdf) {
    el("inTitle").value = decodeEntities(recipe.title || "PDF Recipe");
    el("inTimes").value = "";
    el("inYield").value = "";
    el("inIngredients").value = "";
    el("inSteps").value = "";
    el("inNotes").value = "";
    const pasteBox = el("rawPaste");
    pasteBox.value = "";
    const editPanel = pasteBox.closest("details");
    if (editPanel) editPanel.open = true;
    pasteBox.placeholder =
      "Chrome's PDF viewer blocks automatic extraction. Copy the recipe text from the PDF, paste it here, and click Auto-Split Pasted Text.";
    pasteBox.focus();
    renderAndFit();
    setReadout("PDF detected — copy text from the PDF into Paste Raw / PDF Text and click Auto-Split", true);
    persistLastWorkspaceRecipe();
    return;
  }

  el("inTitle").value = decodeEntities(recipe.title || "");
  const prep = formatDuration(recipe.prepTime);
  const cook = formatDuration(recipe.cookTime);
  const total = formatDuration(recipe.totalTime);
  const times = [
    prep && `Prep: ${prep}`,
    cook && `Cook: ${cook}`,
    total && `Total: ${total}`
  ]
    .filter(Boolean)
    .join(" | ");
  el("inTimes").value = times;
  el("inYield").value = decodeEntities(recipe.yield || "");
  el("inIngredients").value = (recipe.ingredients || []).map(decodeEntities).join("\n");
  el("inSteps").value = (recipe.instructions || []).map(decodeEntities).join("\n");
  el("inNotes").value = decodeEntities(recipe.nutrition || "");
  if (recipe.rawFallback) {
    el("rawPaste").value = recipe.rawFallback;
  }
  renderAndFit();
  persistLastWorkspaceRecipe();
}

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
  readSavedRecipes();
  // Keep this tab's list in step with saves, renames and removals made in other workspace tabs.
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.savedRecipes) return;
    savedRecipes = Array.isArray(changes.savedRecipes.newValue) ? changes.savedRecipes.newValue : [];
    renderSavedRecipes();
  });
  const params = new URLSearchParams(window.location.search);
  const rid = params.get("rid");
  chrome.storage.local.get(null, (res) => {
    applySavedDefaults(res.defaultTheme, res.defaultFont, res.defaultUnitMode);
    if (res.pendingRecipe) {
      chrome.storage.local.remove("pendingRecipe");
    }
    let extracted = rid ? res[rid] : null;
    if (!extracted && res.pendingRecipe) extracted = res.pendingRecipe;
    if (!extracted && res.lastRecipe) {
      populateFromWorkspaceRecipe(res.lastRecipe);
      return;
    }
    if (!extracted && res.lastRecipeId) extracted = res[res.lastRecipeId];
    if (!extracted) {
      const recipeKeys = Object.keys(res)
        .filter((key) => key.indexOf("recipe_") === 0)
        .sort()
        .reverse();
      if (recipeKeys.length) extracted = res[recipeKeys[0]];
    }
    if (!extracted) {
      loadSampleTortilla();
      return;
    }
    populateFromExtracted(extracted);
  });
} else {
  readSavedRecipes();
  try {
    applySavedDefaults(
      localStorage.getItem("jgmtr_defaultTheme"),
      localStorage.getItem("jgmtr_defaultFont"),
      localStorage.getItem("jgmtr_defaultUnitMode")
    );
    const lastRecipeJson = localStorage.getItem("jgmtr_lastRecipe");
    if (lastRecipeJson) {
      const lastRecipe = JSON.parse(lastRecipeJson);
      populateFromWorkspaceRecipe(lastRecipe);
    } else {
      loadSampleTortilla();
    }
  } catch (e) {
    loadSampleTortilla();
  }
}

// Show the installed version in Settings. It comes from manifest.json.
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest) {
  const manifest = chrome.runtime.getManifest();
  const versionLine = document.createElement("p");
  versionLine.textContent = `Version ${manifest.version_name || manifest.version}`;
  versionLine.style.cssText = "margin:8px 0 0;font-size:11px;opacity:0.7";
  el("settingsPanel").appendChild(versionLine);
}

// Offer newer releases from GitHub. Chrome Web Store installs have an update_url
// and update themselves, so this only runs for unpacked installs.
const UPDATE_REPO = "fied1k/JustGiveMeTheRecipe_ext";
const SKIPPED_UPDATE_KEY = "jgmtr-skipped-update";

function isNewerVersion(latest, current) {
  const a = latest.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

async function findLatestRelease() {
  const api = `https://api.github.com/repos/${UPDATE_REPO}`;
  const plain = /^v?(\d+(?:\.\d+)*)$/;
  const release = await fetch(`${api}/releases/latest`);
  let tags = [];
  if (release.ok) {
    tags = [(await release.json()).tag_name];
  } else {
    // No published release yet, so fall back to version tags
    const list = await fetch(`${api}/tags?per_page=100`);
    if (list.ok) tags = (await list.json()).map((tag) => tag.name);
  }
  return tags.reduce((best, tag) => {
    const match = plain.exec(tag);
    if (!match || (best && !isNewerVersion(match[1], best.version))) return best;
    return { version: match[1], url: `https://github.com/${UPDATE_REPO}/releases/tag/${tag}` };
  }, null);
}

function showUpdateOffer({ version, url }) {
  const bar = document.createElement("div");
  bar.setAttribute("role", "status");
  bar.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:10000;display:flex;gap:12px;align-items:center;padding:12px 16px;background:#fff;color:#222;border:1px solid #bbb;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.2);font-size:13px";
  const text = document.createElement("span");
  text.textContent = `Version ${version} is available.`;
  const get = document.createElement("a");
  get.textContent = "Get update";
  get.href = url;
  get.target = "_blank";
  get.rel = "noopener";
  const later = document.createElement("button");
  later.type = "button";
  later.textContent = "Not now";
  later.addEventListener("click", () => {
    try { localStorage.setItem(SKIPPED_UPDATE_KEY, version); } catch (error) { /* offer again next time */ }
    bar.remove();
  });
  bar.append(text, get, later);
  document.body.appendChild(bar);
}

async function checkForUpdate() {
  if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.getManifest) return;
  const manifest = chrome.runtime.getManifest();
  if (manifest.update_url) return;
  try {
    const latest = await findLatestRelease();
    if (!latest || !isNewerVersion(latest.version, manifest.version)) return;
    if (localStorage.getItem(SKIPPED_UPDATE_KEY) === latest.version) return;
    showUpdateOffer(latest);
  } catch (error) {
    // Offline or GitHub unreachable: stay quiet
  }
}

checkForUpdate();
