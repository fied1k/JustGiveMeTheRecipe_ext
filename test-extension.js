const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

(async () => {
  const extensionPath = path.resolve(__dirname, '.');
  const buildScript = path.join(extensionPath, 'Build-Release.ps1');

  // 1. Run PowerShell build pipeline before launching Chrome
  console.log('Running Build-Release.ps1...');
  execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', buildScript, '-SkipVersionBump'],
    { stdio: 'inherit' }
  );

  // 2. Verify release artifacts and manifest icons
  const manifest = JSON.parse(fs.readFileSync(path.join(extensionPath, 'manifest.json'), 'utf8'));
  const zipPath = path.join(extensionPath, 'release', `jgmtr-extension-v${manifest.version}.zip`);
  const promoPath = path.join(extensionPath, 'release', 'promo-tile-440x280.png');

  if (!fs.existsSync(zipPath)) throw new Error(`Missing release zip: ${zipPath}`);
  if (!fs.existsSync(promoPath)) throw new Error(`Missing promo tile: ${promoPath}`);
  for (const iconRelPath of Object.values(manifest.icons || {})) {
    const fullIconPath = path.join(extensionPath, iconRelPath);
    if (!fs.existsSync(fullIconPath)) throw new Error(`Missing manifest icon: ${fullIconPath}`);
  }
  console.log(`Verified release build v${manifest.version} and all icon assets.`);

  // 3. Launch Chrome with the freshly built extension loaded
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    // Check for background service worker if defined in manifest.json
    let extensionId = null;
    if (manifest.background?.service_worker) {
      const workerTarget = await browser.waitForTarget(
        (target) => target.type() === 'service_worker',
        { timeout: 5000 }
      );
      extensionId = workerTarget.url().split('/')[2];
    } else {
      // Fallback: look up extension ID via chrome://extensions page
      const extPage = await browser.newPage();
      await extPage.goto('chrome://extensions');
      extensionId = await extPage.evaluate(() => {
        const mgr = document.querySelector('extensions-manager');
        const list = mgr?.shadowRoot?.querySelector('extensions-item-list');
        const item = list?.shadowRoot?.querySelector('extensions-item');
        return item?.getAttribute('id') || null;
      });
      await extPage.close();
    }

    if (!extensionId) throw new Error('Extension failed to load into Chrome.');
    console.log(`Loaded Extension ID: ${extensionId}`);

    // 4. Test popup page if configured in manifest.json
    const popupRelPath = manifest.action?.default_popup;
    if (popupRelPath) {
      const popupPage = await browser.newPage();
      await popupPage.goto(`chrome-extension://${extensionId}/${popupRelPath}`);
      console.log(`Popup loaded successfully. Title: "${await popupPage.title()}"`);
      await popupPage.close();
    }

    console.log('All automated build and extension checks passed!');
  } finally {
    await browser.close();
  }
})();
