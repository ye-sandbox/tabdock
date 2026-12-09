<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
  import Plus from '@lucide/svelte/icons/plus';
  import Settings from '@lucide/svelte/icons/settings';
  import Terminal from '@lucide/svelte/icons/terminal';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();
  const summary = $derived(store.workspaceMetrics);
  const rssMb = $derived(
    store.systemMetrics ? Math.round(store.systemMetrics.rssBytes / (1024 * 1024)) : null
  );
</script>

<div class="px-4 pt-3 pb-2 border-b border-border flex flex-col gap-2">
  <div class="flex items-center justify-between gap-2">
    <button
      type="button"
      onclick={() => store.setStageMode('surface')}
      class="font-display text-base font-semibold tracking-tight text-ink whitespace-nowrap text-left cursor-pointer"
    >
      TabDock
    </button>

    <button
      type="button"
      onclick={() => store.toggleSidebar()}
      aria-label={store.t.sidebar.collapseSidebar}
      title={store.t.sidebar.collapseSidebar}
      class="inline-flex items-center justify-center w-10 h-10 rounded-control text-ink-muted hover:text-ink hover:bg-hover tablyn-instant cursor-pointer"
    >
      <PanelLeftClose class="w-4 h-4" aria-hidden="true" />
    </button>
  </div>

  <button
    type="button"
    onclick={() => store.setStageMode('metrics')}
    title={store.t.sidebar.openMetricsTitle}
    class="flex items-center justify-between gap-2 px-2 py-2 rounded-control text-left text-xs text-ink-muted hover:bg-hover hover:text-ink tablyn-interactive cursor-pointer"
  >
    <span class="flex items-center gap-2 font-mono tabular-nums truncate">
      <span class="text-ink font-medium">
        {store.t.sidebar.liveOfTotal(summary.liveServices, summary.totalServices)}
      </span>
      {#if summary.unreachableServices > 0}
        <span aria-hidden="true" class="text-subtle">·</span>
        <span class="text-danger font-medium">
          {store.t.sidebar.downCount(summary.unreachableServices)}
        </span>
      {/if}
    </span>

    {#if rssMb !== null}
      <span class="font-mono tabular-nums text-subtle shrink-0">{rssMb} MB</span>
    {/if}
  </button>

  <div class="flex items-center justify-between gap-1 pt-1">
    <button
      type="button"
      onclick={() => store.setStageMode('add-service')}
      aria-label={store.t.sidebar.addService}
      title={store.t.sidebar.addService}
      class={`inline-flex items-center justify-center flex-1 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'add-service'
          ? 'bg-accent text-accent-ink'
          : 'bg-surface text-ink hover:bg-surface-raised border border-border'
      }`}
    >
      <Plus class="w-4 h-4" aria-hidden="true" />
    </button>

    <button
      type="button"
      onclick={() => store.toggleCommandPalette()}
      aria-label={store.t.sidebar.commandPalette}
      title={store.t.sidebar.commandPaletteTitle}
      class={`inline-flex items-center justify-center flex-1 h-10 rounded-control tablyn-instant cursor-pointer ${
        store.stageMode === 'command-palette'
          ? 'bg-selected text-ink border border-border-strong'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Terminal class="w-4 h-4" aria-hidden="true" />
    </button>

    <button
      type="button"
      onclick={() => store.setStageMode('metrics')}
      aria-label={store.t.sidebar.metrics}
      title={store.t.sidebar.metricsTitle}
      class={`inline-flex items-center justify-center flex-1 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'metrics'
          ? 'bg-selected text-ink border border-border-strong'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Activity class="w-4 h-4" aria-hidden="true" />
    </button>

    {#if store.hasVault}
      <button
        type="button"
        onclick={() => store.setStageMode('vault')}
        aria-label={store.t.sidebar.vault}
        title={store.t.sidebar.vaultTitle}
        class={`inline-flex items-center justify-center flex-1 h-10 rounded-control tablyn-interactive cursor-pointer ${
          store.stageMode === 'vault'
            ? 'bg-selected text-ink border border-border-strong'
            : 'text-ink-muted hover:text-ink hover:bg-hover'
        }`}
      >
        <KeyRound class="w-4 h-4" aria-hidden="true" />
      </button>
    {/if}

    <button
      type="button"
      onclick={() => store.setStageMode('settings')}
      aria-label={store.t.sidebar.settings}
      title={store.t.sidebar.settingsTitle}
      class={`inline-flex items-center justify-center flex-1 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'settings'
          ? 'bg-selected text-ink border border-border-strong'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Settings class="w-4 h-4" aria-hidden="true" />
    </button>
  </div>
</div>
