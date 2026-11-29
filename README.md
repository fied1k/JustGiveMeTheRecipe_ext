# Recipe Card Studio

**Version:** 1.0.2

A Chrome Manifest V3 extension that turns any recipe webpage (via JSON-LD `Recipe` schema extraction) or pasted recipe text into a clean, printable recipe card or mobile-friendly cook view.

## Features

- **One-Click Web Extraction**: Extracts structured recipe data (`name`, `prepTime`, `cookTime`, `totalTime`, `recipeYield`, `recipeIngredient`, `recipeInstructions`) from `application/ld+json` schemas on the active tab, with a plain-text fallback when no schema is found.
- **Multiple Card Formats**:
  - **US Letter** (`8.5" x 11"`)
  - **4x6 Index Card** (`6" x 4"`)
  - **3x5 Index Card** (`5" x 3"`)
  - **Phone Cook View** (`390px` single-column layout)
- **Themes & Typography**: Switch between **Classic** (serif) and **Editorial** (sans-serif) themes with automatic font-size and spacing adjustments to fit cards cleanly.
- **Interactive Editor**: Edit title, times, yield, ingredients, instructions, and notes directly in the workspace sidebar with live preview.

## Project Structure

- `manifest.json` — Chrome Extension (Manifest V3) configuration
- `background.js` — Service worker that extracts recipe data from the active tab and opens the workspace
- `workspace.html` — Studio UI, print/card layout styles, and preview stage
- `workspace.js` — Recipe parsing, card rendering, typography scaling, and format/theme controls
- `scripts/launch-dev.ps1` / `scripts/launch-dev.bat` — One-click Chrome dev launchers with `--load-extension`
- `.gitignore` — Excludes `.pem` signing keys and `.crx` build artifacts

## Installation (Unpacked Extension)

### Option A: One-Click Dev Launch (Windows)

Run `scripts/launch-dev.bat` (or `scripts/launch-dev.ps1`) to open Chrome with the extension preloaded in an isolated dev profile (`%LOCALAPPDATA%\RecipeCardStudio-ChromeProfile`).

### Option B: Manual Load in Chrome

1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `RecipeCardStudio` folder.
4. Navigate to any recipe page and click the **Recipe Card Studio** ("Card This Recipe") toolbar icon.
