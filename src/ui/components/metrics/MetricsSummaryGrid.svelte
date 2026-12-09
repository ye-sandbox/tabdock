<script lang="ts">
  import type {
    ServiceHealthState,
    ServiceItem,
    WorkspaceMetricsSummary,
  } from '../../../core/types';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import { computeHealthBreakdown } from './metricsModel';

  type Props = {
    summary: WorkspaceMetricsSummary;
    services: readonly ServiceItem[];
    healthByServiceId: Record<string, ServiceHealthState>;
  };

  let { summary, services, healthByServiceId }: Props = $props();
  const store = getTabDockStore();
  const breakdown = $derived(computeHealthBreakdown(services, healthByServiceId, summary));
</script>

<section
  aria-label={store.t.metrics.summaryAria}
  class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
>
  <div class="rounded-card bg-surface border border-border shadow-card p-4 flex flex-col gap-1">
    <span class="text-xs font-medium text-ink-muted">{store.t.metrics.liveTotal}</span>
    <span class="font-mono text-2xl font-semibold tabular-nums text-ink">
      {summary.liveServices} / {summary.totalServices}
    </span>
    <span class="text-xs text-subtle font-mono tabular-nums">
      {store.t.metrics.pinnedSleeping(summary.pinnedServices, summary.sleepingServices)}
    </span>
  </div>

  <div class="rounded-card bg-surface border border-border shadow-card p-4 flex flex-col gap-1">
    <span class="text-xs font-medium text-ink-muted">{store.t.metrics.reachability}</span>
    <span class="font-mono text-2xl font-semibold tabular-nums flex items-baseline gap-2">
      <span class="text-success">
        {summary.reachableServices}
        {store.t.common.up}
      </span>
      <span aria-hidden="true" class="text-subtle text-base">·</span>
      <span class={summary.unreachableServices > 0 ? 'text-danger' : 'text-ink-muted'}>
        {summary.unreachableServices}
        {store.t.common.down}
      </span>
    </span>
    <span class="text-xs text-subtle font-mono tabular-nums">
      {store.t.metrics.nominalDegraded(breakdown.healthyServices, breakdown.degradedServices)}
    </span>
  </div>

  <div class="rounded-card bg-surface border border-border shadow-card p-4 flex flex-col gap-1">
    <span class="text-xs font-medium text-ink-muted">{store.t.metrics.launchModes}</span>
    <span class="font-mono text-2xl font-semibold tabular-nums text-ink">
      {store.t.metrics.embedTab(summary.embedServices, summary.tabServices)}
    </span>
    <span class="text-xs text-subtle">{store.t.metrics.launchModesSub}</span>
  </div>

  <div class="rounded-card bg-surface border border-border shadow-card p-4 flex flex-col gap-1">
    <span class="text-xs font-medium text-ink-muted">{store.t.metrics.idleSleepsSaved}</span>
    <span class="font-mono text-2xl font-semibold tabular-nums text-ink">
      {summary.totalIdleSleeps}
    </span>
    <span class="text-xs text-subtle">{store.t.metrics.autoHibernations}</span>
  </div>
</section>
