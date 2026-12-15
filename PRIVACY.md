# Privacy Policy for JustGiveMeTheRecipe

**Effective Date:** December 15, 2026

**JustGiveMeTheRecipe** ("the Extension") is a Chrome Manifest V3 extension that formats recipes into a clean, printable notebook workspace. Your privacy is respected by design: the Extension operates **100% locally** in your browser and does not collect, transmit, sell, or share any personal or browsing data.

## 1. Data We Do Not Collect
JustGiveMeTheRecipe does **not** collect, transmit, or store on external servers:
- Personally identifiable information (name, email, address, etc.)
- Authentication, financial, health, or location data
- Web browsing history or background user activity
- Analytics, telemetry, or crash reports

## 2. How Permissions Are Used Locally
- **`activeTab` & `scripting`:** Used only when you explicitly click the **JustGiveMeTheRecipe** toolbar icon. The Extension reads recipe content (such as JSON-LD, Microdata, or visible page text) from the currently active tab to display it in your local `workspace.html` view.
- **`storage`:** Used via `chrome.storage.local` (with `localStorage` fallback) to pass the extracted recipe to the workspace, remember your preferred theme and font, restore your last edited recipe, and save recipes in your local **Virtual Recipe Box**. All stored data remains on your device and can be cleared at any time by removing recipes in the workspace or uninstalling the Extension.

## 3. Third-Party Services & Remote Code
- All HTML, CSS, JavaScript, and font files (`.woff2`) are bundled directly inside the Extension package.
- The Extension does not load remote code or communicate with external APIs or third-party trackers.

## 4. Contact
If you have questions about this Privacy Policy or the Extension, please open an issue at:
https://github.com/fied1k/JustGiveMeTheRecipe_ext/issues
