<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
  import Plus from '@lucide/svelte/icons/plus';
  import Settings from '@lucide/svelte/icons/settings';
  import Terminal from '@lucide/svelte/icons/terminal';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();
  const summary = $derived(store.workspaceMetrics);
</script>

<aside
  aria-label={store.t.sidebar.navAria}
  class="w-16 shrink-0 h-full bg-sidebar border-r border-border flex flex-col items-center py-2 gap-2 tablyn-instant"
>
  <button
    type="button"
    onclick={() => store.toggleSidebar()}
    aria-label={store.t.sidebar.expandSidebar}
    title={store.t.sidebar.expandSidebar}
    class="inline-flex items-center justify-center w-10 h-10 rounded-control text-ink-muted hover:text-ink hover:bg-hover tablyn-instant cursor-pointer"
  >
    <PanelLeftOpen class="w-4 h-4" aria-hidden="true" />
  </button>

  <div class="w-8 h-px bg-border"></div>

  <nav aria-label={store.t.sidebar.primaryActionsAria} class="flex flex-col items-center gap-1">
    <button
      type="button"
      onclick={() => store.setStageMode('add-service')}
      aria-label={store.t.sidebar.addService}
      title={store.t.sidebar.addService}
      class={`inline-flex items-center justify-center w-10 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'add-service'
          ? 'bg-selected text-ink'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Plus class="w-4 h-4" aria-hidden="true" />
    </button>

    <button
      type="button"
      onclick={() => store.toggleCommandPalette()}
      aria-label={store.t.sidebar.commandPalette}
      title={store.t.sidebar.commandPaletteTitle}
      class={`inline-flex items-center justify-center w-10 h-10 rounded-control tablyn-instant cursor-pointer ${
        store.stageMode === 'command-palette'
          ? 'bg-selected text-ink'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Terminal class="w-4 h-4" aria-hidden="true" />
    </button>

    <button
      type="button"
      onclick={() => store.setStageMode('metrics')}
      aria-label={store.t.sidebar.metricsTitle}
      title={store.t.sidebar.metricsRailTitle(summary.liveServices, summary.totalServices)}
      class={`relative inline-flex items-center justify-center w-10 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'metrics'
          ? 'bg-selected text-ink'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Activity class="w-4 h-4" aria-hidden="true" />
      {#if summary.unreachableServices > 0}
        <span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-danger" aria-hidden="true"
        ></span>
      {/if}
    </button>

    {#if store.hasVault}
      <button
        type="button"
        onclick={() => store.setStageMode('vault')}
        aria-label={store.t.sidebar.vaultAria}
        title={store.t.sidebar.vaultTitle}
        class={`inline-flex items-center justify-center w-10 h-10 rounded-control tablyn-interactive cursor-pointer ${
          store.stageMode === 'vault'
            ? 'bg-selected text-ink'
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
      class={`inline-flex items-center justify-center w-10 h-10 rounded-control tablyn-interactive cursor-pointer ${
        store.stageMode === 'settings'
          ? 'bg-selected text-ink'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Settings class="w-4 h-4" aria-hidden="true" />
    </button>
  </nav>

  <div class="w-8 h-px bg-border"></div>

  <div class="flex-1 w-full overflow-y-auto flex flex-col items-center gap-1 px-2">
    {#each store.services as svc (svc.id)}
      {@const active = store.stageMode === 'surface' && store.activeServiceId === svc.id}
      {@const live = svc.openMode === 'embed' && store.surfaceStatusById[svc.id] === 'live'}
      {@const down = store.healthByServiceId[svc.id]?.status === 'unreachable'}
      <button
        type="button"
        onclick={() => void store.selectService(svc.id)}
        aria-current={active ? 'page' : undefined}
        aria-label={svc.name}
        title={`${svc.name} (${live ? store.t.common.live : store.t.common.sleeping})`}
        class={`relative inline-flex items-center justify-center w-10 h-10 rounded-control font-mono text-xs font-semibold tablyn-instant cursor-pointer ${
          active ? 'bg-selected text-ink' : 'text-ink-muted hover:bg-hover hover:text-ink'
        }`}
      >
        <span>{svc.name.slice(0, 2).toUpperCase()}</span>
        <span
          class={`absolute bottom-1 right-1 w-2 h-2 rounded-full ${
            down ? 'bg-danger' : live ? 'bg-success' : 'bg-subtle'
          }`}
          aria-hidden="true"
        ></span>
      </button>
    {/each}
  </div>
</aside>
