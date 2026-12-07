# TASK.md — Current Task and Roadmap

> WHAT to do now. Detailed history lives in `git log`. User requests during conversation
> take precedence — report discrepancies before acting.

---

## Active Task

### [01.3] OneTab-Style Tab Capture & Workspace JSON Import/Export Polish

Add OneTab-style "Send all open tabs to TabDock group" capture from the popup and polish workspace JSON import/export (file download/upload and validation feedback).

- [ ] Extend `TabCaptureAdapter` and extension adapter to list and close/capture open tabs in the current browser window.
- [ ] Add "Send all open tabs to TabDock group" action in `PopupApp.svelte` and `TabDockStore` with group creation/selection.
- [ ] Polish workspace JSON import/export in `SettingsPanel.svelte` (file download/upload + validation) with unit and component tests.

---

## Completed Tasks Log

| Task   | Title                                                               | Commit(s) | Date       |
| ------ | ------------------------------------------------------------------- | --------- | ---------- |
| [00.0] | Initial scaffolding (ADD greenfield)                                | `initial` | 2026-12-02 |
| [00.1] | Project Bootstrap & Stack Setup (WXT + Svelte 5 + TS + Tailwind v4) | `b64a719` | 2026-12-02 |
| [01.1] | Harden MV3 Header Unblocking & Origin Permissions                   | `0ece5a9` | 2026-12-07 |
| [01.2] | Group Reordering, Service Edit View-in-Stage, and Idle Auto-Sleep   | `82ab6aa` | 2026-12-07 |

---

## Backlog (Upcoming, in priority order)

- [ ] **[02.1]** Service health indicator (optional reachability ping via background worker) & keyboard command palette (`Ctrl+K`) — `[ui]`
- [ ] **[03.1]** Phase 2 Tauri v2 Desktop Shell (`WebviewBuilder` multi-webview adapter + `data_directory`/`data_store_identifier` isolation) — `[desktop]`
- [ ] **[03.2]** Phase 2 Bitwarden / Vaultwarden CLI (`bw` / `rbw`) Rust bridge + active WebView autofill & TOTP copy — `[desktop]`

---

## Release / Cycle Wrap-up (Not the next task)

Release/tag only with explicit human request. When triggered, the ID is `[99.1]`. Do not number feature, hygiene, or CI tasks as `99.x`. Do not calculate next task ID from this section.

---

## Future Backlog / Ideas (Unprioritized)

- Optional local reverse-proxy companion for headless/mobile access to the same `WorkspaceSnapshotV1`.
- Firefox Multi-Account Containers bridge for Phase 1 profile isolation.
