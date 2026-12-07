<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Command from '@lucide/svelte/icons/command';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import Moon from '@lucide/svelte/icons/moon';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import Settings from '@lucide/svelte/icons/settings';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { ServiceGroup, ServiceItem } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    hasVault?: boolean;
    onSleepService?: (serviceId: string) => void | Promise<void>;
    onSleepAllUnpinned?: () => void | Promise<void>;
    onRemoveService?: (serviceId: string) => void | Promise<void>;
  };

  let { hasVault = false, onSleepService, onSleepAllUnpinned, onRemoveService }: Props = $props();
  const store = getTabDockStore();

  let newGroupName = $state('');
  let showGroupInput = $state(false);

  const sortedGroups = $derived([...store.groups].sort((a, b) => a.order - b.order));
  const liveCount = $derived(
    store.services.filter((svc) => store.getSurfaceStatus(svc.id) !== 'sleeping').length
  );

  function servicesInGroup(groupId: string): ServiceItem[] {
    return store.services.filter((svc) => svc.groupId === groupId);
  }

  function statusDotClass(serviceId: string): string {
    const status = store.getSurfaceStatus(serviceId);
    if (status === 'live') return 'bg-success';
    return 'bg-muted-foreground/40';
  }

  async function handleAddGroup(event: SubmitEvent) {
    event.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    await store.addGroup(trimmed);
    newGroupName = '';
    showGroupInput = false;
  }

  function handleGroupKeydown(group: ServiceGroup, event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void store.toggleGroupCollapsed(group.id);
    }
  }
</script>

<aside
  aria-label="Workspace Sidebar"
  class="flex h-full w-72 shrink-0 flex-col border-r border-border bg-card text-card-foreground"
>
  <header class="flex items-center justify-between border-b border-border px-3 py-3">
    <div>
      <h1 class="text-sm font-semibold tracking-tight">TabDock</h1>
      <p class="text-xs text-muted-foreground tabular-nums">
        {liveCount} live / {store.services.length} total
      </p>
    </div>
    <div class="flex items-center gap-1">
      <button
        type="button"
        aria-label="Add Service"
        title="Add Service"
        class="rounded-md p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        onclick={() => store.setStageMode('add-service')}
      >
        <Plus class="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Command Palette"
        title="Command Palette (Ctrl+K)"
        class="rounded-md p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        onclick={() => store.openCommandPalette()}
      >
        <Command class="size-4" aria-hidden="true" />
      </button>
      {#if hasVault}
        <button
          type="button"
          aria-label="Vault Credentials"
          title="Vault Credentials"
          class="rounded-md p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          onclick={() => store.setStageMode('vault')}
        >
          <KeyRound class="size-4" aria-hidden="true" />
        </button>
      {/if}
      <button
        type="button"
        aria-label="Workspace Settings"
        title="Settings"
        class="rounded-md p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        onclick={() => store.setStageMode('settings')}
      >
        <Settings class="size-4" aria-hidden="true" />
      </button>
    </div>
  </header>

  <div class="flex items-center justify-between border-b border-border px-3 py-2 text-xs">
    <button
      type="button"
      class="rounded px-2 py-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
      onclick={() => (showGroupInput = !showGroupInput)}
    >
      + Group
    </button>
    <div class="flex items-center gap-1">
      <button
        type="button"
        aria-label="Check All Services Health"
        title="Check Health"
        class="rounded p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        onclick={() => void store.checkAllServicesHealth()}
      >
        <Activity class="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Sleep All Unpinned"
        title="Sleep Unpinned"
        class="rounded p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        onclick={() => void (onSleepAllUnpinned ? onSleepAllUnpinned() : store.sleepAllUnpinned())}
      >
        <Moon class="size-4" aria-hidden="true" />
      </button>
    </div>
  </div>

  {#if showGroupInput}
    <form class="flex gap-2 border-b border-border px-3 py-2" onsubmit={handleAddGroup}>
      <input
        type="text"
        bind:value={newGroupName}
        placeholder="Group name..."
        aria-label="New group name"
        class="min-w-0 flex-1 appearance-none rounded border border-input bg-background px-2 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <button
        type="submit"
        class="rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
      >
        Add
      </button>
    </form>
  {/if}

  <nav aria-label="Service Groups" class="flex-1 space-y-3 overflow-y-auto p-2">
    {#each sortedGroups as group, idx (group.id)}
      {@const groupServices = servicesInGroup(group.id)}
      <section class="space-y-1">
        <div
          class="flex items-center justify-between px-1 py-1 text-xs font-medium text-muted-foreground"
        >
          <div
            role="button"
            tabindex="0"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-1 hover:text-foreground"
            onclick={() => void store.toggleGroupCollapsed(group.id)}
            onkeydown={(e) => handleGroupKeydown(group, e)}
          >
            {#if group.collapsed}
              <ChevronRight class="size-3 shrink-0" aria-hidden="true" />
            {:else}
              <ChevronDown class="size-3 shrink-0" aria-hidden="true" />
            {/if}
            <span class="truncate">{group.name}</span>
            <span class="text-muted-foreground/70 tabular-nums">({groupServices.length})</span>
          </div>
          <div class="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Move ${group.name} up`}
              disabled={idx === 0}
              class="rounded p-1 hover:bg-secondary disabled:opacity-30"
              onclick={() => void store.moveGroup(group.id, 'up')}
            >
              <ArrowUp class="size-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Move ${group.name} down`}
              disabled={idx === sortedGroups.length - 1}
              class="rounded p-1 hover:bg-secondary disabled:opacity-30"
              onclick={() => void store.moveGroup(group.id, 'down')}
            >
              <ArrowDown class="size-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {#if !group.collapsed}
          <ul class="space-y-1">
            {#each groupServices as svc (svc.id)}
              {@const isActive = store.activeServiceId === svc.id && store.stageMode === 'surface'}
              {@const health = store.getServiceHealth(svc.id)}
              <li
                class={`group flex items-center justify-between rounded-md px-2 py-2 text-xs transition ${
                  isActive
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                }`}
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 items-center gap-2 text-left"
                  onclick={() => void store.selectService(svc.id)}
                >
                  <span
                    class={`size-2 shrink-0 rounded-full ${statusDotClass(svc.id)}`}
                    aria-hidden="true"
                  ></span>
                  <span class="truncate font-medium">{svc.name}</span>
                  {#if health.status === 'reachable' && health.latencyMs !== undefined}
                    <span class="shrink-0 font-mono text-[10px] text-success tabular-nums">
                      {health.latencyMs}ms
                    </span>
                  {:else if health.status === 'unreachable'}
                    <span class="shrink-0 text-[10px] text-destructive">down</span>
                  {/if}
                </button>
                <div class="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={svc.pinned ? `Unpin ${svc.name}` : `Pin ${svc.name}`}
                    class={`rounded p-1 hover:bg-background ${svc.pinned ? 'text-primary' : 'opacity-60'}`}
                    onclick={() => void store.togglePin(svc.id)}
                  >
                    <Pin class="size-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Sleep ${svc.name}`}
                    class="rounded p-1 opacity-60 hover:bg-background hover:opacity-100"
                    onclick={() =>
                      void (onSleepService ? onSleepService(svc.id) : store.sleepService(svc.id))}
                  >
                    <Moon class="size-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${svc.name}`}
                    class="rounded p-1 opacity-60 hover:bg-background hover:opacity-100"
                    onclick={() => store.startEditService(svc.id)}
                  >
                    <Pencil class="size-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${svc.name}`}
                    class="rounded p-1 opacity-60 hover:bg-background hover:text-destructive hover:opacity-100"
                    onclick={() =>
                      void (onRemoveService
                        ? onRemoveService(svc.id)
                        : store.removeService(svc.id))}
                  >
                    <Trash2 class="size-3" aria-hidden="true" />
                  </button>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/each}
  </nav>
</aside>
