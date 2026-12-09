# Prompt 5 — Advanced Metrics & Telemetry Stage (`MetricsPanel.svelte` with `layerchart`)

Create the dedicated **Metrics & Telemetry** stage view (`src/ui/components/MetricsPanel.svelte` + subcomponents under `src/ui/components/metrics/`) so advanced observability stays neatly separated from the simple primary workspace, powered by user-approved **`layerchart` (`^2.16.0`)** and the existing `[04.1]` telemetry layer in `src/core/workspace.svelte.ts` and `src/core/metrics.ts`.

## Approved Dependency & Scope

- **Approved Package:** Install `layerchart` (`^2.16.0`, GA stable) via `pnpm add layerchart` as explicitly approved by the user (`AGENTS.md` §6 & `svelte-dev` Step 4.4).
- **Stage Mode:** `'metrics'` (extended in `src/core/types.ts` and wired in `WorkspaceApp.svelte`, `Sidebar.svelte`, and `CommandPalette.svelte`).

## Screen & Navigation

- **Screen Name:** Metrics & Telemetry (Advanced)
- **Stage Mode:** `'metrics'`
- **User Goal:** Deep-dive into service latency trends, uptime history, DNS/TCP breakdown, hibernation savings, and (in Tauri Desktop) host RSS/CPU consumption without cluttering the daily workspace.
- **Entities:** `WorkspaceMetricsSummary` (`store.workspaceMetrics`), `ServiceMetrics` (`store.getServiceMetrics(id)`), `HealthSample` (up to 30 probes per service), `ProcessResourceMetrics` (`store.systemMetrics`).

## Main Regions & Actions (Decompose into `<= 250`-LOC components under `src/ui/components/metrics/`)

1. **Header (`MetricsPanel.svelte`):**
   - Title (`Metrics & Telemetry`), subtitle (`Detailed health history, latency percentiles, and runtime resources`), actions: `Check All Health` (`store.checkAllServicesHealth()`, busy state via `store.isCheckingHealth`), `Refresh System` (when `adapters.systemMetrics` is available), and `Back to Stage`.
2. **Workspace KPI Strip (`MetricsSummaryGrid.svelte`):**
   - 4 tactile OKLCH cards (`bg-surface`, `--radius-card`, `--card-shadow`, `tabular-nums`):
     1. **Live / Total:** `{liveServices} / {totalServices}` (`{pinnedServices} pinned · {sleepingServices} sleeping`)
     2. **Reachability:** `{reachableServices} up · {unreachableServices} down`
     3. **Launch Modes:** `{embedServices} embed · {tabServices} tab`
     4. **Idle Sleeps Saved:** `{totalIdleSleeps}` auto-hibernations
3. **Interactive Service Latency & Uptime Chart (`MetricsLatencyChart.svelte` using `layerchart`):**
   - Allows selecting any service (defaults to active service or first service with health samples) to inspect its 30-sample `healthHistory` in a full `layerchart` chart:
     - Renders latency (`latencyMs`) over sample timestamps with interactive hover tooltip showing exact `checkedAt`, status (`Up`/`Down`), `latencyMs`, plus `dnsMs` / `tcpMs` when available (Tauri probes), and error detail if unreachable.
     - Visually marks unreachable probes clearly with semantic `--danger` markers/bars (never relying on color alone — include status labels in tooltip/legend for colorblind accessibility).
     - **Svelte 5 Invariant:** Always pass plain snapshots (`$state.snapshot(...)` or mapped plain arrays) into `layerchart`, never raw `$state` proxies.
     - **Token Invariant:** Style chart axes, gridlines, bars/lines, and tooltips strictly with Tablyn semantic CSS variables (`var(--accent)`, `var(--success)`, `var(--danger)`, `var(--line)`, `var(--muted)`, `var(--surface-raised)`) — ZERO hardcoded hex colors.
     - Honor `@media (prefers-reduced-motion: reduce)` by disabling chart tweening when reduced motion is active.
4. **Desktop Process Telemetry Card (`MetricsSystemCard.svelte` — Conditional):**
   - **Tauri Mode (`store.systemMetrics !== null`):** Shows current RSS memory (MB/GB), CPU %, process count (`tabular-nums`), and manual refresh. Maintain a lightweight, session-only bounded in-memory ring buffer (e.g., last 30 samples collected while `MetricsPanel` is active or refreshed — explicitly NOT persisted to `MetricsEventV1` JSONL) and plot RSS/CPU trend with `layerchart` once `>= 2` samples exist.
   - **Extension Mode (`store.systemMetrics === null`):** Calm informational card noting that process-level RAM/CPU telemetry is available in Tauri Desktop mode (`.agent/NOTES.md`).
5. **Per-Service Breakdown Table (`MetricsServiceTable.svelte`):**
   - Filterable by status (`All`, `Live`, `Unreachable`).
   - Columns (strictly `tabular-nums font-mono` on numbers): Service (click selects for chart or opens service), Status badge, Uptime `%`, Avg `ms`, P95 `ms`, Activations, Idle Sleeps, Accumulated Live Time, and 1-click `Check` + `Open` actions.

## States to Support

- **Empty Workspace (`store.services.length === 0`):** Empty state with `Add Service` CTA.
- **No Samples Yet (`healthHistory.length === 0`):** Clean chart empty placeholder with 1-click `Run Health Check` button.
- **Checking State (`store.isCheckingHealth`):** Non-blocking status pill and disabled probe button.
- **Unreachable / Error Samples:** Clear `--danger` status badge and error message surfaced in table/tooltip.

## Carry-Forward Context

- **Shell & Stage:** Collapsible sidebar + non-overlapping main stage (`stageMode === 'metrics'`); simple summary stays on home screen, deep telemetry lives here.
- **Tokens & Controls:** Tablyn OKLCH tokens + `layerchart` (`^2.16.0`) styled with semantic CSS variables; `tabular-nums`; integer spacing steps.
- **Existing Screens:** `WorkspaceApp`, `Sidebar*`, `SurfaceStage` (with slim service strip), `ServiceForm`, `CommandPalette`, `SettingsPanel*`, `MetricsPanel*`.
- **Shared State:** `store.workspaceMetrics`, `store.getServiceMetrics()`, `store.systemMetrics`, `store.refreshSystemMetrics()`, `store.checkAllServicesHealth()`, `store.checkServiceHealth()`.
- **Stable Decisions:** Svelte 5 runes (`$state.snapshot` for chart data), `<= 250` LOC/file, zero raw hex, zero overlays over live surfaces.

## Change Boundary

- **Adds / Updates:** Adds `layerchart` (`^2.16.0`) to `package.json`; wires `'metrics'` in `WorkspaceApp.svelte`, `Sidebar.svelte`, and `CommandPalette.svelte`; creates `src/ui/components/MetricsPanel.svelte` and `src/ui/components/metrics/*.svelte`; adds component tests with synthetic `.fixtures.ts`.
- **Must Not Change:** `MetricsEventV1` JSONL persistence contract, `MAX_HEALTH_HISTORY` (30), `MAX_METRICS_EVENTS` (500), or existing `TabDockStore` metric aggregation logic.
