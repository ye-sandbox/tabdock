# TASK.md — Current Task and Roadmap

> WHAT to do now. Detailed history lives in `git log`. User requests during conversation
> take precedence — report discrepancies before acting.

---

## Active Task

### [02.1] Service Health Indicator & Keyboard Command Palette (`Ctrl+K`)

Add optional reachability ping via the background worker and a keyboard command palette (`Ctrl+K`) for fast service switching and actions.

- [ ] Add background reachability check message/adapter and surface status indicator in `Sidebar.svelte`.
- [ ] Add `Ctrl+K` command palette in `WorkspaceApp.svelte` (non-overlapping or stage-safe) to filter/switch services and trigger workspace actions.
- [ ] Add unit and component tests for health status updates and keyboard command palette navigation.

---

## Completed Tasks Log

| Task   | Title                                                               | Commit(s) | Date       |
| ------ | ------------------------------------------------------------------- | --------- | ---------- |
| [00.0] | Initial scaffolding (ADD greenfield)                                | `initial` | 2026-12-02 |
| [00.1] | Project Bootstrap & Stack Setup (WXT + Svelte 5 + TS + Tailwind v4) | `b64a719` | 2026-12-02 |
| [01.1] | Harden MV3 Header Unblocking & Origin Permissions                   | `0ece5a9` | 2026-12-07 |
| [01.2] | Group Reordering, Service Edit View-in-Stage, and Idle Auto-Sleep   | `82ab6aa` | 2026-12-07 |
| [01.3] | OneTab-Style Tab Capture & Workspace JSON Import/Export Polish      | `pending` | 2026-12-07 |

---

## Backlog (Upcoming, in priority order)

- [ ] **[03.1]** Phase 2 Tauri v2 Desktop Shell (`WebviewBuilder` multi-webview adapter + `data_directory`/`data_store_identifier` isolation) — `[desktop]`
- [ ] **[03.2]** Phase 2 Bitwarden / Vaultwarden CLI (`bw` / `rbw`) Rust bridge + active WebView autofill & TOTP copy — `[desktop]`

---

## Release / Cycle Wrap-up (Not the next task)

Release/tag only with explicit human request. When triggered, the ID is `[99.1]`. Do not number feature, hygiene, or CI tasks as `99.x`. Do not calculate next task ID from this section.

---

## Future Backlog / Ideas (Unprioritized)

- Optional local reverse-proxy companion for headless/mobile access to the same `WorkspaceSnapshotV1`.
- Firefox Multi-Account Containers bridge for Phase 1 profile isolation.
