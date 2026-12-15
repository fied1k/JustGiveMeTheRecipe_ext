const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const puppeteer = require("puppeteer");
const sharp = require("sharp");

const ROOT_DIR = path.resolve(__dirname);
const args = new Set(process.argv.slice(2));
const shouldRepackage = args.has("--package");

const results = [];
function record(status, check, detail) {
  results.push({ status, check, detail });
  const tag = status === "PASS" ? "[PASS]" : status === "WARN" ? "[WARN]" : "[FAIL]";
  console.log(`${tag} ${check}: ${detail}`);
}

function listZipEntriesAndExtract(zipPath, destDir) {
  const psScript = `
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead('${zipPath.replace(/'/g, "''")}')
    try {
      $zip.Entries | ForEach-Object { $_.FullName }
    } finally {
      $zip.Dispose()
    }
    [System.IO.Compression.ZipFile]::ExtractToDirectory('${zipPath.replace(/'/g, "''")}', '${destDir.replace(/'/g, "''")}')
  `;
  const output = execFileSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psScript],
    { encoding: "utf8" }
  );
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

async function validatePackage() {
  if (shouldRepackage) {
    console.log("Packaging clean submission ZIP via Package-Extension.ps1...");
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(ROOT_DIR, "Package-Extension.ps1")],
      { stdio: "inherit" }
    );
  }

  const rootManifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "manifest.json"), "utf8"));
  const zipPath = path.join(ROOT_DIR, "release", `jgmtr-extension-v${rootManifest.version}.zip`);

  if (!fs.existsSync(zipPath)) {
    record("FAIL", "Submission ZIP", `Missing ${zipPath}. Run with --package first.`);
    return null;
  }

  const zipBytes = fs.statSync(zipPath).size;
  record("PASS", "Submission ZIP", `${path.basename(zipPath)} (${(zipBytes / 1024).toFixed(1)} KB)`);

  const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), "jgmtr-cws-validate-"));
  const entries = listZipEntriesAndExtract(zipPath, extractDir);

  // 1. Hygiene checks on ZIP contents
  const forbiddenPatterns = [
    /(^|\/)node_modules(\/|$)/i,
    /(^|\/)\.git(\/|$)/i,
    /(^|\/)\.vscode(\/|$)/i,
    /(^|\/)tests(\/|$)/i,
    /(^|\/)beta-notebook(\/|$)/i,
    /(^|\/)OldVersions(\/|$)/i,
    /\.ps1$/i,
    /\.pem$/i,
    /\.crx$/i,
    /\.zip$/i
  ];
  const forbiddenHits = entries.filter((entry) => forbiddenPatterns.some((re) => re.test(entry)));
  if (forbiddenHits.length > 0) {
    record("FAIL", "ZIP Hygiene", `Disallowed files in ZIP: ${forbiddenHits.join(", ")}`);
  } else {
    record("PASS", "ZIP Hygiene", `${entries.length} clean runtime entries, no dev/secret files`);
  }

  // 2. Manifest validation inside extracted ZIP
  const manifestPath = path.join(extractDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    record("FAIL", "ZIP Manifest", "manifest.json missing at ZIP root");
    return { extractDir, manifest: null };
  }

  const rawManifest = fs.readFileSync(manifestPath, "utf8");
  if (/^\s*\/\//m.test(rawManifest) || /\/\*/.test(rawManifest)) {
    record("FAIL", "Manifest Comments", "JSON comments found in manifest.json");
  }

  const manifest = JSON.parse(rawManifest);
  record(
    manifest.manifest_version === 3 ? "PASS" : "FAIL",
    "Manifest Version",
    `manifest_version=${manifest.manifest_version}`
  );
  record(
    manifest.name && manifest.name.length <= 45 ? "PASS" : "FAIL",
    "Extension Name",
    `"${manifest.name}" (${manifest.name ? manifest.name.length : 0}/45 chars)`
  );
  record(
    manifest.description && manifest.description.length <= 132 ? "PASS" : "FAIL",
    "Description Length",
    `${manifest.description ? manifest.description.length : 0}/132 chars`
  );
  record(
    /^\d+(\.\d+){0,3}$/.test(manifest.version || "") ? "PASS" : "FAIL",
    "Version Format",
    `version="${manifest.version}"${manifest.version_name ? `, version_name="${manifest.version_name}"` : ""}`
  );

  const perms = manifest.permissions || [];
  const hostPerms = manifest.host_permissions || [];
  const hasBroadHost = [...perms, ...hostPerms].some((p) => /<all_urls>|\*:\/\/\*\/\*/.test(p));
  record(
    hasBroadHost ? "WARN" : "PASS",
    "Permissions Scope",
    `permissions=[${perms.join(", ")}]${hostPerms.length ? `, host_permissions=[${hostPerms.join(", ")}]` : ""}`
  );

  // 3. Icon pixel dimensions inside extracted ZIP
  for (const [sizeStr, relIcon] of Object.entries(manifest.icons || {})) {
    const fullIcon = path.join(extractDir, relIcon);
    if (!fs.existsSync(fullIcon)) {
      record("FAIL", `Icon ${sizeStr}px`, `Missing ${relIcon} in ZIP`);
      continue;
    }
    const meta = await sharp(fullIcon).metadata();
    const expected = Number(sizeStr);
    const matches = meta.format === "png" && meta.width === expected && meta.height === expected;
    record(
      matches ? "PASS" : "FAIL",
      `Icon ${sizeStr}px`,
      `${relIcon} (${meta.width}x${meta.height} ${meta.format})`
    );
  }

  // 4. Static CSP / MV3 code scan on extracted ZIP files
  const codeFiles = entries.filter((e) => /\.(js|mjs|html)$/i.test(e));
  const badCspHits = [];
  for (const rel of codeFiles) {
    const content = fs.readFileSync(path.join(extractDir, rel), "utf8");
    if (/<script[^>]+src\s*=\s*["']https?:\/\//i.test(content)) {
      badCspHits.push(`${rel} (remote <script>)`);
    }
    if (/\b(eval|new\s+Function)\s*\(/.test(content)) {
      badCspHits.push(`${rel} (eval/new Function)`);
    }
    if (/\bchrome\.(tabs\.executeScript|browserAction|pageAction)\b/.test(content)) {
      badCspHits.push(`${rel} (deprecated MV2 API)`);
    }
  }
  record(
    badCspHits.length === 0 ? "PASS" : "FAIL",
    "MV3 CSP & API Scan",
    badCspHits.length === 0 ? `Scanned ${codeFiles.length} code files cleanly` : badCspHits.join("; ")
  );

  // 5. Verify local asset references in workspace.html exist in ZIP
  const workspaceHtmlPath = path.join(extractDir, "workspace.html");
  if (fs.existsSync(workspaceHtmlPath)) {
    const html = fs.readFileSync(workspaceHtmlPath, "utf8");
    const assetRefs = [...html.matchAll(/(?:href|src)=["']([^"':#?]+)["']/gi)].map((m) => m[1]);
    const missingAssets = assetRefs.filter((ref) => !fs.existsSync(path.join(extractDir, ref)));
    record(
      missingAssets.length === 0 ? "PASS" : "FAIL",
      "Workspace Asset Refs",
      missingAssets.length === 0
        ? `All ${assetRefs.length} referenced assets exist in ZIP`
        : `Missing in ZIP: ${missingAssets.join(", ")}`
    );
  }

  // 6. Store promo tile check
  const promoPath = path.join(ROOT_DIR, "release", "promo-tile-440x280.png");
  if (fs.existsSync(promoPath)) {
    const promoMeta = await sharp(promoPath).metadata();
    const ok = promoMeta.format === "png" && promoMeta.width === 440 && promoMeta.height === 280;
    record(
      ok ? "PASS" : "FAIL",
      "Store Promo Tile",
      `release/promo-tile-440x280.png (${promoMeta.width}x${promoMeta.height} ${promoMeta.format})`
    );
  } else {
    record("WARN", "Store Promo Tile", "release/promo-tile-440x280.png not found");
  }

  return { extractDir, manifest };
}

function resolveBrowserExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  try {
    const pptrPath = puppeteer.executablePath();
    if (typeof pptrPath === "string" && pptrPath.length > 0 && fs.existsSync(pptrPath)) return pptrPath;
  } catch {
    // Fall back to system browsers below.
  }
  const candidates = [
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft\\Edge\\Application\\msedge.exe"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe")
  ];
  return candidates.find((candidate) => candidate && fs.existsSync(candidate)) || null;
}

async function validateRuntimeInChrome(extractDir, manifest) {
  const executablePath = resolveBrowserExecutable();
  if (!executablePath) {
    record(
      "FAIL",
      "Browser Executable",
      "No Chromium browser found. Run `npx puppeteer browsers install chrome` or set CHROME_PATH."
    );
    return;
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: "new",
    args: [
      `--disable-extensions-except=${extractDir}`,
      `--load-extension=${extractDir}`
    ]
  });

  try {
    let extensionId = null;
    if (manifest.background && manifest.background.service_worker) {
      const swTarget = await browser.waitForTarget(
        (target) => target.type() === "service_worker",
        { timeout: 8000 }
      );
      extensionId = swTarget.url().split("/")[2];
      record("PASS", "Service Worker", `Active (${manifest.background.service_worker}) -> ${extensionId}`);
    } else {
      record("FAIL", "Service Worker", "No background.service_worker declared");
      return;
    }

    const page = await browser.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.url()} (${req.failure()?.errorText || "failed"})`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.url()} (HTTP ${res.status()})`);
    });

    await page.goto(`chrome-extension://${extensionId}/workspace.html`, { waitUntil: "networkidle0" });

    const initial = await page.evaluate(async () => {
      await document.fonts.ready;
      const titleEl = document.getElementById("inTitle");
      const sizeEl = document.getElementById("formatSelect");
      const unitEl = document.getElementById("measurementModeSelect");
      const cardEl = document.querySelector(".card");
      return {
        pageTitle: document.title,
        recipeTitle: titleEl ? titleEl.value : "",
        format: sizeEl ? sizeEl.value : "",
        unitMode: unitEl ? unitEl.value : "",
        hasCard: Boolean(cardEl),
        loadedFonts: document.fonts.size
      };
    });

    record(
      initial.hasCard && initial.recipeTitle ? "PASS" : "FAIL",
      "Workspace Render",
      `"${initial.pageTitle}" rendered "${initial.recipeTitle}" (format=${initial.format}, fonts=${initial.loadedFonts})`
    );

    // Exercise format switching, unit conversion, and storage round-trip
    const interaction = await page.evaluate(async () => {
      const sizeSelect = document.getElementById("formatSelect");
      sizeSelect.value = "size-5x7";
      sizeSelect.dispatchEvent(new Event("change"));

      const unitSelect = document.getElementById("measurementModeSelect");
      unitSelect.value = "weight";
      unitSelect.dispatchEvent(new Event("change"));

      await new Promise((r) => setTimeout(r, 150));

      const cardClasses = document.querySelector(".card")?.className || "";
      await chrome.storage.local.set({ _cwsValidationProbe: "ok" });
      const stored = await chrome.storage.local.get("_cwsValidationProbe");
      await chrome.storage.local.remove("_cwsValidationProbe");

      return {
        cardClasses,
        storageOk: stored._cwsValidationProbe === "ok"
      };
    });

    record(
      interaction.cardClasses.includes("size-5x7") ? "PASS" : "FAIL",
      "Format & Unit Controls",
      `5x7 & Weight (g) applied (card="${interaction.cardClasses}")`
    );
    record(
      interaction.storageOk ? "PASS" : "FAIL",
      "Chrome Storage API",
      interaction.storageOk ? "chrome.storage.local read/write/remove succeeded" : "storage probe failed"
    );

    record(
      consoleErrors.length === 0 && pageErrors.length === 0 ? "PASS" : "FAIL",
      "DevTools Console",
      consoleErrors.length === 0 && pageErrors.length === 0
        ? "0 console/page errors"
        : `Errors: ${[...consoleErrors, ...pageErrors].join(" | ")}`
    );
    record(
      failedRequests.length === 0 ? "PASS" : "FAIL",
      "Local Asset Network",
      failedRequests.length === 0 ? "0 failed/4xx+ asset requests" : failedRequests.join(" | ")
    );

    await page.close();
  } finally {
    await browser.close();
  }
}

(async () => {
  let extractDir = null;
  try {
    const pkg = await validatePackage();
    if (pkg && pkg.extractDir) {
      extractDir = pkg.extractDir;
      if (pkg.manifest) {
        await validateRuntimeInChrome(pkg.extractDir, pkg.manifest);
      }
    }
  } finally {
    if (extractDir && fs.existsSync(extractDir)) {
      fs.rmSync(extractDir, { recursive: true, force: true });
    }
  }

  const failures = results.filter((r) => r.status === "FAIL");
  const warnings = results.filter((r) => r.status === "WARN");
  console.log(`\nSummary: ${results.length - failures.length - warnings.length} passed, ${warnings.length} warnings, ${failures.length} failed.`);
  if (failures.length > 0) {
    process.exitCode = 1;
  }
})();
