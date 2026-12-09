# Prompt 7 — MV3 Extension Quick-Capture Popup (`PopupApp.svelte`)

Refactor `src/ui/PopupApp.svelte` (mounted by `entrypoints/popup/main.ts` inside `entrypoints/popup/index.html`) to match the Tablyn tactile OKLCH design system and Svelte 5 runes guardrails.

## Screen & Navigation

- **Screen Name:** Browser Extension Popup
- **Entrypoint:** `entrypoints/popup/index.html` -> `src/ui/PopupApp.svelte` (compact `w-80` browser action surface)
- **User Goal:** Inspect the current browser tab, save it or capture all open window tabs into a TabDock group in 1 click (OneTab-style), or jump straight into the full TabDock Workspace tab.
- **Entities:** `CapturedTabInfo`, `ServiceGroup`, `TabDockStore`, `WorkspaceAdapters`.

## Main Regions & Actions

1. **Popup Header:**
   - Brand title (`TabDock`) + compact live summary (`{store.services.length} services · {openTabsCount} open tabs`, `tabular-nums`).
   - Primary tactile CTA: `Open Workspace` (`adapters.tabCapture.focusOrOpenWorkspace()`).
2. **Active Tab & Capture Card (`bg-surface`, `--radius-card`, `--card-shadow`):**
   - **Active Tab Preview Row:** Shows active tab title (truncated safely with tooltip/title) and hostname preview, or `No capturable tab` when `activeTab === null` (e.g., `chrome://` or `about:` pages).
   - **Target Group Selector:** Styled `<select>` (`controls.css` or `bits-ui` Select) bound to `selectedGroupId` listing `store.groups`.
   - **Primary Action Pair:**
     - `Save Tab` (disabled when `!activeTab` or busy; calls `store.addService(...)`).
     - `Capture All` (disabled when `openTabsCount === 0` or busy; calls `store.captureTabsToGroup(...)` and optionally closes captured tabs when `closeAfterCapture` is on).
   - **Close-on-Capture Switch:** Styled `role="switch"` / `.switch` control toggling `closeAfterCapture`.
3. **Inline Feedback Footer:**
   - Displays concise success feedback (`Saved "..."` / `Captured N tab(s)`) or error feedback (`role="alert"`, `--danger-soft` / `--danger`) without shifting popup width.

## States to Support

- **Initial Loading:** Brief skeleton or disabled action state until `store.load()`, `getActiveTab()`, and `listWindowTabs()` resolve.
- **No Capturable Active Tab (`activeTab === null`):** Disables `Save Tab` gracefully while keeping `Capture All` and `Open Workspace` usable.
- **Submitting / Capturing (`busy`):** Disables action buttons to prevent duplicate captures.
- **Success & Error Feedback:** Distinct semantic tones (`--success-soft` vs. `--danger-soft`).

## Visual & Accessibility Requirements

- Ensure `entrypoints/popup/index.html` loads `theme-boot.js` (`data-prefix="tabdock"`) synchronously in `<head>` so the popup immediately matches the workspace's chosen Tablyn palette, scheme, brand accent, density, and accessibility flags (`data-solid`, `data-contrast`).
- Integer Tailwind spacing steps only, `tabular-nums` on counts, explicit `<label for>`, and `<= 200` LOC.

## Carry-Forward Context

- **Shell & Entrypoint:** Independent compact `w-80` MV3 extension popup sharing `src/ui/app.css`, `theme-boot.js` (`data-prefix="tabdock"`), and `TabDockStore`.
- **Tokens & Controls:** Tablyn OKLCH 4-tier tokens (`--canvas`, `--surface`, `--button-bg`, `--line`), `controls.css` / `bits-ui`, nested radii.
- **Existing Screens:** Full workspace suite (`WorkspaceApp`, `Sidebar*`, `SurfaceStage` with slim service strip, `ServiceForm`, `CommandPalette`, `SettingsPanel*`, `MetricsPanel*` with `layerchart`, `VaultPanel*`) + `PopupApp.svelte`.
- **Shared State:** `TabDockStore` initialized with `createExtensionAdapters()`, `tabCapture.getActiveTab()`, `tabCapture.listWindowTabs()`, `tabCapture.closeTabs()`, `tabCapture.focusOrOpenWorkspace()`.
- **Stable Decisions:** Svelte 5 runes, `<= 250` LOC/file, zero raw colors, zero direct `chrome.*` imports in `src/ui/`.

## Change Boundary

- **Adds / Updates:** Refactors `src/ui/PopupApp.svelte`, updates `entrypoints/popup/index.html` for `theme-boot.js` + `viewport-fit=cover`, and updates popup tests.
- **Must Not Change:** `TabCaptureAdapter` contract, MV3 background sync, or Workspace shell components.
