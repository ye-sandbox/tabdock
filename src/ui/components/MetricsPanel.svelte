<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Cpu from '@lucide/svelte/icons/cpu';
  import Plus from '@lucide/svelte/icons/plus';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import MetricsLatencyChart from './metrics/MetricsLatencyChart.svelte';
  import MetricsServiceTable from './metrics/MetricsServiceTable.svelte';
  import MetricsSummaryGrid from './metrics/MetricsSummaryGrid.svelte';
  import MetricsSystemCard from './metrics/MetricsSystemCard.svelte';
  import {
    buildServiceBreakdownRows,
    pushSystemSample,
    resolveSelectedServiceId,
    toSystemSamplePoint,
    type SystemSamplePoint,
  } from './metrics/metricsModel';

  const store = getTabDockStore();

  let selectedServiceId = $state<string | null>(null);
  let systemSamples = $state<SystemSamplePoint[]>([]);

  $effect(() => {
    if (!store.systemMetrics) {
      systemSamples = [];
      return;
    }
    const point = toSystemSamplePoint(store.systemMetrics, store.liveCount);
    systemSamples = pushSystemSample(systemSamples, point);
  });

  $effect(() => {
    if (!store.hasSystemMetrics) return;
    void store.refreshSystemMetrics();
    const timer = window.setInterval(() => {
      void store.refreshSystemMetrics();
    }, 10_000);
    return () => window.clearInterval(timer);
  });

  const latestSystemPoint = $derived(
    systemSamples[systemSamples.length - 1] ??
      (store.systemMetrics ? toSystemSamplePoint(store.systemMetrics, store.liveCount) : null)
  );

  const effectiveServiceId = $derived(
    resolveSelectedServiceId(selectedServiceId, store.activeServiceId, store.services, (id) =>
      store.getServiceMetrics(id)
    )
  );

  const selectedService = $derived(store.services.find((s) => s.id === effectiveServiceId) ?? null);

  const selectedMetrics = $derived(
    effectiveServiceId ? store.getServiceMetrics(effectiveServiceId) : undefined
  );

  const groupNamesById = $derived(new Map(store.groups.map((g) => [g.id, g.name])));

  const tableRows = $derived(
    buildServiceBreakdownRows(
      store.services,
      groupNamesById,
      store.healthByServiceId,
      (id) => store.getServiceMetrics(id),
      store.surfaceStatusById
    )
  );

  function handleOpenService(serviceId: string) {
    const target = store.services.find((s) => s.id === serviceId);
    if (!target) return;
    void store.selectService(serviceId);
  }
</script>

<div class="flex-1 min-h-0 overflow-y-auto bg-canvas">
  <div class="w-full max-w-6xl mx-auto p-6 flex flex-col gap-6">
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="font-display text-xl font-semibold text-ink tracking-tight">
            {store.t.metrics.title}
          </h1>
          {#if store.isCheckingHealth}
            <span
              role="status"
              aria-live="polite"
              class="inline-flex items-center gap-2 text-xs font-medium text-accent"
            >
              <RefreshCw class="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{store.t.metrics.probingStatus}</span>
            </span>
          {/if}
        </div>
        <p class="text-sm text-ink-muted leading-relaxed">{store.t.metrics.subtitle}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onclick={() => void store.checkAllServicesHealth()}
          disabled={store.isCheckingHealth || store.services.length === 0}
          class="inline-flex items-center gap-2 px-3 h-10 rounded-button bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <RefreshCw
            class={`w-4 h-4 shrink-0 ${store.isCheckingHealth ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {store.isCheckingHealth
              ? store.t.metrics.checkingHealth
              : store.t.metrics.checkAllHealth}
          </span>
        </button>

        {#if store.hasSystemMetrics}
          <button
            type="button"
            onclick={() => void store.refreshSystemMetrics()}
            disabled={store.isRefreshingSystem}
            class="inline-flex items-center gap-2 px-3 h-10 rounded-button bg-surface border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
          >
            <Cpu class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{store.t.metrics.refreshSystem}</span>
          </button>
        {/if}

        <button
          type="button"
          onclick={() => store.setStageMode('surface')}
          aria-label={store.t.common.backToStageAria}
          class="inline-flex items-center gap-2 px-3 h-10 rounded-button bg-surface border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{store.t.common.backToStage}</span>
        </button>
      </div>
    </header>

    {#if store.services.length === 0}
      <section
        class="rounded-card bg-surface border border-border shadow-card px-6 py-12 flex flex-col items-center text-center gap-4"
      >
        <Activity class="w-8 h-8 text-subtle" aria-hidden="true" />
        <div class="flex flex-col gap-1 max-w-md">
          <h2 class="font-display text-base font-semibold text-ink">
            {store.t.metrics.noServicesTitle}
          </h2>
          <p class="text-sm text-ink-muted">{store.t.metrics.noServicesDescription}</p>
        </div>
        <button
          type="button"
          onclick={() => store.setStageMode('add-service')}
          class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <Plus class="w-4 h-4" aria-hidden="true" />
          <span>{store.t.metrics.addService}</span>
        </button>
      </section>
    {:else}
      <MetricsSummaryGrid
        summary={store.workspaceMetrics}
        services={store.services}
        healthByServiceId={store.healthByServiceId}
      />

      <MetricsLatencyChart
        services={store.services}
        {selectedService}
        metrics={selectedMetrics}
        isCheckingHealth={store.isCheckingHealth}
        onSelectService={(id) => (selectedServiceId = id)}
        onCheckService={(id) => {
          void store.checkServiceHealth(id);
        }}
      />

      <MetricsSystemCard
        latest={latestSystemPoint}
        samples={systemSamples}
        isRefreshing={store.isRefreshingSystem}
        onRefresh={() => void store.refreshSystemMetrics()}
        onOpenSettings={() => store.setStageMode('settings')}
      />

      <MetricsServiceTable
        rows={tableRows}
        selectedServiceId={effectiveServiceId}
        isCheckingHealth={store.isCheckingHealth}
        onSelectForChart={(id) => (selectedServiceId = id)}
        onCheckService={(id) => {
          void store.checkServiceHealth(id);
        }}
        onOpenService={handleOpenService}
      />
    {/if}
  </div>
</div>
