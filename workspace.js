const el = (id) => document.getElementById(id);

const FORMAT_CONFIG = {
  "size-letter": {
    label: 'US Letter (8.5" x 11")',
    maxFs: 20,
    minFs: 9.5,
    maxHeight: 1015
  },
  "size-4x6": {
    label: '4x6 Index Card (6" x 4")',
    maxFs: 13,
    minFs: 10,
    multiFs: 10.5
  },
  "size-3x5": {
    label: '3x5 Index Card (5" x 3")',
    maxFs: 11.5,
    minFs: 9,
    multiFs: 9.5
  },
  "size-phone": {
    label: "Phone Cook View (390px)",
    maxFs: 16,
    minFs: 16
  }
};

function getRecipeData() {
  return {
    title: el("inTitle").value.trim() || "Untitled Recipe",
    times: el("inTimes").value.trim(),
    yieldText: el("inYield").value.trim(),
    ingredients: el("inIngredients").value
      .split("\n")
      .map((l) => l.trim().replace(/^[-•*▪▫]\s*/, ""))
      .filter(Boolean),
    steps: el("inSteps").value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    notes: el("inNotes").value.trim()
  };
}

function makeStepElement(line) {
  const li = document.createElement("li");
  if (line.startsWith("**") && line.endsWith("**")) {
    li.className = "step-subhead";
    li.textContent = line.replace(/\*\*/g, "");
  } else {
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
    const lineH = sizePx >= 14.5 ? 1.44 : sizePx >= 12 ? 1.36 : 1.26;
    const gap = sizePx >= 14.5 ? 6 : sizePx >= 12 ? 4 : 2;
    card.style.setProperty("--line-h", String(lineH));
    card.style.setProperty("--item-gap", `${gap}px`);
  } else if (fmt === "size-4x6") {
    card.style.setProperty("--line-h", sizePx >= 11 ? "1.32" : "1.26");
    card.style.setProperty("--item-gap", sizePx >= 11 ? "3px" : "2px");
  } else if (fmt === "size-3x5") {
    card.style.setProperty("--line-h", sizePx >= 10 ? "1.28" : "1.22");
    card.style.setProperty("--item-gap", sizePx >= 10 ? "2.5px" : "1.5px");
  }
}

function buildFullSingleCard(data, fmt, theme, font) {
  const metaParts = [];
  if (data.times) metaParts.push(data.times);
  if (data.yieldText) metaParts.push(`Yield: ${data.yieldText}`);
  const metaStr = metaParts.join("  |  ");

  const { card, body } = createCardShell(fmt, theme, font, data.title, metaStr, fmt === "size-phone");
  const ingSec = addSection(body, "Ingredients", "ul", "ing-list");
  data.ingredients.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    ingSec.list.appendChild(li);
  });

  const stepSec = addSection(body, "Instructions", "ol", "step-list", 1);
  data.steps.forEach((line) => {
    stepSec.list.appendChild(makeStepElement(line));
  });

  if (data.notes) {
    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.textContent = data.notes;
    card.appendChild(footer);
  }

  return card;
}

function buildPaginatedIndexCards(data, fmt, theme, font, fontSize) {
  const container = el("cardContainer");
  container.innerHTML = "";

  const metaParts = [];
  if (data.times) metaParts.push(data.times);
  if (data.yieldText) metaParts.push(`Yield: ${data.yieldText}`);
  const metaStr = metaParts.join("  |  ");

  const cards = [];

  function spawnCard(isFirst, singleCol) {
    const title = isFirst ? data.title : `${data.title} (cont.)`;
    const shell = createCardShell(fmt, theme, font, title, isFirst ? metaStr : "", singleCol);
    applyTypography(shell.card, fontSize, fmt);
    container.appendChild(shell.card);
    cards.push(shell);
    return shell;
  }

  // Card 1 starts two-column: Ingredients on left, Instructions on right
  let active = spawnCard(true, false);
  let ingSec = addSection(active.body, "Ingredients", "ul", "ing-list");
  let stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);

  // Place ingredients
  for (let i = 0; i < data.ingredients.length; i++) {
    const li = document.createElement("li");
    li.textContent = data.ingredients[i];
    ingSec.list.appendChild(li);

    if (active.card.scrollHeight > active.card.clientHeight + 1 && ingSec.list.children.length > 1) {
      ingSec.list.removeChild(li);
      active = spawnCard(false, false);
      ingSec = addSection(active.body, "Ingredients (cont.)", "ul", "ing-list");
      stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);
      ingSec.list.appendChild(li);
    }
  }

  // Place instructions with preserved numbering
  let stepNumber = 1;
  for (let i = 0; i < data.steps.length; i++) {
    const rawLine = data.steps[i];
    const isSubhead = rawLine.startsWith("**") && rawLine.endsWith("**");
    const li = makeStepElement(rawLine);
    stepSec.list.appendChild(li);

    if (active.card.scrollHeight > active.card.clientHeight + 1) {
      const canSpill =
        stepSec.list.children.length > 1 ||
        active.body.children.length > 1;

      if (canSpill) {
        stepSec.list.removeChild(li);
        if (stepSec.list.children.length === 0 && active.body.children.length > 1) {
          active.body.removeChild(stepSec.col);
          active.body.classList.add("single-col");
        }
        active = spawnCard(false, true);
        const heading = stepNumber === 1 ? "Instructions" : "Instructions (cont.)";
        stepSec = addSection(active.body, heading, "ol", "step-list", stepNumber);
        stepSec.list.appendChild(li);
      }
    }

    if (!isSubhead) {
      stepNumber++;
    }
  }

  // Place Notes / Nutrition
  if (data.notes) {
    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.textContent = data.notes;
    active.card.appendChild(footer);

    if (active.card.scrollHeight > active.card.clientHeight + 1) {
      active.card.removeChild(footer);
      active = spawnCard(false, true);
      const noteSec = addSection(active.body, "Notes & Nutrition", "ul", "ing-list");
      const li = document.createElement("li");
      li.textContent = data.notes;
      noteSec.list.appendChild(li);
    }
  }

  // Label each card ("Card 1 of N")
  cards.forEach((shell, idx) => {
    shell.badge.textContent = `Card ${idx + 1} of ${cards.length}`;
  });

  return cards.length;
}

function renderAndFit() {
  const fmt = el("formatSelect").value;
  const theme = el("themeSelect").value;
  const font = el("fontSelect").value;
  const cfg = FORMAT_CONFIG[fmt] || FORMAT_CONFIG["size-letter"];
  const data = getRecipeData();
  const container = el("cardContainer");
  container.innerHTML = "";

  if (fmt === "size-phone") {
    const card = buildFullSingleCard(data, fmt, theme, font);
    applyTypography(card, 16, fmt);
    container.appendChild(card);
    el("sizeReadout").textContent = `Format: ${cfg.label}  |  Font: 16px`;
    return;
  }

  if (fmt === "size-letter") {
    const card = buildFullSingleCard(data, fmt, theme, font);
    container.appendChild(card);

    // Temporarily let height measure natural content so we can grow up to fill 1 page
    card.style.minHeight = "0";
    let chosenSize = cfg.minFs;
    for (let s = cfg.maxFs; s >= cfg.minFs; s = Number((s - 0.5).toFixed(1))) {
      applyTypography(card, s, fmt);
      if (card.scrollHeight <= cfg.maxHeight) {
        chosenSize = s;
        break;
      }
    }
    applyTypography(card, chosenSize, fmt);
    card.style.minHeight = "10.6in";
    el("sizeReadout").textContent = `Format: ${cfg.label}  |  1 Page  |  Font: ${chosenSize}px`;
    return;
  }

  // Index cards (4x6 and 3x5): strive for 1 readable card, split to multiple if needed
  const singleCard = buildFullSingleCard(data, fmt, theme, font);
  container.appendChild(singleCard);

  let fitSize = null;
  for (let s = cfg.maxFs; s >= cfg.minFs; s = Number((s - 0.5).toFixed(1))) {
    applyTypography(singleCard, s, fmt);
    if (singleCard.scrollHeight <= singleCard.clientHeight + 1) {
      fitSize = s;
      break;
    }
  }

  if (fitSize !== null) {
    el("sizeReadout").textContent = `Format: ${cfg.label}  |  1 Card  |  Font: ${fitSize}px`;
  } else {
    const totalCards = buildPaginatedIndexCards(data, fmt, theme, font, cfg.multiFs);
    el("sizeReadout").textContent =
      `Format: ${cfg.label}  |  ${totalCards} Cards (Auto-Split)  |  Font: ${cfg.multiFs}px`;
  }
}

function loadSampleTortilla() {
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
  el("inNotes").value = "125 kcal | Store airtight 24 hrs at room temp, 1 wk refrigerated, or freeze separated with parchment.";
  renderAndFit();
}

el("sampleBtn").addEventListener("click", loadSampleTortilla);
el("fitBtn").addEventListener("click", renderAndFit);
el("printBtn").addEventListener("click", () => window.print());

["inTitle", "inTimes", "inYield", "inIngredients", "inSteps", "inNotes"].forEach((id) => {
  el(id).addEventListener("input", renderAndFit);
});

el("formatSelect").addEventListener("change", renderAndFit);
el("themeSelect").addEventListener("change", renderAndFit);
el("fontSelect").addEventListener("change", renderAndFit);

function applySavedDefaults(defaultTheme, defaultFont) {
  const themeSel = el("themeSelect");
  const fontSel = el("fontSelect");
  if (defaultTheme && Array.from(themeSel.options).some((o) => o.value === defaultTheme)) {
    themeSel.value = defaultTheme;
  }
  if (defaultFont && Array.from(fontSel.options).some((o) => o.value === defaultFont)) {
    fontSel.value = defaultFont;
  }
}

el("saveDefaultBtn").addEventListener("click", () => {
  const defaultTheme = el("themeSelect").value;
  const defaultFont = el("fontSelect").value;
  try {
    localStorage.setItem("jgmtr_defaultTheme", defaultTheme);
    localStorage.setItem("jgmtr_defaultFont", defaultFont);
  } catch (e) {}
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ defaultTheme, defaultFont });
  }
  const btn = el("saveDefaultBtn");
  btn.textContent = "Saved ✓";
  setTimeout(() => {
    btn.textContent = "Set Default";
  }, 1500);
});

el("parseBtn").addEventListener("click", () => {
  const lines = el("rawPaste").value.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return;
  el("inTitle").value = lines[0];
  const ing = [];
  const steps = [];
  let mode = "ing";
  for (let i = 1; i < lines.length; i++) {
    if (/^(instructions|directions|method|preparation)/i.test(lines[i])) {
      mode = "steps";
      continue;
    }
    if (/^(ingredients)/i.test(lines[i])) {
      mode = "ing";
      continue;
    }
    if (mode === "ing" && lines[i].length < 95) ing.push(lines[i]);
    else {
      mode = "steps";
      steps.push(lines[i]);
    }
  }
  el("inIngredients").value = ing.join("\n");
  el("inSteps").value = steps.join("\n");
  renderAndFit();
});

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
  chrome.storage.local.get(["pendingRecipe", "defaultTheme", "defaultFont"], (res) => {
    applySavedDefaults(res.defaultTheme, res.defaultFont);
    const pendingRecipe = res.pendingRecipe;
    if (!pendingRecipe) {
      loadSampleTortilla();
      return;
    }
    el("inTitle").value = pendingRecipe.title || "";
    const times = [
      pendingRecipe.prepTime && `Prep: ${pendingRecipe.prepTime}`,
      pendingRecipe.cookTime && `Cook: ${pendingRecipe.cookTime}`,
      pendingRecipe.totalTime && `Total: ${pendingRecipe.totalTime}`
    ].filter(Boolean).join(" | ");
    el("inTimes").value = times;
    el("inYield").value = pendingRecipe.yield || "";
    el("inIngredients").value = (pendingRecipe.ingredients || []).join("\n");
    el("inSteps").value = (pendingRecipe.instructions || []).join("\n");
    el("inNotes").value = pendingRecipe.nutrition || "";
    if (pendingRecipe.rawFallback) {
      el("rawPaste").value = pendingRecipe.rawFallback;
    }
    renderAndFit();
  });
} else {
  try {
    applySavedDefaults(
      localStorage.getItem("jgmtr_defaultTheme"),
      localStorage.getItem("jgmtr_defaultFont")
    );
  } catch (e) {}
  loadSampleTortilla();
}