<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import Moon from '@lucide/svelte/icons/moon';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Play from '@lucide/svelte/icons/play';
  import type { ServiceHealthState, ServiceItem } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import { isHealthDegraded } from './commandPaletteModel';

  type Props = {
    service: ServiceItem;
    isLive: boolean;
    isExternal: boolean;
    health?: ServiceHealthState | undefined;
    hasVault: boolean;
    onTogglePin: () => void | Promise<void>;
    onSleep: () => void | Promise<void>;
    onWake: () => void | Promise<void>;
    onOpenExternal: () => void | Promise<void>;
    onEdit: () => void;
    onOpenVault: () => void;
  };

  let {
    service,
    isLive,
    isExternal,
    health,
    hasVault,
    onTogglePin,
    onSleep,
    onWake,
    onOpenExternal,
    onEdit,
    onOpenVault,
  }: Props = $props();

  const store = getTabDockStore();

  function formatHost(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.host + (parsed.pathname !== '/' ? parsed.pathname : '');
    } catch {
      return url;
    }
  }

  const statusSummary = $derived(
    isExternal ? store.t.common.externalTab : isLive ? store.t.common.live : store.t.common.sleeping
  );
  const isDegraded = $derived(isHealthDegraded(health));
  const healthLabel = $derived(
    health?.status === 'unreachable'
      ? store.t.common.unreachable
      : health?.status === 'checking'
        ? store.t.sidebar.checking
        : typeof health?.latencyMs === 'number'
          ? `${health.latencyMs}ms`
          : store.t.common.unchecked
  );
</script>

<header
  class="h-10 shrink-0 px-4 bg-sidebar border-b border-border flex items-center justify-between gap-4"
>
  <div class="flex items-center gap-3 min-w-0">
    <span
      class={`w-2 h-2 rounded-full shrink-0 ${
        health?.status === 'unreachable' ? 'bg-danger' : isLive ? 'bg-success' : 'bg-subtle'
      }`}
      aria-hidden="true"
    ></span>
    <h1 class="text-sm font-semibold text-ink truncate whitespace-nowrap">{service.name}</h1>
    <span class="hidden md:inline font-mono text-xs text-subtle truncate">
      {formatHost(service.url)}
    </span>
    <span class="hidden sm:inline text-subtle text-xs" aria-hidden="true">·</span>
    <span
      class={`hidden sm:inline font-mono text-xs tabular-nums whitespace-nowrap shrink-0 ${
        health?.status === 'unreachable'
          ? 'text-danger'
          : isDegraded
            ? 'text-warning'
            : 'text-ink-muted'
      }`}
    >
      {statusSummary} · {healthLabel}
    </span>
  </div>

  <div class="flex items-center gap-1 shrink-0">
    <button
      type="button"
      onclick={() => void onTogglePin()}
      aria-pressed={service.pinned}
      title={service.pinned ? store.t.sidebar.unpinTitle : store.t.sidebar.pinTitle}
      class={`inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
        service.pinned
          ? 'bg-accent-soft text-accent'
          : 'text-ink-muted hover:text-ink hover:bg-hover'
      }`}
    >
      <Pin class="w-4 h-4 shrink-0" aria-hidden="true" />
      <span class="hidden lg:inline">
        {service.pinned ? store.t.common.pinned : store.t.common.pin}
      </span>
    </button>

    {#if !isExternal}
      <button
        type="button"
        onclick={() => void (isLive ? onSleep() : onWake())}
        title={isLive ? store.t.sidebar.sleepTitle : store.t.sidebar.wakeTitle}
        class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        {#if isLive}
          <Moon class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span class="hidden lg:inline">{store.t.common.sleep}</span>
        {:else}
          <Play class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span class="hidden lg:inline">{store.t.common.wake}</span>
        {/if}
      </button>
    {/if}

    <button
      type="button"
      onclick={() => void onOpenExternal()}
      title={store.t.stage.openInBrowserTab}
      class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
    >
      <ExternalLink class="w-4 h-4 shrink-0" aria-hidden="true" />
      <span class="hidden xl:inline">{store.t.common.browserTab}</span>
    </button>

    <button
      type="button"
      onclick={onEdit}
      title={store.t.stage.editServiceTitle}
      class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
    >
      <Pencil class="w-4 h-4 shrink-0" aria-hidden="true" />
      <span class="hidden xl:inline">{store.t.common.edit}</span>
    </button>

    {#if hasVault}
      <button
        type="button"
        onclick={onOpenVault}
        title={store.t.stage.openVaultTitle}
        class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <KeyRound class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span class="hidden xl:inline">{store.t.sidebar.vault}</span>
      </button>
    {/if}
  </div>
</header>
