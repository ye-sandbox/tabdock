# TASK.md — Current Task and Roadmap

> WHAT to do now. Detailed history lives in `git log`. User requests during conversation
> take precedence — report discrepancies before acting.

---

## Active Task

### [90.2] Segregate `WorkspaceAdapters` Ports & Remove `"now"` Timestamp Sentinel

Separate `ExternalNavigationAdapter` from optional `tabCapture` and `framePolicy` ports, remove stubbed/no-op Tauri adapters, guard tab-capture UI/store call sites, and replace the `"now"` literal timestamp sentinel in Tauri IPC/adapters.

- [ ] Separate `ExternalNavigationAdapter` (`openExternalTab`, `focusOrOpenWorkspace`) from optional `tabCapture?: TabCaptureAdapter` and make `framePolicy?: FramePolicyAdapter` optional in `src/core/ports.ts`.
- [ ] Remove no-op `TauriFramePolicyAdapter` and stubbed tab methods in `src/adapters/tauri/`, and guard tab-capture UI/store call sites.
- [ ] Replace `"now"` literal timestamp sentinel in `src-tauri/src/lib.rs` and `src/adapters/tauri/{health-check.ts,metrics.ts}`.
- [ ] Update `.agent/NOTES.md` Active Contracts.
- [ ] Pass `pnpm test`, `pnpm run check`, `pnpm run lint`, and `pnpm run build`.

---

## Completed Tasks Log

| Task   | Title                                                                 | Commit(s) | Date       |
| ------ | --------------------------------------------------------------------- | --------- | ---------- |
| [00.0] | Initial scaffolding (ADD greenfield)                                  | `initial` | 2026-12-02 |
| [00.1] | Project Bootstrap & Stack Setup (WXT + Svelte 5 + TS + Tailwind v4)   | `b64a719` | 2026-12-02 |
| [01.1] | Harden MV3 Header Unblocking & Origin Permissions                     | `0ece5a9` | 2026-12-07 |
| [01.2] | Group Reordering, Service Edit View-in-Stage, and Idle Auto-Sleep     | `82ab6aa` | 2026-12-07 |
| [01.3] | OneTab-Style Tab Capture & Workspace JSON Import/Export Polish        | `ae9a3ab` | 2026-12-07 |
| [02.1] | Service Health Indicator & Keyboard Command Palette (`Ctrl+K`)        | `fc1d94f` | 2026-12-07 |
| [03.1] | Phase 2 Tauri v2 Desktop Shell (`cargo check` deferred: no Rust)      | `045ebb0` | 2026-12-07 |
| [03.2] | Workspace & Popup UI wired to `TabDockStore` & `TauriSurfaceHost`     | `bd29900` | 2026-12-07 |
| [03.3] | Bitwarden / rbw Rust bridge, `VaultAdapter`, & `VaultPanel`           | `ae9a329` | 2026-12-07 |
| [04.1] | Metrics & Telemetry Layer (Core + Adapters, JSONL + `sysinfo`)        | `69e7f87` | 2026-12-07 |
| [90.1] | Split `src/core/i18n.ts` & Centralize Domain Constants / Pure Helpers | `d7edcb7` | 2026-12-09 |

---

## Backlog (Upcoming, in priority order)

- **`[90.3]` Decompose `TabDockStore` (`src/core/workspace.svelte.ts`) & Unify Service Teardown** _(depends on `[90.1]`, `[90.2]`)_: Extract cohesive modules under `src/core/workspace/` (`teardown.ts`, `lifecycle.ts`, `health-metrics.ts`, `snapshot.ts`), keeping `TabDockStore` as a lean Svelte 5 reactive facade; unify duplicated teardown across `removeService`, `sleepService`, `sleepAllUnpinned`, `sleepIdleServices`, and `removeGroup` (fixing the `healthByServiceId` / `metricsByServiceId` leak on `removeGroup({ deleteServices: true })`) with regression tests.
- **`[90.4]` Consolidate Shared UI Primitives & Coalesce Tauri Bounds Sync** _(depends on `[90.1]`)_: Extract `focusOnMount` into `src/ui/utils/dom.ts` (replacing 5 copies across `CommandPalette`, `VaultUnlockForm`, `ServiceForm`, `Sidebar`, `GroupSettingsModal`), extract `ModalShell.svelte` (replacing duplicated modal wrappers, `Escape` capture listeners, and `pushModal`/`popModal` pairs in `GroupSettingsModal` and `PasswordGeneratorModal`), and coalesce redundant `stageBounds` -> `openSurface` IPC calls in `src/ui/WorkspaceApp.svelte`.
- **`[90.5]` Modularize Rust Backend (`src-tauri/src/lib.rs` & `vault.rs`) & Cache Vault CLI Provider** _(depends on `[90.2]`; `cargo check` requires Rust toolchain)_: Split `src-tauri/src/lib.rs` into `workspace.rs`, `health.rs`, `metrics.rs`, and `webview.rs` (sharing a `position_and_show_webview` helper between `open_service_webview` and `focus_service_webview`); cache `VaultProvider` inside `VaultState`, extract `bw`/`rbw` provider submodules, and move inline autofill JS to `include_str!("autofill.js")`.

---

## Release / Cycle Wrap-up (Not the next task)

Release/tag only with explicit human request. When triggered, the ID is `[99.1]`. Do not number feature, hygiene, or CI tasks as `99.x`. Do not calculate next task ID from this section.

---

## Future Backlog / Ideas (Unprioritized)

- Optional local reverse-proxy companion for headless/mobile access to the same `WorkspaceSnapshotV1`.
- Firefox Multi-Account Containers bridge for Phase 1 profile isolation.
