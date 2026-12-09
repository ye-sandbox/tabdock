# Prompt 3 — Keyboard-First Command Palette Stage (`CommandPalette.svelte`)

Refactor `src/ui/components/CommandPalette.svelte` (`stageMode === 'command-palette'`, toggled via `Ctrl+K` / `Cmd+K` or sidebar button) into a fast, tactile, keyboard-first stage switcher.

## Screen & Navigation

- **Screen Name:** Command Palette
- **Stage Mode:** `'command-palette'` (replaces main stage — NEVER a floating `z-index` modal over WebViews)
- **User Goal:** Jump to any registered service or run workspace commands with zero mouse movement and zero animation latency.
- **Entities:** `ServiceItem`, `SurfaceStatus`, `ServiceHealthState`, `StageMode`.

## Main Regions & Actions

1. **Palette Container (`max-w-xl`, centered in `--canvas` stage):**
   - Framed card (`bg-surface`, `--radius-panel`, `--card-shadow`) with zero entrance/exit animation (`transition: none` — per Tablyn motion gate, 100+/day keyboard shortcut actions MUST be instantaneous).
   - **Search Header:** Leading `Search` icon (`aria-hidden="true"`), auto-focused input via `{@attach focusOnMount}`, keyboard hint badge (`Esc`), and close button (`store.closeCommandPalette()`).
2. **Grouped Results List (`role="listbox"`):**
   - **Services Section:** Filtered by `name` or `url`; each option displays live/sleeping status dot, service name, host/URL, optional pinned badge, and latest health status/latency (`tabular-nums font-mono`). Selecting calls `store.selectService(svc.id)`.
   - **Workspace Commands Section:**
     - `Add Service` -> `store.setStageMode('add-service')`
     - `Open Settings` -> `store.setStageMode('settings')`
     - `Open Metrics & Telemetry` -> `store.setStageMode('metrics')`
     - `Open Vault Credentials` (ONLY when `hasVault` is true) -> `store.setStageMode('vault')`
     - `Sleep All Unpinned` -> `onSleepAllUnpinned()` / `store.sleepAllUnpinned()`
     - `Check All Services Health` -> runs `store.checkAllServicesHealth()` and closes palette
   - **Footer Shortcut Legend:** Compact non-interactive hints (`↑↓` Navigate · `Enter` Run · `Esc` Close) using `--subtle` tokens.

## States to Support

- **Default (Empty Query):** Shows all services + quick commands with index `0` highlighted (`--selected`).
- **Filtered Match:** Clamps `selectedIndex` cleanly via `$derived` (never via an `$effect` writing `$state` synchronously) when query narrows results.
- **Empty Search Result:** Calm centered message (`No matching services or commands.`) with option to clear query or jump to `Add Service`.
- **Keyboard Navigation:** `ArrowDown` / `ArrowUp` wrap cleanly, `Enter` executes the active option, `Escape` calls `store.closeCommandPalette()`.

## Accessibility & Code Hygiene

- Implement proper combobox/listbox ARIA (`role="combobox"`, `aria-controls`, `aria-activedescendant`, `role="option"`, `aria-selected`).
- Keep `CommandPalette.svelte` under 200 LOC, integer Tailwind spacing only, zero `transition: all`.

## Carry-Forward Context

- **Shell & Stage:** Collapsible sidebar + non-overlapping main stage (`stageMode` swap).
- **Tokens & Controls:** Tablyn OKLCH 4-tier tokens; instantaneous shortcut transitions (`transition: none`); `--selected` active row fill.
- **Existing Screens:** `WorkspaceApp.svelte`, `Sidebar*`, `SurfaceStage.svelte` (with slim service strip), `ServiceForm.svelte`, `CommandPalette.svelte`.
- **Shared State:** `store.services`, `store.getSurfaceStatus()`, `store.getServiceHealth()`, `store.openCommandPalette()`, `store.closeCommandPalette()`, `hasVault`.
- **Stable Decisions:** Svelte 5 runes, `<= 250` LOC/file, zero floating overlays, zero unapproved packages.

## Change Boundary

- **Adds / Updates:** Refactors `src/ui/components/CommandPalette.svelte` and updates keyboard/filtering tests.
- **Must Not Change:** Global `Ctrl+K` / `Cmd+K` binding behavior or `TabDockStore.closeCommandPalette()` return-to-previous-stage semantics.
