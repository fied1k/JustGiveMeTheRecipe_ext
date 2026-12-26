# Changelog

All notable changes to **JustGiveMeTheRecipe** (formerly Recipe Card Studio) will be documented in this file.

## [1.3.3] - 2026-12-25

### Fixed
- US volume no longer changes cups and spoons that are already written that way, such as 1/3 cup becoming ⅜ cup or 1/8 tsp becoming ¼ tsp.
- Weights converted to US volume can now land on ⅓ and ⅔ cup, and never round down to 0 tsp.
- Ranges such as "1 to 2 tbsp" stay as written instead of converting only the second number.
- Amounts already in grams are left as written in Grams.
- The unit converter shows clean densities, such as 120 instead of 119.99991943516501, and no longer shows "= ≈".

## [1.3.2] - 2026-12-25

### Added
- Each of the 11 themes now has its own on-screen background and sidebar color.

### Changed
- The sidebar has a new look with satin buttons and icons. Save is red (navy on Red Gingham) and Settings is gold. Printed pages and cards are unchanged.

### Fixed
- The clean packaging script now includes the sidebar logo.

## [1.3.1] - 2026-12-25

### Added
- Added many more ingredients to the weight and volume converter, including peppers, herbs, vegetables, margarine and whipped cream.
- The installed version now shows in **Settings**.
- Unpacked installs check GitHub for a newer version and offer to update. Chrome Web Store installs are left to the store.
- The new horizontal logo appears in the sidebar.

### Changed
- Ounces of pourable ingredients are treated as fluid ounces, and can and package sizes are left as written.
- The release script now keeps the README and Android app versions in step, and leaves stray files out of the ZIP.
- The privacy policy describes the update check.

### Fixed
- Fixed ingredients borrowing the wrong weight, such as milk chocolate, water chestnuts and rice flour.

## [1.3.0] - 2026-12-25

### Added
- Added five color themes: Blue Enamel, Red Gingham, Lemon Butter, Beet Pink, and Chalkboard. Chalkboard prints as black text on white, like Midnight Kitchen.

### Changed
- Theme, font, and default measures now sit under a **Settings** button. Theme choices are shown in their own colors, and font choices in their own font.
- Format is now one button that steps through the formats and shows the current one.
- Replaced the store screenshots in `store-assets/` with ones that show the new sidebar and themes.

### Removed
- Removed the Ink-Saver Mono theme. If it was your saved default, the workspace now opens in Editorial Clean.

## [1.2.9] - 2026-12-24

### Added
- Added the 3x5 card to the format choices.

### Changed
- 3x5, 4x6, and 5x7 cards are now always landscape at true size (5x3, 6x4, and 7x5 inches) with a fixed text size. Longer recipes continue on more full-size cards instead of shrinking the text or stretching the card.
- Redesigned the sidebar with side-by-side format and measure buttons, and gave recipe cards a plain background.
- Replaced the store screenshots in `store-assets/` with ones that show the new design.

### Fixed
- Fixed instruction numbering counting subheads as steps, on cards and in shared text.

## [1.2.8] - 2026-12-24

### Fixed
- Fixed saved recipes disappearing from the Virtual Recipe Box when several workspace tabs were open. Saves, renames, and removals now apply to the latest stored list, and open tabs stay in step with each other.
- Fixed `Build-Release.ps1` packing development files into the store ZIP, and changed its ZIP entry names to use forward slashes.

### Changed
- `Build-Release.ps1` now keeps existing icons unless `-RegenerateIcons` is passed, and updates only `version` and `version_name` in `manifest.json`.

## [1.2.7] - 2026-12-22

### Changed
- Renamed the extension's display name and toolbar title to `Just Give Me The Recipe` in `manifest.json`.
- Re-centered the `icons/icon-128.png` artwork inside 96x96 px with 16 px of transparent padding, per Chrome Web Store icon guidelines.

### Removed
- Removed the disabled "Get the JGMTR App · Coming soon" button from `workspace.html`.

### Added
- Added `store-assets/` with five 1280x800 store screenshots and a 440x280 small promo tile.

## [1.2.6] - 2026-12-15

### Fixed
- Normalized ISO 8601 durations in seconds or overflow minutes (e.g., `PT900S`, `PT5400S`, `PT90M`) and plain-text second strings into minutes and hours/minutes in `workspace.js`.

## [1.2.5] - 2026-12-15

### Changed
- Updated workspace branding from `The Recipe Book` / `JustGiveMeTheRecipe · Beta notebook` to `JGMTR!` in `workspace.html`.

## [1.2.4] - 2026-12-15

### Changed
- Replaced remaining `"Card This Recipe"` references with `JustGiveMeTheRecipe` in `manifest.json`, `PRIVACY.md`, and `README.md`.

## [1.2.3] - 2026-12-15

### Added
- Added [PRIVACY.md](PRIVACY.md) for Chrome Web Store submission.
- Added [validate-submission.js](validate-submission.js) (`npm run validate:submission`) to validate submission ZIP hygiene, manifest rules, icon dimensions, and live Chromium/DevTools behavior.

## [1.2.2] - 2026-12-15

### Added
- Added **5x7 Card** (`5" x 7"`) format support in `workspace.html` and `workspace.js`.
- Added ingredient measurement conversion modes (**As Written**, **Weight (g)**, **Volume (US)**) in `unit-conversions.js` and the workspace controls.
- Added Virtual Recipe Box rename and remove controls with status feedback in the workspace.
- Added unit tests in `tests/` (`background-extraction.test.js`, `unit-conversions.test.js`) and extension build, validation, and packaging scripts (`Build-Release.ps1`, `Package-Extension.ps1`, `Test-ChromeExt.ps1`, `build-icons.ps1`, `test-extension.js`).

### Fixed
- Updated `workspace.html` favicon link to `icons/icon-32.png` to match the updated icon asset names in `manifest.json`.

### Changed
- Standardized extension icons to `icons/icon-16.png`, `icons/icon-32.png`, `icons/icon-48.png`, and `icons/icon-128.png` and bumped `manifest.json` (`version` and `version_name`) to `1.2.2`.

## [1.2.0] - 2026-12-15

### Added
- Added the Virtual Recipe Box with browser-local save and reopen controls in the workspace sidebar and recipe preview.
- Restored the last edited recipe when opening the workspace, with the sample tortilla recipe as the empty-state fallback.

### Fixed
- Made JSON-LD recipe extraction tolerate raw control characters inside quoted strings, including malformed multiline descriptions.

### Changed
- Set Phone Cook View as the default workspace format and renamed the sample action to **Load Sample Recipe**.
- Updated the production extension version to `1.2.0`.

## [1.1.1-beta.1] - 2026-12-12

### Added
- Added extension and page icons (`icons/icon16.png`, `icon32.png`, `icon48.png`, `icon128.png`) and wired them into `manifest.json`, `workspace.html`, and `mock-themes.html`.
- Extracted shared `@font-face`, color theme, and font-family rules into `themes.css` used by both `workspace.html` and `mock-themes.html`.
- Added Microdata (`schema.org/Recipe`) extraction fallback and deeper JSON-LD graph/entity traversal (`mainEntity`, `mainEntityOfPage`, `hasPart`, prefixed `@type`) in `background.js`.
- Added dynamic `@page` print sizing for US Letter (`letter portrait`), 4x6 (`6in 4in`), and 3x5 (`5in 3in`) formats.
- Added PDF tab detection with an inline copy-and-paste workflow prompt.

### Fixed
- Fixed downloaded webfont race condition (`OpenDyslexic`, `Atkinson Hyperlegible`, `Lexend`) where cards were fitted before font metrics loaded, causing clipped text overflow.
- Fixed paginated index cards rendering empty `Instructions` headings and wasting right-column space when ingredients spilled across cards.
- Fixed oversized single items clipping on paginated index cards by shrinking per-card typography down to `7.5px` and expanding card height if still needed.
- Fixed raw ISO 8601 duration strings (e.g., `PT1H30M` → `1 hr 30 min`) and undecoded HTML entities (`&amp;`, `&#39;`, `&frac12;`, etc.).
- Fixed stale `pendingRecipe` reloading on non-recipe tabs by using per-extraction storage keys (`?rid=...`) and clearing legacy `pendingRecipe`.
- Fixed `Auto-Split Pasted Text` prematurely switching long ingredient lines into instructions and added `Notes` / `Tips` / `Nutrition` / time / yield parsing.
- Associated all 10 form `<label for="...">` elements in `workspace.html` and aligned screen vs. print padding for US Letter 1-page fitting.

### Changed
- Optimized layout fitting with 120ms input debouncing, binary font-size search, and an off-screen measurement container.
- Updated `manifest.json` to 3-part semver (`1.1.1`) with `"version_name": "1.1.1-beta.1"`, removed duplicate root `.pem`/`.crx` and scratch `npminit.ps1`, expanded `.gitignore`, and removed obsolete off-store `.crx` install instructions from `README.md`.

## [1.1] - 2026-11-29

### Added
- Added 7 color themes (`Classic Cream`, `Editorial Clean`, `Soft Oat`, `Botanical Sage`, `Heirloom Terracotta`, `Midnight Kitchen`, `Ink-Saver Mono`) in `workspace.html`.
- Added 7 font families including bundled offline dyslexia-friendly fonts (`OpenDyslexic`, `Atkinson Hyperlegible`, `Lexend`, and `Verdana`) in `fonts/` and `workspace.html`.
- Added **Set Default** persistence (`chrome.storage.local` + `localStorage` fallback) in `workspace.js` so users can save their preferred default color theme and font.
- Added `mock-themes.html` standalone theme and font comparison gallery.

### Changed
- Bumped extension version in `manifest.json` from `1.0` to `1.1`.

## [1.0] - 2026-11-29

### Changed
- Reordered installation options in `README.md` so Load Unpacked Extension is Option 1 (Recommended) and `.crx` install is Option 2.
- Bumped extension version in `manifest.json` from `0.9` to `1.0`.

## [0.9] - 2026-11-29

### Changed
- Updated `README.md` to note compatibility with Chrome Browser on Windows and Mac and marked Option 1 (`.crx` install) as Recommended.
- Bumped extension version in `manifest.json` from `0.8` to `0.9`.

## [0.8] - 2026-11-29

### Changed
- Renamed project and extension from `Recipe Card Studio` to `JustGiveMeTheRecipe` in `manifest.json`, `workspace.html`, `README.md`, and `CHANGELOG.md`.
- Bumped extension version in `manifest.json` from `0.7` to `0.8`.

## [0.7] - 2026-11-29

### Changed
- Removed `*.crx` from `.gitignore` (keeping `*.pem` excluded).
- Updated `README.md` to remove the One-Click Web Extraction section and add `.crx` installation instructions.
- Bumped extension version in `manifest.json` from `0.6` to `0.7`.

## [0.6] - 2026-11-29

### Removed
- Removed `scripts/launch-dev.ps1` and `scripts/launch-dev.bat` (branded Chrome 137+ no longer supports `--load-extension`).

### Changed
- Updated `README.md` to reflect manual unpacked installation.
- Bumped extension version in `manifest.json` from `0.5` to `0.6`.

## [0.5] - 2026-11-29

### Added
- Added `scripts/launch-dev.ps1` and `scripts/launch-dev.bat` for one-click Chrome dev testing with `--load-extension`.
- Added `.gitignore` to exclude `*.pem` signing keys and `*.crx` packages.

### Changed
- Updated `README.md` with one-click dev launcher instructions and project structure.
- Bumped extension version in `manifest.json` from `0.4` to `0.5`.

## [0.4] - 2026-11-29

### Added
- Added `README.md` with project overview, features, structure, and installation instructions.
- Added `CHANGELOG.md` to track releases and changes.

### Changed
- Bumped extension version in `manifest.json` from `0.3` to `0.4`.

## [0.3] - 2026-11-29

### Added
- Initial release of Recipe Card Studio (Chrome Manifest V3 extension).
- JSON-LD `Recipe` schema extraction in `background.js` with text fallback.
- Interactive studio workspace (`workspace.html`, `workspace.js`) supporting US Letter, 4x6, 3x5, and Phone Cook View formats with Classic and Editorial themes.
