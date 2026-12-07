# TASK.md — Current Task and Roadmap

> WHAT to do now. Detailed history lives in `git log`. User requests during conversation
> take precedence — report discrepancies before acting.

---

## Active Task

_(No active task — all planned roadmap items are complete; ready for next milestone or `[99.1]` release wrap-up on human instruction.)_

---

## Completed Tasks Log

| Task   | Title                                                               | Commit(s) | Date       |
| ------ | ------------------------------------------------------------------- | --------- | ---------- |
| [00.0] | Initial scaffolding (ADD greenfield)                                | `initial` | 2026-12-02 |
| [00.1] | Project Bootstrap & Stack Setup (WXT + Svelte 5 + TS + Tailwind v4) | `b64a719` | 2026-12-02 |
| [01.1] | Harden MV3 Header Unblocking & Origin Permissions                   | `0ece5a9` | 2026-12-07 |
| [01.2] | Group Reordering, Service Edit View-in-Stage, and Idle Auto-Sleep   | `82ab6aa` | 2026-12-07 |
| [01.3] | OneTab-Style Tab Capture & Workspace JSON Import/Export Polish      | `ae9a3ab` | 2026-12-07 |
| [02.1] | Service Health Indicator & Keyboard Command Palette (`Ctrl+K`)      | `fc1d94f` | 2026-12-07 |
| [03.1] | Phase 2 Tauri v2 Desktop Shell (`cargo check` deferred: no Rust)    | `045ebb0` | 2026-12-07 |
| [03.2] | Workspace & Popup UI wired to `TabDockStore` & `TauriSurfaceHost`   | `bd29900` | 2026-12-07 |
| [03.3] | Bitwarden / rbw Rust bridge, `VaultAdapter`, & `VaultPanel`         | `ae9a329` | 2026-12-07 |
| [04.1] | Metrics & Telemetry Layer (Core + Adapters, JSONL + `sysinfo`)      | `pending` | 2026-12-07 |

---

## Backlog (Upcoming, in priority order)

_(No remaining backlog tasks — ready for next milestone or release wrap-up.)_

---

## Release / Cycle Wrap-up (Not the next task)

Release/tag only with explicit human request. When triggered, the ID is `[99.1]`. Do not number feature, hygiene, or CI tasks as `99.x`. Do not calculate next task ID from this section.

---

## Future Backlog / Ideas (Unprioritized)

- Optional local reverse-proxy companion for headless/mobile access to the same `WorkspaceSnapshotV1`.
- Firefox Multi-Account Containers bridge for Phase 1 profile isolation.
