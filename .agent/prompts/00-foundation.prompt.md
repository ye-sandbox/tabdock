# Prompt 0 — Product Foundation, Tablyn Visual System & Svelte 5 Architecture

`Composition: Purpose=workspace-studio; Style=tablyn-design-system; Stack=svelte-dev; Output=application-ready`

You are refactoring and extending the UI of **TabDock**, a unified single-tab workspace hub for developers and homelab operators managing 10–30 self-hosted web dashboards (e.g., Grafana, Portainer, Proxmox, Forgejo, Home Assistant) and daily web tools. TabDock shares `src/core/` and `src/ui/` across **Phase 1 (MV3 Browser Extension via WXT)** and **Phase 2 (Tauri v2 Desktop with native child WebViews and Bitwarden/rbw CLI vault)**.

## 1. Product Identity, Voice & Core Jobs

- **Product Name:** TabDock
- **Users:** Developers and homelab operators who want OneTab-style service grouping paired with AutoIDLE-style live/pinned vs. hibernated panels.
- **Voice & Microcopy:** Crisp, calm, technical, zero marketing fluff. Keep the primary workspace uncluttered and simple; reserve advanced telemetry for its dedicated stage screen.
- **Core Jobs:**
  1. Switch rapidly between grouped web services without browser tab sprawl.
  2. Keep pinned services mounted live in memory while sleeping idle unpinned services.
  3. Fall back cleanly to native browser tabs (`openMode: 'tab'`) for strict `SameSite`/SSO apps.
  4. Capture single tabs or whole browser windows into groups (OneTab-style) and export/import portable `WorkspaceSnapshotV1` JSON.
  5. Surface lightweight health/liveness signals on the main workspace and full latency/uptime/resource charts on the dedicated Metrics stage.
  6. Unlock Bitwarden/`rbw` vault and autofill credentials or copy TOTP in Tauri Desktop mode.

## 2. Navigation Shell & Non-Overlapping Viewport Invariant (`workspace-studio`)

- **Shell Structure:** Two strictly non-overlapping regions inside `h-dvh w-screen overflow-hidden`:
  1. **Collapsible Left Sidebar** (`w-72` expanded, `w-16` collapsed rail) using `--sidebar`.
  2. **Main Stage** (`flex-1 min-w-0`) displaying EITHER the active service viewport (with an approved `h-10` slim top service context strip sitting strictly above the measured `<iframe>`/WebView rect) OR a full-stage panel (`'add-service' | 'edit-service' | 'settings' | 'command-palette' | 'vault' | 'metrics'`).
- **CRITICAL DOMAIN INVARIANT (Tauri WebView Compatibility):**
  - Floating modals, drawers, dropdowns, or `z-index` overlays MUST NOT render on top of the active embedded surface area (Tauri v2 native child WebViews paint above HTML `z-index`).
  - **Axis 2 Layout Decoupling:** Tablyn's `--sidebar` token is used ONLY because this shell explicitly uses a collapsible left sidebar. Tablyn's overlay primitives (`dialog.tablyn-dialog`, `dialog.tablyn-drawer`, `.popover-surface`) MUST NOT float over the live service stage; all secondary workflows swap `stageMode` inside the non-overlapping main stage.

## 3. Visual System Contract (`tablyn-design-system`)

- **Stylesheet Stack (`src/ui/app.css`):**
  ```css
  @import 'tailwindcss';
  @import './styles/tokens.css';
  @import './styles/palettes.css';
  @import './styles/controls.css' layer(base);
  @import './styles/tailwind-v4.css';
  @import './styles/shadcn-bridge.css';
  ```
- **Zero-FOUC Boot & Appearance Persistence (Approved):**
  - Load `theme-boot.js` synchronously in `<head>` with `data-prefix="tabdock"` and `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` (NEVER disable zoom) in `entrypoints/workspace/index.html`, `entrypoints/popup/index.html`, and `tauri/index.html`.
  - Persist appearance preferences (`scheme`, 18 palettes including `contrast` & `colorblind`, 7 brand accents, `density`, `data-solid`, `data-font`, `data-text-scale`, `data-underline`) via `TablynTheme` (`localStorage` under `tabdock-*`). Keep `WorkspaceSnapshotV1` unchanged.
- **4-Tier OKLCH Ladder & Controls:**
  - `--sidebar` < `--canvas` < `--surface` < `--surface-raised`. Zero raw hex, `rgb()`, `hsl()`, or raw Tailwind palette classes (`bg-zinc-*`, `text-emerald-*`).
  - Nested corner radii (`outer = inner + padding`), `:root[data-solid]` fallbacks for all `backdrop-filter`, `@media (hover: hover) and (pointer: fine)` hover gating, and `@media (prefers-reduced-motion: reduce)` opacity-only fallbacks.
  - Zero unstyled native controls; use `bits-ui` v2+ or `controls.css` (`layer(base)`).
- **Motion Craft (4-Step Gate):**
  - **100+/day actions MUST NOT animate (`transition: none`):** `Ctrl+K` / `Cmd+K` toggle, sidebar service switching, keyboard arrow navigation.
  - Compositor-only (`transform`/`translate`/`scale`, `opacity`, `clip-path`), `--duration-quick` (`120ms`) / `--duration-fast` (`150ms`) with `--ease-out`. Zero `transition: all`, `scale(0)`, or bare `ease-in`.

## 4. Implementation & Architecture Guardrails (`svelte-dev` + Hexagonal Ports)

- **Stack:** Svelte 5 (`>= 5.29`, forced runes mode), TypeScript strict (zero `any`), Tailwind CSS v4, `bits-ui` v2+, `@lucide/svelte`, and **user-approved** `layerchart` (`^2.16.0`, strictly for Prompt 5 Metrics charts).
- **Runes Exclusively:** `$props()`, `$bindable()`, `$state()`, `$state.raw()`, `$state.snapshot()` (required when passing reactive arrays to `layerchart`), `$derived()`, `$derived.by()`, `$effect()`, `{@attach fn}`, `{#snippet}` / `{@render}`, native event attributes (`onclick`, `onkeydown`, `onsubmit`).
- **Forbidden Syntax:** ZERO Svelte 4 syntax (`export let`, `$:`, `on:event`, `<slot />`, `let:`, `createEventDispatcher`, `<svelte:component>`, `use:action`, `svelte/store`).
- **Modularity & Hygiene:** Target 150–200 LOC, **hard cap 250 LOC** per `.svelte` file. Integer Tailwind `--spacing` steps only (NO `p-0.5`, `py-1.5`, `gap-1.5`, `size-3.5`, `text-[10px]`). `tabular-nums` / `font-mono` on all numeric telemetry. Per-icon imports from `@lucide/svelte/icons/<name>`. `src/ui/**` MUST NEVER import `chrome.*`, `browser.*`, or `@tauri-apps/*`.
- **Verification Gate:** `pnpm run check`, `pnpm run lint`, `pnpm test`, `pnpm run build`, and `python3 audit_design_tokens.py src/ui` MUST exit 0 after each step.

## 5. Shared Entities & Approved Extensions

- Existing store contracts: `ServiceGroup`, `ServiceItem`, `SurfaceStatus`, `ServiceHealthState`, `ServiceMetrics`, `WorkspaceMetricsSummary`, `ProcessResourceMetrics`, `VaultStatus`, `VaultItemSummary`, `VaultTotpResult`.
- **Approved Contract Extension:** Extend `StageMode` in `src/core/types.ts` with `'metrics'` (`'surface' | 'add-service' | 'edit-service' | 'settings' | 'command-palette' | 'vault' | 'metrics'`).
- **Explicit Boundaries:** Do NOT install any packages other than user-approved `layerchart` (`^2.16.0`). Do NOT invent per-iframe RAM telemetry in Extension mode.

---

## Operator Sequence & Prompt Index

Submit `00-foundation.prompt.md` + `01-workspace-shell.prompt.md` together, then run `02` through `07` one at a time, running the verification gate after each step:

| Prompt File                        | Screen / Scope                                                                                   |
| :--------------------------------- | :----------------------------------------------------------------------------------------------- |
| `00-foundation.prompt.md`          | Shared product foundation, Tablyn OKLCH tokens, Svelte 5 & hexagonal guardrails                  |
| `01-workspace-shell.prompt.md`     | `WorkspaceApp`, collapsible `Sidebar*`, simple home metrics, `SurfaceStage` + slim service strip |
| `02-service-form.prompt.md`        | `ServiceForm` (`add-service` / `edit-service`)                                                   |
| `03-command-palette.prompt.md`     | `CommandPalette` (`Ctrl+K` / `Cmd+K`, instantaneous keyboard switcher)                           |
| `04-settings-appearance.prompt.md` | `SettingsPanel*` (idle sleep, health poll, Tablyn appearance, tab capture, JSON backup)          |
| `05-metrics-telemetry.prompt.md`   | `MetricsPanel*` (advanced telemetry stage with approved `layerchart` `^2.16.0`)                  |
| `06-vault-panel.prompt.md`         | `VaultPanel*` (Tauri Bitwarden / `rbw` CLI unlock, search, TOTP, autofill)                       |
| `07-extension-popup.prompt.md`     | `PopupApp` (MV3 quick tab capture & workspace launcher)                                          |
