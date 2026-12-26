# Copilot Instructions

## Project summary

Just Give Me The Recipe is a Chrome Manifest V3 extension written in plain JavaScript, HTML and CSS, with bundled WOFF2 fonts. The extension itself has no runtime dependencies and no compile step. `package.json` holds the test and validation scripts and their dev dependencies.

The extension action:

1. `background.js` injects `grabRecipe()` into the active tab. It reads JSON-LD, then Microdata, then falls back to page text. PDF tabs are flagged for copy and paste.
2. The result is saved in `chrome.storage.local` under a `recipe_*` key (the newest five are kept).
3. `workspace.html?rid=...` opens for editing and printing.

## Files

- `workspace.html`: UI and card/print CSS.
- `workspace.js`: rendering, card pagination, pasted-text parsing, recipe box, saved defaults.
- `themes.css`: font faces, color themes and font families.
- `unit-conversions.js`: weight and volume conversion.
- `skin.css`: the on-screen look (satin buttons, and a background and sidebar colour per theme). Screen only.
- `images/`: the sidebar logo and theme backgrounds. They ship in the ZIP.
- `tests/`: unit tests for extraction and conversions.

## Build and test

- Unit tests: `npm test`
- Submission checks: `npm run validate:submission`
- Release package: `.\Build-Release.ps1`
- Manual check: load unpacked from the repository root in `chrome://extensions/`. Note that removing an unpacked extension erases its saved recipes.

## Conventions

- Keep the extension dependency-free and loadable as an unpacked extension.
- Inject extraction code only through `chrome.scripting.executeScript`.
- Formats: Phone Cook View, 3x5, 4x6, 5x7 and US Letter. A new format needs a `FORMAT_CONFIG` entry and matching CSS.
- Index cards keep true size and fixed text size; long recipes continue on more cards (`buildIndexCards()`).
- Themes use `theme-*` classes and fonts use `font-*`.
- Instruction subheadings are written as `**text**`.
- Saved defaults cover theme, font and measures, in `chrome.storage.local` and in `localStorage`.
- Never commit `*.pem`, `*.crx` or `*.zip`.

## Release steps

Run these before a Git push or GitHub release. Do all of them.

1. Version: `manifest.json` is the only source. `.\Build-Release.ps1` raises the patch number, builds the ZIP, updates the README version line and sets the Android app (`../JustGiveMetheRecipeApp2`) to the same version. For a minor or major release, set `version` and `version_name` in `manifest.json` first, then run `.\Build-Release.ps1 -SkipVersionBump`.
2. Changelog: follow `../.agents/skills/changelog-generator/SKILL.md` to draft the entry from git commits since the last release. Add it to the top of `CHANGELOG.md` in the existing format: `## [x.y.z] - YYYY-MM-DD` with Added, Changed, Fixed or Removed.
3. README: the script updates the `**Version:**` line. Update any feature that changed. Do not add a "One-Click Web Extraction" section or bullet.
4. Run `npm test` and `npm run validate:submission`. Stop if either fails.
5. Check the ZIP holds only files the extension needs (no notes, backups or source images).
6. Commit, then attach `release/jgmtr-extension-v<version>.zip` to the GitHub release.
