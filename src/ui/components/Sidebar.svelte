<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Command from '@lucide/svelte/icons/command';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Moon from '@lucide/svelte/icons/moon';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { ServiceItem } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();
  let draggedGroupId = $state<string | null>(null);

  function servicesForGroup(groupId: string): ServiceItem[] {
    return store.filteredServices.filter((svc) => svc.groupId === groupId);
  }

  function handleGroupDragStart(event: DragEvent, groupId: string) {
    draggedGroupId = groupId;
    event.dataTransfer?.setData('text/plain', groupId);
  }

  function handleGroupDragOver(event: DragEvent) {
    event.preventDefault();
  }

  async function handleGroupDrop(event: DragEvent, targetGroupId: string) {
    event.preventDefault();
    const sourceId = draggedGroupId ?? event.dataTransfer?.getData('text/plain') ?? null;
    draggedGroupId = null;
    if (sourceId && sourceId !== targetGroupId) {
      await store.reorderGroups(sourceId, targetGroupId);
    }
  }
</script>

<aside class="flex h-full w-72 shrink-0 flex-col border-r border-border bg-card">
  <header class="flex items-center justify-between border-b border-border px-4 py-3">
    <div class="flex items-center gap-2">
      <Layers class="size-5 text-primary" aria-hidden="true" />
      <span class="text-sm font-semibold tracking-tight">TabDock</span>
    </div>
    <span
      class="rounded bg-secondary px-2 py-1 font-mono text-xs tabular-nums text-muted-foreground"
    >
      {store.liveCount} live
    </span>
  </header>

  <div class="border-b border-border p-3">
    <div class="flex items-center gap-2">
      <div class="relative flex flex-1 items-center">
        <Search
          class="pointer-events-none absolute left-3 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          bind:value={store.searchQuery}
          placeholder="Filter services..."
          aria-label="Filter services"
          class="w-full rounded-md border border-input bg-background py-2 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
        />
      </div>
      <button
        type="button"
        aria-label="Open command palette"
        title="Command Palette (Ctrl+K)"
        onclick={() => store.openCommandPalette()}
        class="flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-2 font-mono text-xs text-muted-foreground hover:text-foreground"
      >
        <Command class="size-3.5" aria-hidden="true" />
        <span>K</span>
      </button>
    </div>
  </div>

  <nav class="flex-1 overflow-y-auto p-2" aria-label="Services">
    {#each store.groups as group, groupIndex (group.id)}
      {@const groupServices = servicesForGroup(group.id)}
      <section class="mb-3">
        <div
          role="group"
          aria-label={`${group.name} group`}
          draggable={true}
          ondragstart={(e) => handleGroupDragStart(e, group.id)}
          ondragover={handleGroupDragOver}
          ondrop={(e) => handleGroupDrop(e, group.id)}
          class="group/hdr flex w-full items-center justify-between gap-1 rounded-md px-2 py-1 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:bg-secondary"
        >
          <button
            type="button"
            onclick={() => store.toggleGroupCollapsed(group.id)}
            class="flex min-w-0 flex-1 items-center gap-1 text-left"
          >
            {#if group.collapsed}
              <ChevronRight class="size-3 shrink-0" aria-hidden="true" />
            {:else}
              <ChevronDown class="size-3 shrink-0" aria-hidden="true" />
            {/if}
            <span class="truncate">{group.name}</span>
          </button>
          <div class="flex shrink-0 items-center gap-0.5">
            {#if groupIndex > 0}
              <button
                type="button"
                aria-label={`Move ${group.name} up`}
                onclick={() => store.moveGroup(group.id, 'up')}
                class="rounded p-0.5 opacity-0 hover:bg-background group-hover/hdr:opacity-100 focus-visible:opacity-100"
              >
                <ArrowUp class="size-3" aria-hidden="true" />
              </button>
            {/if}
            {#if groupIndex < store.groups.length - 1}
              <button
                type="button"
                aria-label={`Move ${group.name} down`}
                onclick={() => store.moveGroup(group.id, 'down')}
                class="rounded p-0.5 opacity-0 hover:bg-background group-hover/hdr:opacity-100 focus-visible:opacity-100"
              >
                <ArrowDown class="size-3" aria-hidden="true" />
              </button>
            {/if}
            <span class="ml-1 font-mono tabular-nums">{groupServices.length}</span>
          </div>
        </div>

        {#if !group.collapsed}
          <ul class="mt-1 flex flex-col gap-1">
            {#each groupServices as svc (svc.id)}
              {@const isActive = store.activeServiceId === svc.id && store.stageMode === 'surface'}
              {@const isLive = store.getSurfaceStatus(svc.id) === 'live'}
              {@const health = store.getServiceHealth(svc.id)}
              <li
                class="group flex items-center gap-1 rounded-md px-2 py-2 transition-colors {isActive
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'}"
              >
                <button
                  type="button"
                  onclick={() => store.selectService(svc.id)}
                  class="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    class="size-2 shrink-0 rounded-full {svc.openMode === 'tab'
                      ? 'bg-muted-foreground'
                      : isLive
                        ? 'bg-success'
                        : 'bg-border'}"
                    aria-hidden="true"
                  ></span>
                  <span class="truncate text-sm font-medium">{svc.name}</span>
                  {#if health.status !== 'unknown'}
                    <span
                      role="status"
                      aria-label={`${svc.name} health: ${health.status}`}
                      title={health.status === 'reachable'
                        ? health.latencyMs !== undefined
                          ? `Reachable (${health.latencyMs} ms)`
                          : 'Reachable'
                        : health.status === 'checking'
                          ? 'Checking reachability...'
                          : health.error
                            ? `Unreachable: ${health.error}`
                            : 'Unreachable'}
                      class="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] leading-none {health.status ===
                      'reachable'
                        ? 'bg-success/15 text-success'
                        : health.status === 'checking'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-destructive/15 text-destructive'}"
                    >
                      {health.status === 'reachable'
                        ? health.latencyMs !== undefined
                          ? `${health.latencyMs}ms`
                          : 'up'
                        : health.status === 'checking'
                          ? '...'
                          : 'down'}
                    </span>
                  {/if}
                </button>

                <div class="flex shrink-0 items-center gap-1">
                  {#if svc.openMode === 'embed'}
                    <button
                      type="button"
                      aria-label={svc.pinned ? `Unpin ${svc.name}` : `Pin ${svc.name}`}
                      onclick={() => store.togglePin(svc.id)}
                      class="rounded p-1 hover:bg-background {svc.pinned
                        ? 'text-warning'
                        : 'text-muted-foreground opacity-0 group-hover:opacity-100'}"
                    >
                      <Pin class="size-3" aria-hidden="true" />
                    </button>
                  {:else}
                    <ExternalLink class="size-3 text-muted-foreground" aria-hidden="true" />
                  {/if}

                  {#if isLive && !svc.pinned}
                    <button
                      type="button"
                      aria-label={`Sleep ${svc.name}`}
                      onclick={() => store.sleepService(svc.id)}
                      class="rounded p-1 text-muted-foreground opacity-0 hover:bg-background group-hover:opacity-100"
                    >
                      <Moon class="size-3" aria-hidden="true" />
                    </button>
                  {/if}

                  <button
                    type="button"
                    aria-label={`Edit ${svc.name}`}
                    onclick={() => store.startEditService(svc.id)}
                    class="rounded p-1 text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Pencil class="size-3" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete ${svc.name}`}
                    onclick={() => store.removeService(svc.id)}
                    class="rounded p-1 text-muted-foreground opacity-0 hover:bg-background hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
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

  <footer class="flex flex-col gap-2 border-t border-border p-3">
    <button
      type="button"
      onclick={() => store.setStageMode('add-service')}
      class="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
    >
      <Plus class="size-4" aria-hidden="true" />
      Add Service
    </button>

    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={() => store.sleepAllUnpinned()}
        class="flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-background px-2 py-2 text-xs text-muted-foreground hover:text-foreground"
      >
        <Moon class="size-3" aria-hidden="true" />
        Sleep Idle
      </button>
      <button
        type="button"
        aria-label="Check service health"
        title="Check service health"
        disabled={store.isCheckingHealth || store.services.length === 0}
        onclick={() => store.checkAllServicesHealth()}
        class="flex items-center justify-center rounded-md border border-border bg-background p-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
      >
        <Activity class="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Workspace settings"
        onclick={() => store.setStageMode('settings')}
        class="flex items-center justify-center rounded-md border border-border bg-background p-2 text-muted-foreground hover:text-foreground"
      >
        <Settings class="size-4" aria-hidden="true" />
      </button>
    </div>
  </footer>
</aside>
