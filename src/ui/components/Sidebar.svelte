<script lang="ts">
  import FolderPlus from '@lucide/svelte/icons/folder-plus';
  import Moon from '@lucide/svelte/icons/moon';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import Search from '@lucide/svelte/icons/search';
  import X from '@lucide/svelte/icons/x';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import GroupSettingsModal from './GroupSettingsModal.svelte';
  import SidebarGroup from './SidebarGroup.svelte';
  import SidebarHeader from './SidebarHeader.svelte';
  import SidebarRail from './SidebarRail.svelte';

  const store = getTabDockStore();

  let addingGroup = $state(false);
  let groupName = $state('');
  let editingGroupId = $state<string | null>(null);

  const isSearching = $derived(store.searchQuery.trim().length > 0);
  const editingGroup = $derived(
    editingGroupId ? (store.groups.find((g) => g.id === editingGroupId) ?? null) : null
  );
  const editingGroupOtherGroups = $derived(
    editingGroup ? store.groups.filter((g) => g.id !== editingGroup.id) : []
  );
  const editingGroupServiceCount = $derived(
    editingGroup ? store.services.filter((s) => s.groupId === editingGroup.id).length : 0
  );

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
  }

  async function handleCreateGroup(e: SubmitEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;
    await store.addGroup(groupName);
    groupName = '';
    addingGroup = false;
  }
</script>

{#if store.sidebarCollapsed}
  <SidebarRail />
{:else}
  <aside
    aria-label={store.t.sidebar.navAria}
    class="w-72 shrink-0 h-full bg-sidebar border-r border-border flex flex-col tablyn-instant"
  >
    <SidebarHeader />

    <div class="px-3 py-3 border-b border-border flex flex-col gap-2">
      <div class="relative flex items-center">
        <Search
          class="w-4 h-4 text-subtle absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          bind:value={store.searchQuery}
          placeholder={store.t.sidebar.filterPlaceholder}
          aria-label={store.t.sidebar.filterAria}
          class="w-full h-10 pl-9 pr-8 text-sm"
        />
        {#if isSearching}
          <button
            type="button"
            onclick={() => (store.searchQuery = '')}
            aria-label={store.t.sidebar.clearSearch}
            class="absolute right-1 inline-flex items-center justify-center w-8 h-8 rounded-control text-subtle hover:text-ink cursor-pointer"
          >
            <X class="w-4 h-4" aria-hidden="true" />
          </button>
        {/if}
      </div>

      <div class="flex items-center justify-between gap-1">
        <button
          type="button"
          onclick={() => (addingGroup = !addingGroup)}
          class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <FolderPlus class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{store.t.sidebar.group}</span>
        </button>

        <button
          type="button"
          onclick={() => void store.checkAllServicesHealth()}
          disabled={store.isCheckingHealth}
          title={store.t.sidebar.checkAllHealthTitle}
          class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <RefreshCw
            class={`w-4 h-4 shrink-0 ${store.isCheckingHealth ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{store.isCheckingHealth ? store.t.sidebar.checking : store.t.sidebar.health}</span>
        </button>

        <button
          type="button"
          onclick={() => void store.sleepAllUnpinned()}
          title={store.t.sidebar.sleepAllTitle}
          class="inline-flex items-center gap-1 px-2 h-8 rounded-control text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <Moon class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{store.t.common.sleep}</span>
        </button>
      </div>

      {#if addingGroup}
        <form onsubmit={handleCreateGroup} class="flex items-center gap-2 pt-1">
          <input
            type="text"
            bind:value={groupName}
            placeholder={store.t.sidebar.newGroupPlaceholder}
            aria-label={store.t.sidebar.newGroupPlaceholder}
            {@attach focusOnMount}
            class="flex-1 min-w-0 h-9 px-3 text-sm"
          />
          <button
            type="submit"
            class="px-3 h-9 rounded-control bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover whitespace-nowrap cursor-pointer"
          >
            {store.t.common.add}
          </button>
        </form>
      {/if}
    </div>

    <div class="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-3">
      {#if isSearching && store.filteredServices.length === 0}
        <div class="px-3 py-6 text-center flex flex-col items-center gap-2">
          <p class="text-sm text-ink-muted">
            {store.t.sidebar.noServicesMatch(store.searchQuery)}
          </p>
          <button
            type="button"
            onclick={() => (store.searchQuery = '')}
            class="px-3 h-9 rounded-control bg-surface border border-border text-xs font-medium text-ink hover:bg-surface-raised cursor-pointer"
          >
            {store.t.sidebar.clearFilter}
          </button>
        </div>
      {:else}
        {#each store.groups as group, idx (group.id)}
          {@const groupServices = store.filteredServices.filter((svc) => svc.groupId === group.id)}
          {#if !isSearching || groupServices.length > 0}
            <SidebarGroup
              {group}
              services={groupServices}
              isFirst={idx === 0}
              isLast={idx === store.groups.length - 1}
              activeServiceId={store.activeServiceId}
              stageIsSurface={store.stageMode === 'surface'}
              surfaceStatusById={store.surfaceStatusById}
              healthByServiceId={store.healthByServiceId}
              onToggleCollapse={(id) => store.toggleGroupCollapsed(id)}
              onMoveGroup={(id, dir) => store.moveGroup(id, dir)}
              onOpenGroupSettings={(id) => (editingGroupId = id)}
              onSelectService={(id) => store.selectService(id)}
              onTogglePin={(id) => store.togglePin(id)}
              onSleepService={(id) => store.sleepService(id)}
              onWakeService={(id) => store.wakeService(id)}
              onEditService={(id) => store.startEditService(id)}
              onRemoveService={(id) => store.removeService(id)}
            />
          {/if}
        {/each}
      {/if}
    </div>

    {#if store.statusMessage}
      <div
        role="status"
        aria-live="polite"
        class="px-4 py-2 border-t border-border bg-surface text-xs text-ink-muted truncate"
      >
        {store.statusMessage}
      </div>
    {/if}

    <GroupSettingsModal
      group={editingGroup}
      otherGroups={editingGroupOtherGroups}
      serviceCount={editingGroupServiceCount}
      onClose={() => (editingGroupId = null)}
      onSave={(id, nextName) => store.updateGroup(id, nextName)}
      onDelete={(id, opts) => store.removeGroup(id, opts)}
    />
  </aside>
{/if}
