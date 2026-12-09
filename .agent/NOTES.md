# NOTES.md — Active Contracts and Runtime Memory

> Stores the active runtime contracts (WHAT interacts with WHAT), live communication topology, and critical gotchas.
> Historical architectural decisions live in [`docs/adr/decisions.md`](../docs/adr/decisions.md).

---

## How to Use this File

1. **Read before planning.** Active contracts and gotchas here take precedence over unstated defaults.
2. **Keep this file lean:** Only store ACTIVE contracts, live topology, open technical debt, and critical gotchas.
3. **Architectural decisions:** Record in [`docs/adr/decisions.md`](../docs/adr/decisions.md). Do NOT accumulate historical decisions here to prevent context bloat.
4. **CRITICAL INVARIANT:** NEVER create task-specific headings (e.g., `## [Task XX.Y] Description` or `### [Task XX.Y]`) in `NOTES.md`.

---

## Active Contracts

### 1. Domain & Persistence Schema (`TabDockWorkspaceV1`)

Full TypeScript types live in `src/core/types.ts`.

| Entity / Contract       | Producer                  | Consumer                       | Schema / Invariant                                                                                                                                                                                                                       | Notes                                                                                                                               |
| ----------------------- | ------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `WorkspaceSnapshotV1`   | `TabDockStore`            | `StorageAdapter` / JSON Export | `{ version: 1, groups: ServiceGroup[], services: ServiceItem[], activeServiceId: string \| null, idleSleepMinutes?: number, updatedAt: string }`                                                                                         | Portable across Extension (`chrome.storage.local`) and future Tauri (`tauri-plugin-store` / SQLite)                                 |
| `ServiceItem`           | UI / Tab Capture          | `SurfaceHostAdapter`           | `{ id, groupId, name, url, pinned, openMode: 'embed' \| 'tab', sleepPolicy: 'never' \| 'idle', icon?, notes?, createdAt, updatedAt }`                                                                                                    | `id` is UUID; timestamps are UTC ISO-8601                                                                                           |
| `SurfaceSessionState`   | `SurfaceHostAdapter`      | `TabDockStore`                 | `{ serviceId, status: 'sleeping' \| 'loading' \| 'live' \| 'blocked', lastActiveAt: string \| null }`                                                                                                                                    | Pinned services stay `'live'` in hidden containers when inactive; unpinned can sleep                                                |
| `StorageAdapter`        | `src/adapters/extension/` | `TabDockStore`                 | `load(): Promise<WorkspaceSnapshotV1 \| null>`, `save(snapshot): Promise<void>`                                                                                                                                                          | Future Tauri adapter implements same interface                                                                                      |
| `FramePolicyAdapter`    | `src/adapters/extension/` | Background / Store             | `syncOrigins(urls: string[]): Promise<void>`                                                                                                                                                                                             | Updates MV3 `declarativeNetRequest` dynamic rules to strip `X-Frame-Options` & `CSP frame-ancestors` for registered service origins |
| `TabCaptureAdapter`     | `src/adapters/extension/` | Popup / Workspace              | `getActiveTab(): Promise<CapturedTabInfo \| null>`, `listWindowTabs(): Promise<CapturedTabInfo[]>`, `closeTabs(tabIds: number[]): Promise<void>`, `openExternalTab(url: string): Promise<void>`, `focusOrOpenWorkspace(): Promise<void>` | Isolates `chrome.tabs` calls from UI                                                                                                |
| `HealthCheckAdapter`    | `src/adapters/extension/` | `TabDockStore`                 | `checkUrl(url: string): Promise<HealthCheckResult>`                                                                                                                                                                                      | Pings service URLs via background worker (`tabdock:health-check`) with `AbortController` timeout; Tauri adds `dnsMs`/`tcpMs`        |
| `MetricsStorageAdapter` | `src/adapters/*/`         | `TabDockStore`                 | `loadEvents(): Promise<MetricsEventV1[]>`, `appendEvents(events)`, `compactEvents?(events)`                                                                                                                                              | Bounded JSONL event log (`tabdock:metrics:v1` in Extension, `app_data_dir/metrics.jsonl` in Tauri)                                  |
| `SystemMetricsAdapter`  | `src/adapters/tauri/`     | `TabDockStore`                 | `collectAppMetrics(): Promise<ProcessResourceMetrics \| null>`                                                                                                                                                                           | Tauri-only `sysinfo` process tree RSS/CPU telemetry (`null` in Extension mode)                                                      |
| `VaultAdapter`          | `src/adapters/tauri/`     | `VaultPanel.svelte`            | `getStatus()`, `unlock(password)`, `lock()`, `search(query, urlHint?)`, `copyTotp(itemId)`, `autofillService(serviceId, itemId)`                                                                                                         | Rust `bw`/`rbw` CLI bridge; `BW_SESSION` kept strictly in Rust memory; autofill injects via `webview.eval(...)`                     |

### 2. UI Layout & Tauri Portability Invariant

- **Non-Overlapping Surface Viewport:** Modals, settings forms, and add/edit service panels MUST NOT float as `z-index` overlays on top of the active embedded surface area. Render forms inside the sidebar or switch the main stage view (`stageMode: 'surface' | 'settings' | 'add-service' | 'edit-service' | 'command-palette' | 'vault'`). This guarantees compatibility with Phase 2 Tauri v2 native child WebViews.

---

## Gotchas & Pitfalls

- **MV3 `declarativeNetRequest` vs. Cookies:** Stripping `X-Frame-Options` and `Content-Security-Policy` allows most self-hosted UIs to render in an `<iframe>`, but services setting `SameSite=Strict` cookies or strict OAuth anti-framing checks may still fail authentication inside an iframe. Always keep `openMode: 'tab'` and an "Open in Browser Tab" fallback button accessible.
- **Extension Page Partitioning:** When embedded from `chrome-extension://` or `moz-extension://`, host permissions (`<all_urls>` or granted origins) affect whether third-party storage partitioning applies to the embedded service.
- **WXT & Svelte 5 Runes:** Keep `runes: true` in `svelte.config.js` (excluding `node_modules`) and keep `svelte >= 5.29` so `{@attach}` and runes compile uniformly across Vitest and WXT builds.

---

## Deliberate Technical Debt

| Debt                                                     | Rationale                                                                                             | Revisit When                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Per-service RAM/CPU telemetry omitted in Extension phase | Browser `<iframe>` shares the extension tab process; Chrome extensions cannot read per-iframe CPU/RAM | Phase 2 Tauri v2 Desktop (`[03.1]`) |
| Bitwarden native extension relied upon in Phase 1        | Zero-code reuse in browser; custom `bw`/`rbw` CLI integration only needed once running inside Tauri   | Phase 2 Tauri v2 Desktop (`[03.1]`) |
