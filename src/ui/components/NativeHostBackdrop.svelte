<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Monitor from '@lucide/svelte/icons/monitor';
  import Pencil from '@lucide/svelte/icons/pencil';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import type { SurfaceBounds } from '../../core/ports';
  import type { ServiceHealthState, ServiceItem } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import { isHealthDegraded } from './commandPaletteModel';

  type Props = {
    service: ServiceItem;
    groupName?: string | undefined;
    health?: ServiceHealthState | undefined;
    bounds: SurfaceBounds | null;
    isCheckingHealth: boolean;
    onEdit: () => void;
    onOpenExternal: () => void | Promise<void>;
    onCheckHealth: () => void | Promise<void>;
  };

  let {
    service,
    groupName,
    health,
    bounds,
    isCheckingHealth,
    onEdit,
    onOpenExternal,
    onCheckHealth,
  }: Props = $props();

  const store = getTabDockStore();
  const degraded = $derived(isHealthDegraded(health));
</script>

<div class="absolute inset-0 flex flex-col p-6 bg-canvas overflow-y-auto">
  <div
    class="flex-1 min-h-full w-full rounded-outer border border-border bg-surface flex flex-col overflow-hidden"
  >
    <div
      class="px-5 py-3 bg-sidebar border-b border-border flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2 min-w-0 text-xs text-ink-muted">
        <Monitor class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
        <span class="font-medium text-ink whitespace-nowrap">
          {store.t.stage.nativeHostBadge}
        </span>
        {#if groupName}
          <span aria-hidden="true" class="text-subtle">·</span>
          <span class="whitespace-nowrap">{groupName}</span>
        {/if}
      </div>
      {#if bounds}
        <span class="font-mono text-xs tabular-nums text-subtle shrink-0">
          {store.t.stage.viewportRect(bounds.x, bounds.y, bounds.width, bounds.height)}
        </span>
      {/if}
    </div>

    <div class="flex-1 flex items-center justify-center p-6 sm:p-8">
      <div
        class="w-full max-w-lg rounded-outer bg-canvas border border-border p-6 flex flex-col gap-4"
      >
        <h2 class="font-display text-lg font-semibold text-ink">
          {store.t.stage.nativeWebViewActiveTitle(service.name)}
        </h2>
        <p class="font-mono text-xs text-ink-muted break-all">{service.url}</p>
        <div class="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <span
            class={health?.status === 'unreachable'
              ? 'text-danger'
              : degraded
                ? 'text-warning'
                : health?.status === 'reachable'
                  ? 'text-success'
                  : 'text-subtle'}
          >
            {health?.status === 'unreachable'
              ? store.t.common.unreachable
              : degraded
                ? store.t.common.degraded
                : health?.status === 'reachable'
                  ? store.t.common.healthy
                  : store.t.common.unchecked}
          </span>
          {#if typeof health?.latencyMs === 'number'}
            <span class="text-subtle">·</span>
            <span class="text-ink-muted">{health.latencyMs}ms</span>
          {/if}
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onclick={onEdit}
            class="inline-flex items-center gap-2 px-3 h-9 rounded-control bg-surface border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive cursor-pointer"
          >
            <Pencil class="w-4 h-4" aria-hidden="true" />
            <span>{store.t.common.edit}</span>
          </button>
          <button
            type="button"
            onclick={() => void onCheckHealth()}
            disabled={isCheckingHealth}
            class="inline-flex items-center gap-2 px-3 h-9 rounded-control bg-surface border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive cursor-pointer"
          >
            <RefreshCw
              class={`w-4 h-4 ${isCheckingHealth ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{store.t.common.check}</span>
          </button>
          <button
            type="button"
            onclick={() => void onOpenExternal()}
            class="inline-flex items-center gap-2 px-3 h-9 rounded-control bg-surface border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive cursor-pointer"
          >
            <ExternalLink class="w-4 h-4" aria-hidden="true" />
            <span>{store.t.stage.openInBrowserTab}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</div>
