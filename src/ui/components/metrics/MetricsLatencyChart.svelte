<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { MAX_HEALTH_HISTORY } from '../../../core/metrics';
  import type { ServiceItem, ServiceMetrics } from '../../../core/types';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import MetricsLatencyPlot from './MetricsLatencyPlot.svelte';
  import { buildLatencyChartModel } from './metricsChartMath';
  import { prefersReducedMotion } from './metricsModel';

  const CHART_W = 760;
  const CHART_H = 232;

  type Props = {
    services: readonly ServiceItem[];
    selectedService: ServiceItem | null;
    metrics: ServiceMetrics | undefined;
    isCheckingHealth: boolean;
    onSelectService: (id: string) => void;
    onCheckService: (id: string) => void | Promise<void>;
  };

  let {
    services,
    selectedService,
    metrics,
    isCheckingHealth,
    onSelectService,
    onCheckService,
  }: Props = $props();

  const store = getTabDockStore();
  const selectId = `metrics-service-select-${Math.random().toString(36).slice(2, 9)}`;
  const reducedMotion = prefersReducedMotion();

  const samples = $derived((metrics?.healthHistory ?? []).map((s) => ({ ...s })));
  const checksTotal = $derived(samples.length);
  const checksFailed = $derived(samples.filter((s) => !s.reachable).length);
  const chart = $derived(buildLatencyChartModel(samples, CHART_W, CHART_H));
</script>

<section
  aria-label={store.t.metrics.latencySectionAria}
  class="rounded-card bg-surface border border-border shadow-card p-5 flex flex-col gap-4"
>
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1 min-w-0">
      <h2 class="font-display text-sm font-semibold text-ink">
        {store.t.metrics.latencyHeading}
      </h2>
      <p class="text-xs text-ink-muted">
        {store.t.metrics.latencySubtitle(samples.length, MAX_HEALTH_HISTORY)}
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <label for={selectId} class="sr-only">{store.t.metrics.selectServiceAria}</label>
      <select
        id={selectId}
        value={selectedService?.id ?? ''}
        onchange={(e) => onSelectService((e.currentTarget as HTMLSelectElement).value)}
        class="h-9 px-3 rounded-control bg-canvas border border-border text-xs font-medium text-ink cursor-pointer"
      >
        {#each services as svc (svc.id)}
          <option value={svc.id}>{svc.name}</option>
        {/each}
      </select>

      {#if selectedService}
        <button
          type="button"
          onclick={() => void onCheckService(selectedService.id)}
          disabled={isCheckingHealth}
          class="inline-flex items-center gap-2 px-3 h-9 rounded-button bg-canvas border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <RefreshCw
            class={`w-4 h-4 ${isCheckingHealth ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{store.t.metrics.probeService}</span>
        </button>
      {/if}
    </div>
  </div>

  {#if metrics && samples.length > 0}
    <div
      class="flex flex-wrap items-center justify-between gap-3 text-xs border-y border-border py-2"
    >
      <div class="flex flex-wrap items-center gap-4 font-mono tabular-nums">
        <span class="text-ink-muted">
          {store.t.metrics.uptimeLabel}
          <strong class="text-ink font-semibold">
            {metrics.uptimePercent !== null ? `${metrics.uptimePercent.toFixed(1)}%` : '—'}
          </strong>
        </span>
        <span class="text-ink-muted">
          {store.t.metrics.avgLabel}
          <strong class="text-ink font-semibold">
            {metrics.avgLatencyMs !== null ? `${metrics.avgLatencyMs} ms` : '—'}
          </strong>
        </span>
        <span class="text-ink-muted">
          {store.t.metrics.p95Label}
          <strong class="text-ink font-semibold">
            {metrics.p95LatencyMs !== null ? `${metrics.p95LatencyMs} ms` : '—'}
          </strong>
        </span>
        <span class="text-ink-muted">
          {store.t.metrics.failedLabel}
          <strong class={checksFailed > 0 ? 'text-danger font-semibold' : 'text-ink font-semibold'}>
            {checksFailed} / {checksTotal}
          </strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-3 text-ink-muted">
        <span class="inline-flex items-center gap-2">
          <span class="w-2 h-2 rounded-xs bg-accent inline-block" aria-hidden="true"></span>
          <span class="capitalize">{store.t.common.up}</span>
        </span>
        <span class="inline-flex items-center gap-2">
          <span class="w-2 h-2 rounded-xs bg-warning inline-block" aria-hidden="true"></span>
          <span>{store.t.common.degraded}</span>
        </span>
        <span class="inline-flex items-center gap-2">
          <AlertTriangle class="w-3 h-3 text-danger" aria-hidden="true" />
          <span class="capitalize">{store.t.common.down}</span>
        </span>
        {#if chart.hasTimingBreakdown}
          <span class="text-subtle">{store.t.metrics.dnsTcpActive}</span>
        {/if}
      </div>
    </div>
  {/if}

  {#if samples.length === 0}
    <div
      class="rounded-inner bg-canvas border border-border px-6 py-10 flex flex-col items-center text-center gap-3"
    >
      <Activity class="w-6 h-6 text-subtle" aria-hidden="true" />
      <div class="flex flex-col gap-1">
        <p class="text-sm font-medium text-ink">
          {store.t.metrics.noSamplesTitle(selectedService?.name)}
        </p>
        <p class="text-xs text-ink-muted">{store.t.metrics.noSamplesDescription}</p>
      </div>
      {#if selectedService}
        <button
          type="button"
          onclick={() => void onCheckService(selectedService.id)}
          disabled={isCheckingHealth}
          class="inline-flex items-center gap-2 px-4 h-9 rounded-button bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <RefreshCw
            class={`w-4 h-4 ${isCheckingHealth ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{store.t.metrics.runHealthCheck}</span>
        </button>
      {/if}
    </div>
  {:else}
    {#key selectedService?.id ?? 'none'}
      <MetricsLatencyPlot
        serviceName={selectedService?.name ?? store.t.metrics.colService}
        {chart}
        width={CHART_W}
        height={CHART_H}
        {reducedMotion}
      />
    {/key}
  {/if}
</section>
