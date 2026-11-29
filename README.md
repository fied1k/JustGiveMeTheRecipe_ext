# JustGiveMeTheRecipe

**Version:** 1.0.7

A Chrome Manifest V3 extension for **Chrome Browser on Windows and Mac** that turns any recipe webpage or pasted recipe text into a clean, printable recipe card or mobile-friendly cook view.

## Features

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
- `.gitignore` — Excludes `.pem` signing keys

## Installation

### Option 1: Load Unpacked Extension (Recommended)

1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `JustGiveMeTheRecipe` folder.
4. Navigate to any recipe page and click the **JustGiveMeTheRecipe** ("Card This Recipe") toolbar icon.

### Option 2: Install from a `.crx` File

1. Download or locate the `JustGiveMeTheRecipe.crx` file.
2. Open `chrome://extensions/` in Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Drag and drop `JustGiveMeTheRecipe.crx` onto the `chrome://extensions/` page.
5. Click **Add extension** when prompted.
