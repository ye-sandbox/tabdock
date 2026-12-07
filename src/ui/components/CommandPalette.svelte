<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Command from '@lucide/svelte/icons/command';
  import Moon from '@lucide/svelte/icons/moon';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import { getTabDockStore } from '../../core/workspace.svelte';

  interface PaletteItem {
    id: string;
    kind: 'service' | 'action';
    label: string;
    detail: string;
    keywords: string;
    badge?: string;
    run: () => void | Promise<void>;
  }

  const store = getTabDockStore();

  let query = $state('');
  let selectedIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const allItems = $derived.by((): PaletteItem[] => {
    const groupNameById = new Map(store.groups.map((g) => [g.id, g.name]));

    const serviceItems: PaletteItem[] = store.services.map((svc) => {
      const groupName = groupNameById.get(svc.groupId) ?? 'Service';
      const health = store.getServiceHealth(svc.id);
      const surfaceStatus = svc.openMode === 'tab' ? 'tab' : store.getSurfaceStatus(svc.id);
      const badge =
        health.status === 'reachable'
          ? 'reachable'
          : health.status === 'unreachable'
            ? 'unreachable'
            : surfaceStatus;

      return {
        id: `service:${svc.id}`,
        kind: 'service',
        label: svc.name,
        detail: `${groupName} · ${svc.url}`,
        keywords: `${svc.name} ${svc.url} ${groupName}`.toLowerCase(),
        badge,
        run: () => store.selectService(svc.id),
      };
    });

    const actionItems: PaletteItem[] = [
      {
        id: 'action:add-service',
        kind: 'action',
        label: 'Add Service',
        detail: 'Create a new embedded or external-tab service',
        keywords: 'add new service create',
        run: () => store.setStageMode('add-service'),
      },
      {
        id: 'action:check-health',
        kind: 'action',
        label: 'Check Service Health',
        detail: 'Ping all configured services via background worker',
        keywords: 'health ping check status reachability',
        run: () => {
          store.closeCommandPalette();
          void store.checkAllServicesHealth();
        },
      },
      {
        id: 'action:sleep-idle',
        kind: 'action',
        label: 'Sleep Idle Services',
        detail: 'Hibernate all unpinned embedded surfaces',
        keywords: 'sleep hibernate idle unpinned',
        run: () => {
          store.sleepAllUnpinned();
          store.closeCommandPalette();
        },
      },
      {
        id: 'action:settings',
        kind: 'action',
        label: 'Workspace Settings',
        detail: 'Configure idle sleep and JSON backup import/export',
        keywords: 'settings preferences backup export import',
        run: () => store.setStageMode('settings'),
      },
    ];

    if (store.activeService) {
      const activeSvc = store.activeService;
      actionItems.unshift({
        id: `action:edit-active:${activeSvc.id}`,
        kind: 'action',
        label: `Edit ${activeSvc.name}`,
        detail: 'Edit the currently active service',
        keywords: `edit active ${activeSvc.name}`.toLowerCase(),
        run: () => store.startEditService(activeSvc.id),
      });
    }

    return [...serviceItems, ...actionItems];
  });

  const filteredItems = $derived.by(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(normalized) ||
        item.detail.toLowerCase().includes(normalized) ||
        item.keywords.includes(normalized)
    );
  });

  $effect(() => {
    inputEl?.focus();
  });

  $effect(() => {
    const count = filteredItems.length;
    if (count === 0) {
      selectedIndex = 0;
    } else if (selectedIndex >= count) {
      selectedIndex = count - 1;
    }
  });

  function handleQueryInput() {
    selectedIndex = 0;
  }

  function executeItem(item: PaletteItem | undefined) {
    if (!item) return;
    void item.run();
  }

  function handleKeydown(event: KeyboardEvent) {
    const count = filteredItems.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (count > 0) {
        selectedIndex = (selectedIndex + 1) % count;
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (count > 0) {
        selectedIndex = (selectedIndex - 1 + count) % count;
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      executeItem(filteredItems[selectedIndex]);
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      store.closeCommandPalette();
    }
  }
</script>

<section
  class="flex h-full w-full flex-col overflow-y-auto bg-background p-6"
  aria-label="Command palette"
>
  <div class="mx-auto w-full max-w-2xl">
    <div class="mb-6 flex items-center justify-between border-b border-border pb-4">
      <div class="flex items-center gap-2">
        <Command class="size-5 text-primary" aria-hidden="true" />
        <div>
          <h1 class="text-lg font-semibold">Command Palette</h1>
          <p class="text-xs text-muted-foreground">
            Switch services or run workspace actions. Use ↑/↓, Enter, and Esc.
          </p>
        </div>
      </div>

      <button
        type="button"
        onclick={() => store.closeCommandPalette()}
        class="flex items-center gap-1 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft class="size-3.5" aria-hidden="true" />
        Back
      </button>
    </div>

    <div class="rounded-lg border border-border bg-card shadow-sm">
      <div class="relative flex items-center border-b border-border px-3 py-2">
        <Search class="mr-2 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          bind:this={inputEl}
          type="search"
          bind:value={query}
          oninput={handleQueryInput}
          onkeydown={handleKeydown}
          placeholder="Search services or commands..."
          aria-label="Command palette search"
          class="w-full bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </div>

      {#if filteredItems.length === 0}
        <div class="px-4 py-8 text-center text-sm text-muted-foreground">
          No matching services or commands.
        </div>
      {:else}
        <ul
          role="listbox"
          aria-label="Command palette results"
          class="max-h-96 overflow-y-auto p-2"
        >
          {#each filteredItems as item, index (item.id)}
            {@const isSelected = index === selectedIndex}
            <li role="option" aria-selected={isSelected}>
              <button
                type="button"
                onclick={() => executeItem(item)}
                onmouseenter={() => (selectedIndex = index)}
                class="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left transition-colors {isSelected
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'}"
              >
                <div class="flex min-w-0 items-center gap-3">
                  {#if item.id === 'action:add-service'}
                    <Plus class="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {:else if item.id === 'action:check-health'}
                    <Activity class="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {:else if item.id === 'action:sleep-idle'}
                    <Moon class="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {:else if item.id === 'action:settings'}
                    <Settings class="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {:else if item.id.startsWith('action:edit-active:')}
                    <Pencil class="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {:else}
                    <span
                      class="size-2 shrink-0 rounded-full {item.badge === 'reachable' ||
                      item.badge === 'live'
                        ? 'bg-success'
                        : item.badge === 'unreachable'
                          ? 'bg-destructive'
                          : 'bg-border'}"
                      aria-hidden="true"
                    ></span>
                  {/if}

                  <div class="min-w-0">
                    <div class="truncate text-sm font-medium text-foreground">{item.label}</div>
                    <div class="truncate text-xs text-muted-foreground">{item.detail}</div>
                  </div>
                </div>

                {#if item.badge}
                  <span
                    class="shrink-0 rounded bg-background px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground"
                  >
                    {item.badge}
                  </span>
                {:else}
                  <span class="shrink-0 font-mono text-[10px] uppercase text-muted-foreground">
                    Action
                  </span>
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>
</section>
