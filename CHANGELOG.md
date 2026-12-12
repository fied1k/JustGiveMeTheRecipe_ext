# Changelog

All notable changes to **JustGiveMeTheRecipe** (formerly Recipe Card Studio) will be documented in this file.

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
