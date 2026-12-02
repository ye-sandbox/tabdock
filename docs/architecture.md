# TabDock — Technical Architecture & Migration Design

This document defines the runtime architecture, hexagonal adapter boundaries, and the exact contract mapping between **Phase 1 (MV3 Browser Extension)** and **Phase 2 (Tauri v2 Desktop)**.

---

## 1. Hexagonal Layering

```text
src/
  core/
    types.ts              # Portable WorkspaceSnapshotV1 schema and domain types
    ports.ts              # Runtime interfaces (StorageAdapter, FramePolicyAdapter, TabCaptureAdapter)
    rules.ts              # Pure URL normalization & origin extraction
    workspace.svelte.ts   # Reactive TabDockStore (Svelte 5 Runes)
  ui/
    WorkspaceApp.svelte   # Single-tab shell (Sidebar + non-overlapping Stage)
    PopupApp.svelte       # Quick tab capture & workspace launcher
    components/           # Pure UI components consuming TabDockStore via Svelte context
  adapters/
    extension/            # Phase 1 browser runtime (chrome.storage, declarativeNetRequest, chrome.tabs)
    tauri/                # (Planned Phase 2) invoke()-backed adapters for Rust core
```

### Design Rules

1. `src/core/` and `src/ui/` MUST NOT import `chrome.*`, `browser.*`, or `@tauri-apps/*` directly.
2. All persistence, tab/window orchestration, and header/webview policy changes pass through `WorkspaceAdapters` (`src/core/ports.ts`).
3. Domain mutations execute inside `TabDockStore` methods (`src/core/workspace.svelte.ts`), never scattered inside Svelte components.

---

## 2. Non-Overlapping Stage Layout Invariant

Tauri v2 native child WebViews (`WebviewBuilder`) are rendered by OS window surfaces (WebView2, WebKitGTK, WKWebView) and cannot be covered by HTML/CSS `z-index` overlays.

To ensure zero UI redesign when migrating to Tauri:

- The workspace splits strictly into two non-overlapping regions: a fixed-width `Sidebar` and a rectangular `Stage`.
- Forms (`ServiceForm.svelte`), settings/backups (`SettingsPanel.svelte`), and future Bitwarden/command panels replace the `Stage` content (`stageMode !== 'surface'`) instead of floating as modal overlays over the active viewport.

---

## 3. Adapter Mapping: Phase 1 vs. Phase 2

| Capability                         | Phase 1: MV3 Extension                                                                                              | Phase 2: Tauri v2 Desktop                                                                                                                                           |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Persistence (`StorageAdapter`)** | `chrome.storage.local` (`WORKSPACE_STORAGE_KEY`)                                                                    | `tauri-plugin-store` / SQLite in Rust using identical `WorkspaceSnapshotV1` JSON                                                                                    |
| **Surface Rendering**              | Mounted `<iframe src>` elements; pinned inactive surfaces hidden via CSS (`hidden`), sleeping surfaces unmounted    | `window.add_child(WebviewBuilder::new(...))` positioned via `ResizeObserver` bounds; sleeping destroys child WebView while keeping `data_directory` cookies on disk |
| **Frame / Auth Compatibility**     | `ChromeFramePolicyAdapter` strips `X-Frame-Options` & `CSP` via `declarativeNetRequest`; `openMode: 'tab'` fallback | Native top-level WebViews ignore iframe restrictions and support `SameSite=Strict` cookies and OAuth redirects natively                                             |
| **Session Isolation**              | Shared browser profile cookies                                                                                      | `data_directory` (Windows/Linux) and `data_store_identifier` (macOS 14+) per service                                                                                |
| **Bitwarden Integration**          | Official Bitwarden browser extension                                                                                | Rust backend invokes `bw` / `rbw` CLI (holding `BW_SESSION` in Rust memory) and fills active WebView forms via `webview.eval(...)` + TOTP clipboard                 |
| **OS Cross-Platform Notes**        | Identical Chromium/Firefox behavior on Win/Linux/macOS                                                              | Windows uses WebView2 (Chromium); Linux (WebKitGTK) and macOS (WKWebView) require OS-specific stacking/resize handling for child WebViews                           |

---

## 4. Data Portability (`WorkspaceSnapshotV1`)

Both runtimes read and write the same versioned JSON contract (`WorkspaceSnapshotV1`):

- Users can export their full workspace configuration (`groups`, `services`, `pinned`, `openMode`, `sleepPolicy`) from Phase 1 (`Settings -> Export JSON`) and import it directly into Phase 2 without data migration.
