# Changelog

All notable changes to **JustGiveMeTheRecipe** (formerly Recipe Card Studio) will be documented in this file.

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
