# Changelog

All notable changes to **JustGiveMeTheRecipe** (formerly Recipe Card Studio) will be documented in this file.

## [1.0.7] - 2026-11-29

### Changed
- Reordered installation options in `README.md` so Load Unpacked Extension is Option 1 (Recommended) and `.crx` install is Option 2.
- Bumped extension version in `manifest.json` from `1.0.6` to `1.0.7`.

## [1.0.6] - 2026-11-29

### Changed
- Updated `README.md` to note compatibility with Chrome Browser on Windows and Mac and marked Option 1 (`.crx` install) as Recommended.
- Bumped extension version in `manifest.json` from `1.0.5` to `1.0.6`.

## [1.0.5] - 2026-11-29

### Changed
- Renamed project and extension from `Recipe Card Studio` to `JustGiveMeTheRecipe` in `manifest.json`, `workspace.html`, `README.md`, and `CHANGELOG.md`.
- Bumped extension version in `manifest.json` from `1.0.4` to `1.0.5`.

## [1.0.4] - 2026-11-29

### Changed
- Removed `*.crx` from `.gitignore` (keeping `*.pem` excluded).
- Updated `README.md` to remove the One-Click Web Extraction section and add `.crx` installation instructions.
- Bumped extension version in `manifest.json` from `1.0.3` to `1.0.4`.

## [1.0.3] - 2026-11-29

### Removed
- Removed `scripts/launch-dev.ps1` and `scripts/launch-dev.bat` (branded Chrome 137+ no longer supports `--load-extension`).

### Changed
- Updated `README.md` to reflect manual unpacked installation.
- Bumped extension version in `manifest.json` from `1.0.2` to `1.0.3`.

## [1.0.2] - 2026-11-29

### Added
- Added `scripts/launch-dev.ps1` and `scripts/launch-dev.bat` for one-click Chrome dev testing with `--load-extension`.
- Added `.gitignore` to exclude `*.pem` signing keys and `*.crx` packages.

### Changed
- Updated `README.md` with one-click dev launcher instructions and project structure.
- Bumped extension version in `manifest.json` from `1.0.1` to `1.0.2`.

## [1.0.1] - 2026-11-29

### Added
- Added `README.md` with project overview, features, structure, and installation instructions.
- Added `CHANGELOG.md` to track releases and changes.

### Changed
- Bumped extension version in `manifest.json` from `1.0.0` to `1.0.1`.

## [1.0.0] - 2026-11-29

### Added
- Initial release of Recipe Card Studio (Chrome Manifest V3 extension).
- JSON-LD `Recipe` schema extraction in `background.js` with text fallback.
- Interactive studio workspace (`workspace.html`, `workspace.js`) supporting US Letter, 4x6, 3x5, and Phone Cook View formats with Classic and Editorial themes.
