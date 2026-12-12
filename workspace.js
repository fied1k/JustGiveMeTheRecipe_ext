const el = (id) => document.getElementById(id);

const FORMAT_CONFIG = {
  "size-letter": {
    label: 'US Letter (8.5" x 11")',
    maxFs: 20,
    minFs: 9.5,
    hardMinFs: 7.5,
    maxHeight: 1052,
    pageCss: "@media print { @page { size: letter portrait; margin: 0.25in 0.3in; } }"
  },
  "size-4x6": {
    label: '4x6 Index Card (6" x 4")',
    maxFs: 13,
    minFs: 10,
    multiFs: 10.5,
    hardMinFs: 7.5,
    pageCss: "@media print { @page { size: 6in 4in; margin: 0; } }"
  },
  "size-3x5": {
    label: '3x5 Index Card (5" x 3")',
    maxFs: 11.5,
    minFs: 9,
    multiFs: 9.5,
    hardMinFs: 7.5,
    pageCss: "@media print { @page { size: 5in 3in; margin: 0; } }"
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

let currentRenderSeq = 0;
let debounceTimer = null;

function decodeEntities(str) {
  if (!str || typeof str !== "string" || str.indexOf("&") === -1) return str || "";
  try {
    const doc = new DOMParser().parseFromString(str, "text/html");
    return (doc.documentElement && doc.documentElement.textContent) || str;
  } catch (e) {
    return str;
  }
}

function formatDuration(raw) {
  if (!raw) return "";
  const cleaned = decodeEntities(String(raw)).trim();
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

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "hr" : "hrs"}`);
  if (mins > 0) parts.push(`${Math.round(mins)} min`);
  if (secs > 0 && hours === 0 && mins === 0) parts.push(`${Math.round(secs)} sec`);
  return parts.join(" ");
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

function makeStepElement(line) {
  const li = document.createElement("li");
  if (line.startsWith("**") && line.endsWith("**") && line.length > 4) {
    li.className = "step-subhead";
    li.textContent = line.slice(2, -2).trim();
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
    const lineH = sizePx >= 14.5 ? 1.44 : sizePx >= 12 ? 1.36 : 1.24;
    const gap = sizePx >= 14.5 ? 6 : sizePx >= 12 ? 4 : 2;
    card.style.setProperty("--line-h", String(lineH));
    card.style.setProperty("--item-gap", `${gap}px`);
  } else if (fmt === "size-4x6") {
    card.style.setProperty("--line-h", sizePx >= 11 ? "1.32" : sizePx >= 9.5 ? "1.26" : "1.2");
    card.style.setProperty("--item-gap", sizePx >= 11 ? "3px" : sizePx >= 9.5 ? "2px" : "1px");
  } else if (fmt === "size-3x5") {
    card.style.setProperty("--line-h", sizePx >= 10 ? "1.28" : sizePx >= 8.5 ? "1.22" : "1.18");
    card.style.setProperty("--item-gap", sizePx >= 10 ? "2.5px" : sizePx >= 8.5 ? "1.5px" : "1px");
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
    data.steps.forEach((line) => {
      stepSec.list.appendChild(makeStepElement(line));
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

function buildPaginatedIndexCards(data, fmt, theme, font, fontSize, hardMinFs) {
  const container = el("cardContainer");
  container.innerHTML = "";

  const metaStr = buildMetaString(data);
  const cards = [];

  function spawnCard(isFirst, singleCol) {
    const title = isFirst ? data.title : `${data.title} (cont.)`;
    const shell = createCardShell(fmt, theme, font, title, isFirst ? metaStr : "", singleCol);
    applyTypography(shell.card, fontSize, fmt);
    container.appendChild(shell.card);
    cards.push(shell);
    return shell;
  }

  let active = spawnCard(true, data.ingredients.length === 0 || data.steps.length === 0);
  let ingSec = null;

  // 1. Place ingredients without creating empty Instructions sections
  if (data.ingredients.length > 0) {
    ingSec = addSection(active.body, "Ingredients", "ul", "ing-list");

    for (let i = 0; i < data.ingredients.length; i++) {
      const li = document.createElement("li");
      li.textContent = data.ingredients[i];
      ingSec.list.appendChild(li);

      if (cardOverflows(active.card)) {
        // If ingredients overflow the narrow left column, expand this card to full-width single-col first
        if (!active.body.classList.contains("single-col")) {
          active.body.classList.add("single-col");
        }
        if (cardOverflows(active.card) && ingSec.list.children.length > 1) {
          ingSec.list.removeChild(li);
          active = spawnCard(false, data.steps.length === 0);
          ingSec = addSection(active.body, "Ingredients (cont.)", "ul", "ing-list");
          ingSec.list.appendChild(li);
        }
      }
    }
  }

  // 2. Lazily create and place instructions with preserved numbering
  if (data.steps.length > 0) {
    let stepSec = null;
    if (active.body.children.length === 0) {
      active.body.classList.add("single-col");
      stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);
    } else if (!active.body.classList.contains("single-col")) {
      // Active card has ingredients in the left column; place instructions in the right column
      stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);
    } else {
      // Active card is already full-width single-col from ingredients; try stacking below or spawn new card
      stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);
      if (cardOverflows(active.card)) {
        active.body.removeChild(stepSec.col);
        active = spawnCard(false, true);
        stepSec = addSection(active.body, "Instructions", "ol", "step-list", 1);
      }
    }

    let stepNumber = 1;
    for (let i = 0; i < data.steps.length; i++) {
      const rawLine = data.steps[i];
      const isSubhead = rawLine.startsWith("**") && rawLine.endsWith("**") && rawLine.length > 4;
      const li = makeStepElement(rawLine);
      stepSec.list.appendChild(li);

      if (cardOverflows(active.card)) {
        const canSpill =
          stepSec.list.children.length > 1 ||
          active.body.children.length > 1;

        if (canSpill) {
          stepSec.list.removeChild(li);

          // Avoid leaving an orphaned subhead at the bottom of the previous card
          let carriedSubhead = null;
          const lastRemaining = stepSec.list.lastElementChild;
          if (
            lastRemaining &&
            lastRemaining.classList.contains("step-subhead") &&
            stepSec.list.children.length > 1
          ) {
            carriedSubhead = lastRemaining;
            stepSec.list.removeChild(carriedSubhead);
          }

          if (stepSec.list.children.length === 0 && active.body.children.length > 1) {
            active.body.removeChild(stepSec.col);
            active.body.classList.add("single-col");
          }

          active = spawnCard(false, true);
          const heading = stepNumber === 1 ? "Instructions" : "Instructions (cont.)";
          stepSec = addSection(active.body, heading, "ol", "step-list", stepNumber);
          if (carriedSubhead) stepSec.list.appendChild(carriedSubhead);
          stepSec.list.appendChild(li);
        }
      }

      if (!isSubhead) {
        stepNumber++;
      }
    }
  }

  // 3. Place Notes / Nutrition
  if (data.notes) {
    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.textContent = data.notes;
    active.card.appendChild(footer);

    if (cardOverflows(active.card)) {
      active.card.removeChild(footer);
      active = spawnCard(false, true);
      const noteSec = addSection(active.body, "Notes & Nutrition", "ul", "ing-list");
      const li = document.createElement("li");
      li.textContent = data.notes;
      noteSec.list.appendChild(li);
    }
  }

  // 4. Guard against any single oversized item clipping on its dedicated card
  let hasExpandedCard = false;
  let minUsedFs = fontSize;
  cards.forEach((shell, idx) => {
    shell.badge.textContent = `Card ${idx + 1} of ${cards.length}`;
    if (cardOverflows(shell.card)) {
      const shrunk = findBestFontSize(hardMinFs, fontSize - 0.5, (s) => {
        applyTypography(shell.card, s, fmt);
        return !cardOverflows(shell.card);
      });
      if (shrunk !== null) {
        applyTypography(shell.card, shrunk, fmt);
        if (shrunk < minUsedFs) minUsedFs = shrunk;
      } else {
        applyTypography(shell.card, hardMinFs, fmt);
        shell.card.classList.add("allow-overflow");
        minUsedFs = hardMinFs;
        hasExpandedCard = true;
      }
    }
  });

  return { totalCards: cards.length, hasExpandedCard, minUsedFs };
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
  const container = el("cardContainer");
  const sandbox = el("measureSandbox") || container;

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

  // Index cards (4x6 and 3x5): measure single card off-screen via binary search, paginate if needed
  const singleCard = buildFullSingleCard(data, fmt, theme, font);
  sandbox.replaceChildren(singleCard);

  const fitSize = findBestFontSize(cfg.minFs, cfg.maxFs, (s) => {
    applyTypography(singleCard, s, fmt);
    return !cardOverflows(singleCard);
  });

  if (fitSize !== null) {
    applyTypography(singleCard, fitSize, fmt);
    singleCard.querySelector(".card-page-badge").textContent = "";
    container.replaceChildren(singleCard);
    sandbox.innerHTML = "";
    setReadout(`Format: ${cfg.label}  |  1 Card  |  Font: ${fitSize}px`, false);
  } else {
    sandbox.innerHTML = "";
    const { totalCards, hasExpandedCard, minUsedFs } = buildPaginatedIndexCards(
      data,
      fmt,
      theme,
      font,
      cfg.multiFs,
      cfg.hardMinFs
    );
    const fsLabel = minUsedFs < cfg.multiFs ? `${minUsedFs}–${cfg.multiFs}px` : `${cfg.multiFs}px`;
    const warnSuffix = hasExpandedCard ? "  |  Long item expanded (no clipping)" : "";
    setReadout(
      `Format: ${cfg.label}  |  ${totalCards} Cards (Auto-Split)  |  Font: ${fsLabel}${warnSuffix}`,
      hasExpandedCard
    );
  }
}

function renderAndFit() {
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
    renderAndFit();
  }, 120);
}

if (document.fonts && typeof document.fonts.addEventListener === "function") {
  document.fonts.addEventListener("loadingdone", () => {
    performRenderAndFit();
  });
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
  el("inNotes").value =
    "125 kcal | Store airtight 24 hrs at room temp, 1 wk refrigerated, or freeze separated with parchment.";
  renderAndFit();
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
}

el("sampleBtn").addEventListener("click", loadSampleTortilla);
el("fitBtn").addEventListener("click", renderAndFit);
el("printBtn").addEventListener("click", () => window.print());

["inTitle", "inTimes", "inYield", "inIngredients", "inSteps", "inNotes"].forEach((id) => {
  el(id).addEventListener("input", scheduleRenderAndFit);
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
  parsePastedRecipe(el("rawPaste").value);
});

function populateFromExtracted(recipe) {
  if (recipe.isPdf) {
    el("inTitle").value = decodeEntities(recipe.title || "PDF Recipe");
    el("inTimes").value = "";
    el("inYield").value = "";
    el("inIngredients").value = "";
    el("inSteps").value = "";
    el("inNotes").value = "";
    const pasteBox = el("rawPaste");
    pasteBox.value = "";
    pasteBox.placeholder =
      "Chrome's PDF viewer blocks automatic extraction. Copy the recipe text from the PDF, paste it here, and click Auto-Split Pasted Text.";
    pasteBox.focus();
    renderAndFit();
    setReadout("PDF detected — copy text from the PDF into Paste Raw / PDF Text and click Auto-Split", true);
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
}

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
  const params = new URLSearchParams(window.location.search);
  const rid = params.get("rid");
  const keysToFetch = ["pendingRecipe", "defaultTheme", "defaultFont"];
  if (rid) keysToFetch.push(rid);

  chrome.storage.local.get(keysToFetch, (res) => {
    applySavedDefaults(res.defaultTheme, res.defaultFont);
    if (res.pendingRecipe) {
      chrome.storage.local.remove("pendingRecipe");
    }
    const extracted = rid ? res[rid] : res.pendingRecipe;
    if (!extracted) {
      loadSampleTortilla();
      return;
    }
    populateFromExtracted(extracted);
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
