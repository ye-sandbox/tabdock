<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Moon from '@lucide/svelte/icons/moon';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Play from '@lucide/svelte/icons/play';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { ServiceHealthState, ServiceItem, SurfaceStatus } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import { isHealthDegraded } from './commandPaletteModel';

  type Props = {
    service: ServiceItem;
    isActive: boolean;
    surfaceStatus: SurfaceStatus;
    health?: ServiceHealthState | undefined;
    onSelect: (id: string) => void | Promise<void>;
    onTogglePin: (id: string) => void | Promise<void>;
    onSleep: (id: string) => void | Promise<void>;
    onWake: (id: string) => void | Promise<void>;
    onEdit: (id: string) => void;
    onRemove: (id: string) => void | Promise<void>;
  };

  let {
    service,
    isActive,
    surfaceStatus,
    health,
    onSelect,
    onTogglePin,
    onSleep,
    onWake,
    onEdit,
    onRemove,
  }: Props = $props();

  const store = getTabDockStore();
  const isLive = $derived(service.openMode === 'embed' && surfaceStatus === 'live');
  const isExternal = $derived(service.openMode === 'tab');
  const isDown = $derived(health?.status === 'unreachable');
  const isDegraded = $derived(isHealthDegraded(health));
  const statusText = $derived(
    isExternal ? store.t.common.externalTab : isLive ? store.t.common.live : store.t.common.sleeping
  );
</script>

<div
  class={`group relative flex items-center gap-2 rounded-control px-2 min-h-10 tablyn-instant ${
    isActive ? 'bg-selected text-ink' : 'text-ink-muted hover:bg-hover hover:text-ink'
  }`}
>
  <button
    type="button"
    onclick={() => void onSelect(service.id)}
    aria-current={isActive ? 'page' : undefined}
    class="flex flex-1 min-w-0 items-center gap-2 py-2 text-left tablyn-instant cursor-pointer"
    title={`${service.name} — ${statusText}`}
  >
    <span
      class={`w-2 h-2 rounded-full shrink-0 ${
        isDown ? 'bg-danger' : isLive ? 'bg-success' : 'bg-subtle'
      }`}
      aria-hidden="true"
    ></span>
    <span class="sr-only">{statusText}</span>

    <span class="truncate text-sm font-medium flex-1 min-w-0">{service.name}</span>

    {#if service.pinned}
      <Pin class="w-3 h-3 shrink-0 text-accent" aria-label={store.t.sidebar.pinnedLiveAria} />
    {/if}

    {#if isExternal}
      <ExternalLink
        class="w-3 h-3 shrink-0 text-subtle"
        aria-label={store.t.sidebar.opensInBrowserTabAria}
      />
    {/if}

    <span
      class={`shrink-0 font-mono text-xs tabular-nums group-hover:hidden group-focus-within:hidden ${
        isDown ? 'text-danger font-medium' : isDegraded ? 'text-warning' : 'text-subtle'
      }`}
    >
      {#if isDown}
        {store.t.common.down}
      {:else if typeof health?.latencyMs === 'number'}
        {health.latencyMs}ms
      {/if}
    </span>
  </button>

  <div class="hidden group-hover:flex group-focus-within:flex items-center gap-1 shrink-0">
    <button
      type="button"
      onclick={() => void onTogglePin(service.id)}
      aria-label={service.pinned
        ? store.t.sidebar.unpinService(service.name)
        : store.t.sidebar.pinService(service.name)}
      title={service.pinned ? store.t.sidebar.unpinTitle : store.t.sidebar.pinTitle}
      class={`inline-flex items-center justify-center w-7 h-7 rounded-control tablyn-interactive cursor-pointer ${
        service.pinned
          ? 'text-accent hover:bg-surface'
          : 'text-ink-muted hover:text-ink hover:bg-surface'
      }`}
    >
      <Pin class="w-4 h-4" aria-hidden="true" />
    </button>

    {#if !isExternal}
      <button
        type="button"
        onclick={() => void (isLive ? onSleep(service.id) : onWake(service.id))}
        aria-label={isLive
          ? store.t.sidebar.sleepService(service.name)
          : store.t.sidebar.wakeService(service.name)}
        title={isLive ? store.t.sidebar.sleepTitle : store.t.sidebar.wakeTitle}
        class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-ink hover:bg-surface tablyn-interactive cursor-pointer"
      >
        {#if isLive}
          <Moon class="w-4 h-4" aria-hidden="true" />
        {:else}
          <Play class="w-4 h-4" aria-hidden="true" />
        {/if}
      </button>
    {/if}

    <button
      type="button"
      onclick={() => onEdit(service.id)}
      aria-label={store.t.sidebar.editService(service.name)}
      title={store.t.sidebar.editTitle}
      class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-ink hover:bg-surface tablyn-interactive cursor-pointer"
    >
      <Pencil class="w-4 h-4" aria-hidden="true" />
    </button>

    <button
      type="button"
      onclick={() => void onRemove(service.id)}
      aria-label={store.t.sidebar.removeService(service.name)}
      title={store.t.sidebar.removeTitle}
      class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-danger hover:bg-danger-soft tablyn-interactive cursor-pointer"
    >
      <Trash2 class="w-4 h-4" aria-hidden="true" />
    </button>
  </div>
</div>
