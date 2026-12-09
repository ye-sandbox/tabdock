<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Monitor from '@lucide/svelte/icons/monitor';
  import Moon from '@lucide/svelte/icons/moon';
  import Play from '@lucide/svelte/icons/play';
  import Plus from '@lucide/svelte/icons/plus';
  import Settings from '@lucide/svelte/icons/settings';
  import type { ServiceItem, WorkspaceMetricsSummary } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props =
    | {
        kind: 'empty';
        metrics: WorkspaceMetricsSummary;
        onAddService: () => void;
        onOpenSettings: () => void;
        onOpenMetrics: () => void;
      }
    | {
        kind: 'external';
        service: ServiceItem;
        onOpenTab: () => void | Promise<void>;
        onSwitchEmbedded: () => void | Promise<void>;
      }
    | {
        kind: 'sleeping';
        service: ServiceItem;
        onWake: () => void | Promise<void>;
        onOpenTab: () => void | Promise<void>;
      };

  let props: Props = $props();
  const store = getTabDockStore();
</script>

{#if props.kind === 'empty'}
  <div class="flex-1 min-h-0 flex items-center justify-center p-8 bg-canvas">
    <div
      class="w-full max-w-md rounded-outer bg-surface border border-border p-8 flex flex-col gap-6"
    >
      <div class="flex flex-col gap-2">
        <h1 class="font-display text-xl font-semibold text-ink">
          {store.t.stage.selectOrAddTitle}
        </h1>
        <p class="text-sm text-ink-muted font-mono tabular-nums">
          {store.t.stage.summaryCounts(props.metrics.liveServices, props.metrics.sleepingServices)}
          {#if props.metrics.unreachableServices > 0}
            ·
            <button
              type="button"
              onclick={props.onOpenMetrics}
              class="text-danger hover:underline cursor-pointer"
            >
              {store.t.stage.downViewMetrics(props.metrics.unreachableServices)}
            </button>
          {/if}
        </p>
      </div>

      <div class="flex items-center gap-3">
        <button
          type="button"
          onclick={props.onAddService}
          class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <Plus class="w-4 h-4" aria-hidden="true" />
          <span>{store.t.stage.addService}</span>
        </button>
        <button
          type="button"
          onclick={props.onOpenSettings}
          class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-surface-raised border border-border text-ink text-sm font-medium hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <Settings class="w-4 h-4" aria-hidden="true" />
          <span>{store.t.stage.openSettings}</span>
        </button>
      </div>
    </div>
  </div>
{:else if props.kind === 'external'}
  <div class="absolute inset-0 flex flex-col p-6 bg-canvas overflow-y-auto">
    <div
      class="flex-1 min-h-full w-full rounded-outer border border-dashed border-border-strong bg-surface/60 flex flex-col overflow-hidden"
    >
      <div
        class="px-5 py-3 bg-sidebar border-b border-border flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2 min-w-0 text-xs text-ink-muted">
          <Monitor class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
          <span class="font-medium text-ink whitespace-nowrap">
            {store.t.stage.externalModeBadge}
          </span>
          <span aria-hidden="true" class="text-subtle hidden sm:inline">·</span>
          <span class="font-mono text-subtle truncate hidden sm:inline">{props.service.url}</span>
        </div>
        <span class="text-xs font-mono text-subtle whitespace-nowrap">
          {store.t.common.browserTab}
        </span>
      </div>

      <div class="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div
          class="w-full max-w-lg rounded-outer bg-surface border border-border p-8 flex flex-col gap-6"
        >
          <div class="flex flex-col gap-2">
            <div class="flex items-center gap-2 text-ink-muted">
              <ExternalLink class="w-4 h-4 shrink-0" aria-hidden="true" />
              <span class="text-xs font-medium">{store.t.stage.externalModeBadge}</span>
            </div>
            <h2 class="font-display text-xl font-semibold text-ink">{props.service.name}</h2>
            <p class="font-mono text-xs text-subtle break-all">{props.service.url}</p>
            <p class="text-sm text-ink-muted pt-1 leading-relaxed">
              {store.t.stage.externalModeDescription}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onclick={() => void props.onOpenTab()}
              class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
            >
              <ExternalLink class="w-4 h-4" aria-hidden="true" />
              <span>{store.t.stage.openInBrowserTab}</span>
            </button>
            <button
              type="button"
              onclick={() => void props.onSwitchEmbedded()}
              class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-surface-raised border border-border text-ink text-sm font-medium hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
            >
              <Layers class="w-4 h-4" aria-hidden="true" />
              <span>{store.t.stage.switchToEmbedded}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
{:else}
  <div class="absolute inset-0 flex flex-col p-6 bg-canvas overflow-y-auto">
    <div
      class="flex-1 min-h-full w-full rounded-outer border border-dashed border-border bg-surface/40 flex flex-col overflow-hidden"
    >
      <div
        class="px-5 py-3 bg-sidebar border-b border-border flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2 min-w-0 text-xs text-ink-muted">
          <Moon class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
          <span class="font-medium text-ink whitespace-nowrap">{props.service.name}</span>
          <span aria-hidden="true" class="text-subtle hidden sm:inline">·</span>
          <span class="font-mono text-subtle truncate hidden sm:inline">{props.service.url}</span>
        </div>
        <span class="text-xs font-mono text-subtle whitespace-nowrap">
          {store.t.common.sleeping}
        </span>
      </div>

      <div class="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div
          class="w-full max-w-md rounded-outer bg-surface border border-border p-8 flex flex-col gap-6"
        >
          <div class="flex flex-col gap-2">
            <div
              class="inline-flex items-center justify-center w-10 h-10 rounded-inner bg-surface-raised border border-border text-ink-muted"
            >
              <Moon class="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 class="font-display text-xl font-semibold text-ink pt-1">
              {store.t.stage.serviceSleeping(props.service.name)}
            </h2>
            <p class="text-sm text-ink-muted leading-relaxed">
              {store.t.stage.sleepingDescription}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onclick={() => void props.onWake()}
              class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
            >
              <Play class="w-4 h-4" aria-hidden="true" />
              <span>{store.t.stage.wakeService}</span>
            </button>
            <button
              type="button"
              onclick={() => void props.onOpenTab()}
              class="inline-flex items-center gap-2 px-4 h-10 rounded-control bg-surface-raised border border-border text-ink text-sm font-medium hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
            >
              <ExternalLink class="w-4 h-4" aria-hidden="true" />
              <span>{store.t.stage.openInBrowserTab}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
