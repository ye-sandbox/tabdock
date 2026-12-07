# TASK.md — Current Task and Roadmap

> WHAT to do now. Detailed history lives in `git log`. User requests during conversation
> take precedence — report discrepancies before acting.

---

## Active Task

### [01.2] Group Reordering, Service Edit View-in-Stage, and Idle Auto-Sleep Timer

Add drag/reorder support for groups, inline service editing inside the non-overlapping stage, and an AutoIDLE-style inactivity timer that automatically puts unpinned surfaces to sleep after a configurable idle window.

- [ ] Add `updateService` and `reorderGroups` actions in `TabDockStore` with persistence and frame-policy sync.
- [ ] Add service edit mode inside `ServiceForm.svelte` / stage view (non-overlapping layout invariant) and group reordering controls in `Sidebar.svelte`.
- [ ] Implement configurable idle auto-sleep timer in `TabDockStore` / workspace shell for unpinned services (`sleepPolicy: 'idle'`) with unit and component tests.

---

## Completed Tasks Log

| Task   | Title                                                               | Commit(s) | Date       |
| ------ | ------------------------------------------------------------------- | --------- | ---------- |
| [00.0] | Initial scaffolding (ADD greenfield)                                | `initial` | 2026-12-02 |
| [00.1] | Project Bootstrap & Stack Setup (WXT + Svelte 5 + TS + Tailwind v4) | `b64a719` | 2026-12-02 |
| [01.1] | Harden MV3 Header Unblocking & Origin Permissions                   | `0ece5a9` | 2026-12-07 |

---

## Backlog (Upcoming, in priority order)

- [ ] **[01.3]** Add OneTab-style "Send all open tabs to TabDock group" capture from popup and workspace JSON import/export polish — `[extension]`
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
