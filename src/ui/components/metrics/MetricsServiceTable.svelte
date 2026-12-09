<script lang="ts">
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
  import Clock from '@lucide/svelte/icons/clock';
  import HelpCircle from '@lucide/svelte/icons/help-circle';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import { isHealthDegraded } from '../commandPaletteModel';
  import {
    filterServiceRows,
    formatDuration,
    type ServiceBreakdownRow,
    type ServiceTableFilter,
  } from './metricsModel';

  type Props = {
    rows: readonly ServiceBreakdownRow[];
    selectedServiceId: string | null;
    isCheckingHealth: boolean;
    onSelectForChart: (serviceId: string) => void;
    onCheckService: (serviceId: string) => void | Promise<void>;
    onOpenService: (serviceId: string) => void;
  };

  let {
    rows,
    selectedServiceId,
    isCheckingHealth,
    onSelectForChart,
    onCheckService,
    onOpenService,
  }: Props = $props();

  const store = getTabDockStore();
  let filter = $state<ServiceTableFilter>('all');

  const counts = $derived({
    all: rows.length,
    live: rows.filter((r) => r.isLive).length,
    unreachable: rows.filter((r) => r.isUnreachable).length,
  });

  const visibleRows = $derived(filterServiceRows(rows, filter));
  const filterTabs = $derived<Array<{ id: ServiceTableFilter; label: string; count: number }>>([
    { id: 'all', label: store.t.metrics.filterAll, count: counts.all },
    { id: 'live', label: store.t.metrics.filterLive, count: counts.live },
    { id: 'unreachable', label: store.t.metrics.filterUnreachable, count: counts.unreachable },
  ]);
  const activeFilterLabel = $derived(filterTabs.find((tab) => tab.id === filter)?.label ?? filter);
</script>

<section aria-label={store.t.metrics.tableAria} class="flex flex-col gap-3">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="font-display text-sm font-semibold text-ink">{store.t.metrics.tableHeading}</h2>

    <div
      role="tablist"
      aria-label={store.t.metrics.filterByStatusAria}
      class="inline-flex items-center gap-1 p-1 rounded-inner bg-surface border border-border"
    >
      {#each filterTabs as tab (tab.id)}
        {@const active = filter === tab.id}
        <button
          type="button"
          role="tab"
          aria-selected={active}
          onclick={() => (filter = tab.id)}
          class={`inline-flex items-center gap-2 px-3 h-8 rounded-control text-xs font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-selected text-ink border border-border-strong'
              : 'text-ink-muted hover:text-ink hover:bg-hover border border-transparent'
          }`}
        >
          <span>{tab.label}</span>
          <span class="font-mono tabular-nums text-subtle">{tab.count}</span>
        </button>
      {/each}
    </div>
  </div>

  <div class="rounded-card border border-border bg-surface shadow-card overflow-x-auto">
    {#if visibleRows.length === 0}
      <div class="px-6 py-10 text-center flex flex-col items-center gap-3">
        <p class="text-sm text-ink-muted">
          {store.t.metrics.noRowsForFilter(activeFilterLabel)}
        </p>
        <button
          type="button"
          onclick={() => (filter = 'all')}
          class="px-3 h-9 rounded-button bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover cursor-pointer"
        >
          {store.t.metrics.showAllServices}
        </button>
      </div>
    {:else}
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-border text-xs text-ink-muted">
            <th class="py-3 px-4 font-medium">{store.t.metrics.colService}</th>
            <th class="py-3 px-4 font-medium">{store.t.metrics.colStatus}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colUptime}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colAvgMs}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colP95Ms}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colActivations}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colIdleSleeps}</th>
            <th class="py-3 px-3 font-medium text-right">{store.t.metrics.colLiveTime}</th>
            <th class="py-3 px-4 font-medium text-right">{store.t.metrics.colActions}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border text-sm">
          {#each visibleRows as row (row.service.id)}
            {@const svc = row.service}
            {@const health = row.health}
            {@const metrics = row.metrics}
            {@const isSelected = svc.id === selectedServiceId}
            {@const status = health?.status ?? 'unknown'}
            {@const degraded = isHealthDegraded(health)}
            <tr class={`tablyn-interactive ${isSelected ? 'bg-selected' : 'hover:bg-hover'}`}>
              <td class="py-3 px-4 min-w-44">
                <button
                  type="button"
                  onclick={() => onSelectForChart(svc.id)}
                  class="text-left w-full cursor-pointer group"
                >
                  <div
                    class="font-medium text-ink group-hover:text-accent tablyn-interactive truncate"
                  >
                    {svc.name}
                  </div>
                  <div class="text-xs text-subtle truncate">
                    {row.groupName} ·
                    {svc.openMode === 'tab'
                      ? store.t.common.browserTab
                      : row.isLive
                        ? svc.pinned
                          ? store.t.metrics.pinnedLive
                          : store.t.common.live
                        : store.t.common.sleeping}
                  </div>
                </button>
              </td>

              <td class="py-3 px-4 whitespace-nowrap">
                <div class="flex flex-col gap-1">
                  <span
                    class={`inline-flex items-center gap-2 text-xs font-medium ${
                      status === 'unreachable'
                        ? 'text-danger'
                        : degraded
                          ? 'text-warning'
                          : status === 'reachable'
                            ? 'text-success'
                            : 'text-subtle'
                    }`}
                  >
                    {#if status === 'unreachable'}
                      <AlertTriangle class="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{store.t.common.unreachable}</span>
                    {:else if degraded}
                      <Clock class="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{store.t.common.degraded}</span>
                    {:else if status === 'reachable'}
                      <CheckCircle2 class="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{store.t.common.healthy}</span>
                    {:else}
                      <HelpCircle class="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{store.t.common.unknown}</span>
                    {/if}
                  </span>
                  {#if status === 'unreachable' && health?.error}
                    <span title={health.error} class="text-xs text-danger max-w-44 truncate">
                      {health.error}
                    </span>
                  {/if}
                </div>
              </td>

              <td class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink">
                {metrics?.uptimePercent !== null && metrics?.uptimePercent !== undefined
                  ? `${metrics.uptimePercent.toFixed(1)}%`
                  : '—'}
              </td>
              <td class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink">
                {metrics?.avgLatencyMs !== null && metrics?.avgLatencyMs !== undefined
                  ? `${metrics.avgLatencyMs} ms`
                  : '—'}
              </td>
              <td class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink-muted">
                {metrics?.p95LatencyMs !== null && metrics?.p95LatencyMs !== undefined
                  ? `${metrics.p95LatencyMs} ms`
                  : '—'}
              </td>
              <td class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink-muted">
                {metrics ? metrics.activationCount : 0}
              </td>
              <td class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink-muted">
                {metrics ? metrics.idleSleepCount : 0}
              </td>
              <td
                class="py-3 px-3 text-right font-mono text-xs tabular-nums text-ink-muted whitespace-nowrap"
              >
                {metrics ? formatDuration(metrics.accumulatedLiveMs) : '0m'}
              </td>

              <td class="py-3 px-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onclick={() => void onCheckService(svc.id)}
                    disabled={isCheckingHealth}
                    aria-label={store.t.metrics.checkAria(svc.name)}
                    class="inline-flex items-center gap-1 px-2 h-8 rounded-control bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive cursor-pointer"
                  >
                    <RefreshCw class="w-4 h-4" aria-hidden="true" />
                    <span>{store.t.common.check}</span>
                  </button>
                  <button
                    type="button"
                    onclick={() => onOpenService(svc.id)}
                    aria-label={store.t.metrics.openAria(svc.name)}
                    class="inline-flex items-center gap-1 px-2 h-8 rounded-control bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive cursor-pointer"
                  >
                    <span>{store.t.common.open}</span>
                    <ArrowUpRight class="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</section>
