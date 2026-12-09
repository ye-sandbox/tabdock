# Prompt 1 — Entry Experience: Workspace Shell, Collapsible Sidebar, Simple Home Metrics & Surface Stage

Implement the primary TabDock workspace experience: `src/ui/WorkspaceApp.svelte`, the collapsible left sidebar (decomposed from `src/ui/components/Sidebar.svelte` into `<= 250`-LOC components), and `src/ui/components/SurfaceStage.svelte` with the approved slim non-overlapping service context strip and lightweight home-screen metrics.

## Screen & Entry

- **Screen Name:** Workspace Shell & Surface Stage
- **Entrypoint:** `WorkspaceApp.svelte` (`stageMode === 'surface'` default; mounted by `entrypoints/workspace/main.ts` and `tauri/main.ts`)
- **User Goal:** Keep the primary interface calm and focused on switching, pinning, and hibernating grouped services, with simple at-a-glance health/liveness signals and 1-click access to the separate Metrics screen.
- **Entities:** `ServiceGroup`, `ServiceItem`, `SurfaceStatus`, `ServiceHealthState`, `WorkspaceMetricsSummary`, `ProcessResourceMetrics`, `SurfaceBounds`, `WorkspaceAdapters`.

## Main Regions & Actions

1. **Workspace Shell (`WorkspaceApp.svelte`):**
   - Full-viewport flex row (`h-dvh w-screen overflow-hidden bg-canvas text-ink`).
   - Preserves `store.load()`, `store.startIdleMonitor()`, `store.startHealthMonitor()` (when `healthPollMinutes > 0`), `Ctrl+K`/`Cmd+K` global shortcut (`store.toggleCommandPalette()`), and `surfaceHost` open/hide/close sync.
   - Renders the collapsible sidebar on the left and swaps the right-hand main stage by `stageMode` (`surface`, `add-service`, `edit-service`, `settings`, `command-palette`, `vault`, `metrics`).
2. **Collapsible Left Sidebar (`Sidebar.svelte` + `SidebarGroup.svelte` + `SidebarServiceRow.svelte`, each `<= 250` LOC):**
   - **Header & Simple At-a-Glance Metrics (Uncluttered):**
     - Brand title (`TabDock`), collapse/expand sidebar rail toggle (`w-72` expanded vs. `w-16` icon rail; instant toggle without animating `width`).
     - Compact status line (`tabular-nums`): `{liveServices} live / {totalServices}` + subtle unreachable badge (`{unreachableServices} down`, rendered ONLY when `unreachableServices > 0`) + in Tauri mode when `store.systemMetrics` is present, a quiet RAM chip (`{rssMb} MB`). Clicking the status/RAM indicator opens `stageMode = 'metrics'`.
   - **Primary Toolbar:** Add Service (`+`), Command Palette (`Ctrl+K`), Metrics (`store.setStageMode('metrics')`), Vault (ONLY when `hasVault`), Settings.
   - **Quick Filter & Bulk Actions (Expanded Sidebar):**
     - Search input bound to existing `store.searchQuery` (filtering via `store.filteredServices`) with clear button and clean empty search feedback.
     - `+ Group` inline creation form, `Check All Health` (busy indicator via `store.isCheckingHealth`), and `Sleep All Unpinned`.
   - **Groups & Service Rows:**
     - Group header: collapse toggle (`toggleGroupCollapsed`), name, service count (`tabular-nums`), Move Up / Move Down (`moveGroup`).
     - Service row: active highlight (`--selected`), live (`--success`) vs. sleeping (`--subtle`) dot, pinned indicator, simple latency pill (`42ms` in `tabular-nums font-mono` or `down` in `--danger`), and accessible hover/focus icon actions (`Pin`, `Sleep`, `Edit`, `Remove`).
3. **Surface Stage (`SurfaceStage.svelte`) with Approved Slim Service Context Strip:**
   - **Slim Non-Overlapping Service Context Strip (`h-10`, rendered above the surface viewport whenever `activeService !== null`):**
     - Displays active service name, host/URL (truncated), live/sleeping + health/latency badge (`tabular-nums`), and quick actions: `Pin`, `Sleep`, `Open in Browser Tab`, `Edit`, and `Vault` (when `hasVault`).
     - **CRITICAL INVARIANT:** Attach `{@attach measureStage}` strictly to the **inner surface container below the strip** (`flex-1 min-h-0 relative`), NEVER to the outer wrapper, so Tauri's native child WebView bounds never overlap the strip.
   - **Stage States:**
     - **Loading (`!store.loaded`):** Calm Tablyn `.skeleton` placeholder.
     - **Empty / No Service Selected (`!activeService`):** Centered clean card on `--canvas` with a concise 1-line workspace summary (`{liveServices} live · {sleepingServices} sleeping` + optional `{unreachableServices} down` with link to `View Metrics`), primary CTA (`Add Service`), and secondary CTA (`Open Settings`).
     - **External Tab Mode (`activeService.openMode === 'tab'`):** Centered card with service name, URL, strict-auth explanation, `Open in Browser Tab` primary CTA, and `Switch to Embedded` secondary CTA.
     - **Sleeping (`activeStatus === 'sleeping'`):** Centered card with Moon icon, `Wake Service` primary CTA, and `Open in Browser Tab` secondary CTA.
     - **Tauri Native WebView Active (`surfaceHost` & live):** Minimal unobtrusive backdrop inside the measured inner container while OS WebView renders above it.
     - **Extension Embedded Live (`!surfaceHost` & live):** Keeps mounted `embed` services rendered as `<iframe>` elements, toggling visibility (`block` vs `hidden`) instantaneously (`transition: none`).

## Responsive & Accessibility Requirements

- Maintain `40px`/`44px` effective hit targets on compact icon buttons (`--hit-min` or integer padding), visible `--focus` rings, keyboard-accessible group toggles, and `aria-current="page"` on the active service.
- Use integer Tailwind spacing steps only; eliminate arbitrary utilities such as `text-[10px]`.

## Carry-Forward Context

- **Shell & Stage:** Collapsible left sidebar (`--sidebar`) + non-overlapping main stage (`--canvas`) with approved `h-10` slim service context strip above the measured surface rect.
- **Tokens & Controls:** Tablyn OKLCH 4-tier ladder (`src/ui/app.css`), `controls.css` (`layer(base)`), `bits-ui`, zero-FOUC `theme-boot.js` (`data-prefix="tabdock"`).
- **Existing Screens:** `WorkspaceApp.svelte`, `Sidebar*`, `SurfaceStage.svelte`.
- **Shared State:** `TabDockStore` via context (`stageMode`, `searchQuery`, `filteredServices`, `activeService`, `mountedServices`, `healthByServiceId`, `workspaceMetrics`, `systemMetrics`, `isCheckingHealth`).
- **Stable Decisions:** Simple home-screen metrics + separate `'metrics'` stage; Svelte 5 runes; `<= 250` LOC/file; integer spacing; zero overlays over live surfaces.

## Change Boundary

- **Adds / Updates:** Installs Tablyn CSS assets & `theme-boot.js` in HTML entrypoints; extends `StageMode` in `src/core/types.ts` with `'metrics'`; refactors `WorkspaceApp.svelte`, `Sidebar.svelte` (split into subcomponents), and `SurfaceStage.svelte`; updates unit/component tests.
- **Must Not Change:** `WorkspaceSnapshotV1` schema, adapter ports, or the non-overlapping WebView invariant.
