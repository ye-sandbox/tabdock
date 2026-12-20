# Helm — Evolution Blueprint & Handoff Specification

> **Status:** Approved concept — planned as a new repository (`~/github/ye-sandbox/helm`).
> **Relationship to TabDock:** `tabdock` remains intact as the MV3 browser extension / companion tab-capture tool. `helm` is the Tauri v2 desktop evolution that embeds TabDock as its `Dock` module alongside broader personal, homelab, and AI modules.

---

## 1. Product Inspirations

### [Glance](https://github.com/glanceapp/glance)

Primary reference for dashboard information architecture, composability, and feel:

- **Lightweight & fast:** Low idle footprint and near-instant page switches.
- **Multi-page / top-level tabs:** Organize workflows across dedicated pages (`Home`, `Dock`, `Status`, `Tokens`, `Subscriptions`, `Hermes`, `Vault`).
- **Flexible column layouts:** Configurable column sizes (e.g., `small` / `full`) and stacked widget groups instead of rigid one-size-fits-all grids.
- **Composable widgets:** Mix built-in modules (server stats, service health, AI usage, renewals, feeds) with custom API/template widgets later.
- **Declarative config philosophy:** Drive page layout, enabled modules, column sizing, and widget placement from a typed declarative configuration file.
- **Strong themeability:** Semantic token system supporting calm default themes, dark/light schemes, custom themes, and optional user CSS overrides.

### PC Hub

Secondary reference for focused utility views and desktop ergonomics:

- Clean top-level module navigation bar with global search (`Ctrl+K`).
- Dedicated **AI Tokens** screen (today vs. historical totals, 7-day / 30-day usage bars, per-model breakdown, top conversations table, manual log refresh with timestamp).

> **Note on Visual Direction:** The early interactive HTML mockup validated functional scope only; `helm`'s visual design should be re-derived from scratch with Glance-inspired density, clarity, and themeability in mind.

---

## 2. Core Architectural Invariants (Carried Over from TabDock)

1. **Tauri v2 First:** Desktop shell owns native capabilities (`WebviewBuilder`, local filesystem log parsing, `sysinfo` telemetry, and OS keychain/CLI secret handling). The `tabdock` MV3 extension acts as an optional companion for tab capture (`WorkspaceSnapshotV1` JSON export/import).
2. **Hexagonal Adapter Boundary:** Domain core and UI depend exclusively on typed ports. Modules ship with `Mock` or local-fallback adapters first so `helm` runs cleanly before external APIs are configured.
3. **Non-Overlapping Surface Viewport:** Native child WebViews (`Dock`, or embedded `Hermes` if hosted as a WebView) cannot sit beneath HTML `z-index` overlays. Switching modules, opening `Ctrl+K`, settings, or `Vault` hides the active native WebView and switches the main stage mode.
4. **Secrets Strictly in Rust:** API tokens (Uptime Kuma, Hermes, future providers) and `BW_SESSION` stay exclusively inside the Rust backend / OS keychain and never enter frontend storage or exported config snapshots.

---

## 3. Initial Module Set & First 5 Real Adapters

All modules are registered via a declarative Module Registry (toggleable, orderable, route-addressed):

| Priority | Adapter / Module                   | Data Source / Implementation                                              | Notes                                                                                                                    |
| :------: | :--------------------------------- | :------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------- |
|    1     | **`Dock` + `Vault`**               | Port from `tabdock` (`webview.rs`, `workspace.rs`, `health.rs`, `vault/`) | Immediate value on day 1; isolated WebView sessions, idle sleep/hibernation, and `bw`/`rbw` autofill.                    |
|    2     | **`TokenLogAdapter`**              | Rust local log parser (Antigravity, Claude Code, Codex, OpenCode, etc.)   | Populates `Tokens` with real local usage without requiring billing APIs or external keys.                                |
|    3     | **`SubscriptionsAdapter`**         | Local SQLite / versioned JSON CRUD                                        | Tracks SaaS, VPS, domains, and AI plans (cycle, currency, monthly/annual rollups, upcoming renewals surfaced on `Home`). |
|    4     | **`SystemTelemetryAdapter`**       | Extended `sysinfo` collector (from `tabdock`'s `metrics.rs`)              | Machine CPU, RAM, disk, and `helm` / WebView process-tree footprint.                                                     |
|    5     | **`UptimeKumaAdapter`**            | Read-only Uptime Kuma Status Page / API client with `health.rs` fallback  | Falls back seamlessly to local `health.rs` probes (`dnsMs`/`tcpMs`) when no Uptime Kuma endpoint is configured.          |
|    —     | **`HermesAdapter`** _(mock first)_ | Future HTTP / WebSocket bridge                                            | Starts behind a mock adapter until Hermes exposes a stable API contract; surfaces quick actions on `Home` and `Ctrl+K`.  |

---

## 4. Assets to Reuse from `tabdock`

| Source Path in `tabdock`                  | Target Role in `helm`                                                              |
| :---------------------------------------- | :--------------------------------------------------------------------------------- |
| `src-tauri/src/webview.rs`                | Native multi-WebView host for the `Dock` module                                    |
| `src-tauri/src/workspace.rs`              | `WorkspaceSnapshotV1` persistence                                                  |
| `src-tauri/src/health.rs`                 | Local HTTP/DNS/TCP health probe & fallback for `UptimeKumaAdapter`                 |
| `src-tauri/src/metrics.rs`                | JSONL event storage & base `sysinfo` collector for `SystemTelemetryAdapter`        |
| `src-tauri/src/vault/`                    | `bw`/`rbw` CLI bridge & `autofill.js`                                              |
| `src/core/ports.ts` & `src/core/types.ts` | Baseline hexagonal contracts and workspace domain types                            |
| `src/ui/styles/`                          | OKLCH semantic token foundation (to be refined for Glance-inspired layout/theming) |

---

## 5. Recommended Bootstrap Sequence (in the New `helm` Repo)

1. Initialize `~/github/ye-sandbox/helm` with Tauri v2 + Svelte 5 (forced runes) + TypeScript strict + Tailwind CSS v4 + `pnpm` + Vitest.
2. Copy/adapt the reusable `src-tauri/` modules and core contracts listed above.
3. Introduce the declarative **Module Registry** and **Glance-inspired multi-page / column-widget layout config**.
4. Implement the 5 real adapters in the priority order above, keeping `HermesAdapter` mocked until its API contract is ready.
5. Revisit visual design, widget density, and theme presets once real data flows through the adapters.
