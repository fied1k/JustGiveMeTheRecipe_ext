# Just Give Me The Recipe

**Version:** 1.3.2

A Chrome Manifest V3 extension for **Chrome Browser on Windows and Mac** that turns any recipe webpage or pasted recipe text into a clean, printable recipe card or mobile-friendly cook view.

## Features

- **Multiple Card Formats**: Index cards stay at true size, and longer recipes continue on more full-size cards.
  - **Phone Cook View** (`390px` single-column layout)
  - **3x5 Index Card** (`5" x 3"` landscape)
  - **4x6 Index Card** (`6" x 4"` landscape)
  - **5x7 Card** (`7" x 5"` landscape)
  - **8x11 Page / US Letter** (`8.5" x 11"`)
- **Ingredient Unit Conversions**: Switch ingredients between **As Written**, **Weight (g)**, and **Volume (US)** using ingredient-specific density estimates.
- **Color Themes & Dyslexia-Friendly Fonts**: Choose from 11 color themes (`Classic Cream`, `Editorial Clean`, `Soft Oat (Low-Glare)`, `Botanical Sage`, `Heirloom Terracotta`, `Midnight Kitchen`, `Blue Enamel`, `Red Gingham`, `Lemon Butter`, `Beet Pink`, `Chalkboard`) and 7 fonts, including bundled offline dyslexia-friendly fonts (**OpenDyslexic**, **Atkinson Hyperlegible**, **Lexend**, and **Verdana**) alongside standard serif/sans/slab options.
- **A Matching Kitchen Look**: Each theme has its own on-screen background and sidebar color, with satin buttons. Printed pages and cards are unchanged.
- **Saved Default Theme & Font**: Open **Settings** and click **Make these my defaults** to keep your preferred color theme, font, and measures across sessions.
- **Virtual Recipe Box**: Save recipes in browser storage with **Save this recipe** or the star, then reopen them from the recipe list.
- **Resume Where You Left Off**: The workspace opens the last recipe you edited, or loads the sample tortilla recipe if no recipe has been used yet.
- **Phone-First Reading**: Phone Cook View is the default format when the workspace opens.
- **Interactive Editor**: Edit title, times, yield, ingredients, instructions, and notes directly in the workspace sidebar with live preview.

## Project Structure

- `manifest.json` — Chrome Extension (Manifest V3) configuration
- `background.js` — Service worker that extracts recipe data from the active tab and opens the workspace
- `skin.css` — On-screen look: satin buttons and a background and sidebar color for each theme
- `images/` — Sidebar logo and theme backgrounds
- `themes.css` — Shared `@font-face` declarations, color themes, and font family definitions
- `workspace.html` — Studio UI, print/card layout styles, and preview stage
- `workspace.js` — Recipe parsing, card rendering, typography scaling, and format/theme/font controls
- `unit-conversions.js` — Ingredient measurement parsing and volume/weight conversion helpers
- `icons/` — Extension toolbar and page icons (`16`, `32`, `48`, `128` px)
- `store-assets/` — Chrome Web Store screenshots (1280x800) and small promo tile (440x280); not packaged into the extension
- `fonts/` — Bundled `.woff2` files for OpenDyslexic, Atkinson Hyperlegible, and Lexend
- `tests/` — Unit tests for JSON-LD extraction and ingredient unit conversions
- `.gitignore` — Excludes signing keys, archives, dependencies, and local scratch directories

## Installation

**[Now on Chrome Web Store!](https://chromewebstore.google.com/detail/just-give-me-the-recipe/phlfbibgkcihlbcaaponmhcpplmnejgi)**

### ~~Load Unpacked Extension~~

1. ~~Open `chrome://extensions/` in Chrome.~~
2. ~~Enable **Developer mode** (top-right toggle).~~
3. ~~Click **Load unpacked** and select the `JustGiveMeTheRecipe` folder.~~
4. ~~Navigate to any recipe page and click the **Just Give Me The Recipe** toolbar icon.~~
