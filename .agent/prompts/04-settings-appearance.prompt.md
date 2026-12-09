# Prompt 4 — Settings, Tablyn Appearance, Tab Capture & Backup Stage (`SettingsPanel.svelte`)

Refactor `src/ui/components/SettingsPanel.svelte` (`stageMode === 'settings'`) into modular `<= 250`-LOC section components under `src/ui/components/settings/` covering hibernation, health polling, approved Tablyn appearance persistence, OneTab-style tab capture, and JSON backups.

## Screen & Navigation

- **Screen Name:** Workspace Settings
- **Stage Mode:** `'settings'`
- **User Goal:** Configure idle auto-sleep and health polling intervals, customize Tablyn visual & accessibility preferences, capture open browser tabs into groups, and export/import `WorkspaceSnapshotV1` JSON.
- **Entities:** `WorkspaceSnapshotV1`, `ServiceGroup`, `TabCaptureAdapter`, `TablynTheme` (`data-prefix="tabdock"`).

## Main Regions & Actions

1. **Header (`SettingsPanel.svelte`):** Title (`Workspace Settings`), concise subtitle, and `Back to Stage` button (`store.setStageMode('surface')`).
2. **Lifecycle & Health Automation (`SettingsAutomationSection.svelte`):**
   - **Idle Auto-Sleep:** Numeric input (`0–1440` min, `0 = off`, `tabular-nums`) -> `store.setIdleSleepMinutes()`.
   - **Background Health Polling:** Numeric input / quick presets (`0 = manual`, `1`, `5`, `15`, `60` min, `tabular-nums`) -> `store.setHealthPollMinutes()`.
3. **Appearance & Accessibility (`SettingsAppearanceSection.svelte` — Approved):**
   - Subscribes to `window.TablynTheme` (persisted in `localStorage` under `tabdock-*` for zero-FOUC boot across Workspace and Popup; does NOT modify `WorkspaceSnapshotV1`).
   - Controls:
     - **Color Scheme:** Segmented control (`System` / `Dark` / `Light`).
     - **Palette Picker:** Styled select or compact swatch list for all 18 Tablyn palettes (highlighting `contrast` WCAG AAA and `colorblind`).
     - **Brand Accent:** 7 decoupled accents (`neutral`, `blue`, `emerald`, `violet`, `amber`, `rose`, `teal`).
     - **Density & Accessibility:** `Compact density`, `Solid surfaces (disable blur/grain)`, `Underline links`, `Font family` (including `legible`), and `Text scale` (`100%` / `112%` / `125%`).
4. **OneTab-Style Tab Capture (`SettingsCaptureSection.svelte`):**
   - Existing `tabCapture` flow: Target Group select OR New Group Name input, `Close tabs after capture` styled Switch, and `Capture Open Tabs` submit. Show non-error notice when `listWindowTabs()` returns empty in Tauri mode.
5. **Workspace JSON Backup (`SettingsBackupSection.svelte`):**
   - `Export JSON` (`store.exportSnapshotJson()`) with read-only monospace output + `Copy JSON` button.
   - `Import Snapshot` (`store.importSnapshotJson()`) with inline imported counts or parse error alert (`role="alert"`).

## States to Support

- **Success Feedback:** Per-section concise feedback banner (`--success-soft` / `--ink`).
- **Validation / Runtime Error:** Per-section `role="alert"` (`--danger-soft` / `--danger`) for malformed import JSON or capture errors.
- **Disabled Submit:** Disable `Import Snapshot` when textarea is empty/whitespace.

## Carry-Forward Context

- **Shell & Stage:** Collapsible sidebar + scrollable non-overlapping main stage (`max-w-3xl mx-auto p-6`).
- **Tokens & Controls:** Tablyn OKLCH tokens, `controls.css` / `bits-ui`, `tabular-nums`, integer spacing steps.
- **Existing Screens:** `WorkspaceApp`, `Sidebar*`, `SurfaceStage` (with slim service strip), `ServiceForm`, `CommandPalette`, `SettingsPanel*`.
- **Shared State:** `store.idleSleepMinutes`, `store.healthPollMinutes`, `store.groups`, `store.captureTabsToGroup()`, `store.exportSnapshotJson()`, `store.importSnapshotJson()`, `window.TablynTheme`.
- **Stable Decisions:** Appearance persisted locally via `theme-boot.js` (`WorkspaceSnapshotV1` frozen); Svelte 5 runes; `<= 250` LOC/file; zero overlays over live surfaces.

## Change Boundary

- **Adds / Updates:** Refactors `SettingsPanel.svelte`, creates `src/ui/components/settings/*.svelte`, wires `healthPollMinutes` and `TablynTheme`, updates tests.
- **Must Not Change:** `WorkspaceSnapshotV1` JSON schema or `TabCaptureAdapter` interface.
