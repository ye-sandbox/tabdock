<script lang="ts">
  import Cpu from '@lucide/svelte/icons/cpu';
  import Monitor from '@lucide/svelte/icons/monitor';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import MetricsSystemTrendChart from './MetricsSystemTrendChart.svelte';
  import {
    formatMemoryMb,
    MAX_SYSTEM_RING_BUFFER,
    prefersReducedMotion,
    type SystemSamplePoint,
  } from './metricsModel';

  type Props = {
    latest: SystemSamplePoint | null;
    samples: readonly SystemSamplePoint[];
    isRefreshing: boolean;
    onRefresh: () => void;
    onOpenSettings: () => void;
  };

  let { latest, samples, isRefreshing, onRefresh, onOpenSettings }: Props = $props();
  const store = getTabDockStore();
  const reducedMotion = prefersReducedMotion();
</script>

{#if !latest}
  <section
    aria-label={store.t.metrics.systemAria}
    class="rounded-card bg-surface border border-border shadow-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
    <div class="flex items-start gap-3 min-w-0">
      <div
        class="w-9 h-9 rounded-control bg-canvas border border-border flex items-center justify-center text-ink-muted shrink-0"
      >
        <Monitor class="w-4 h-4" aria-hidden="true" />
      </div>
      <div class="min-w-0 flex flex-col gap-1">
        <h2 class="font-display text-sm font-semibold text-ink">
          {store.t.metrics.systemHeading}
        </h2>
        <p class="text-xs text-ink-muted leading-relaxed">
          {store.t.metrics.systemUnavailableDesc}
        </p>
      </div>
    </div>

    <button
      type="button"
      onclick={onOpenSettings}
      class="px-3 h-9 rounded-button bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      {store.t.metrics.runtimeSettings}
    </button>
  </section>
{:else}
  <section
    aria-label={store.t.metrics.systemAria}
    class="rounded-card bg-surface border border-border shadow-card p-5 flex flex-col gap-4"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 min-w-0">
        <Cpu class="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
        <h2 class="font-display text-sm font-semibold text-ink">
          {store.t.metrics.systemHeading}
        </h2>
        <span class="text-xs text-subtle font-mono tabular-nums">
          {store.t.metrics.sessionSamples(samples.length, MAX_SYSTEM_RING_BUFFER)}
        </span>
      </div>

      <button
        type="button"
        onclick={onRefresh}
        disabled={isRefreshing}
        class="inline-flex items-center gap-2 px-3 h-9 rounded-button bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <RefreshCw class={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>{isRefreshing ? store.t.metrics.sampling : store.t.metrics.refreshSystem}</span>
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-border py-3">
      <div class="flex flex-col gap-1">
        <span class="text-xs text-ink-muted">{store.t.metrics.rssMemory}</span>
        <span class="font-mono text-xl font-semibold tabular-nums text-ink">
          {formatMemoryMb(latest.rssMb)}
        </span>
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-xs text-ink-muted">{store.t.metrics.hostCpu}</span>
        <span class="font-mono text-xl font-semibold tabular-nums text-ink">
          {latest.cpuPercent.toFixed(1)}%
        </span>
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-xs text-ink-muted">{store.t.metrics.processesWebviews}</span>
        <span class="font-mono text-xl font-semibold tabular-nums text-ink">
          {store.t.metrics.procsLive(latest.processCount, latest.webviewCount)}
        </span>
      </div>
    </div>

    {#if samples.length < 2}
      <div
        class="rounded-inner bg-canvas border border-border px-4 py-5 flex flex-wrap items-center justify-between gap-3"
      >
        <p class="text-xs text-ink-muted">{store.t.metrics.trendWaitDesc}</p>
        <button
          type="button"
          onclick={onRefresh}
          disabled={isRefreshing}
          class="px-3 h-9 rounded-button bg-surface border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          {store.t.metrics.captureSecondSample}
        </button>
      </div>
    {:else}
      <MetricsSystemTrendChart {samples} latestTimestamp={latest.sampledAt} {reducedMotion} />
    {/if}
  </section>
{/if}
