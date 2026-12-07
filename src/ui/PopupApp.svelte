<script lang="ts">
  import Archive from '@lucide/svelte/icons/archive';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Plus from '@lucide/svelte/icons/plus';
  import { untrack } from 'svelte';
  import type { CapturedTabInfo, WorkspaceAdapters } from '../core/ports';
  import { TabDockStore } from '../core/workspace.svelte';

  const NEW_GROUP_VALUE = '__new__';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = new TabDockStore(untrack(() => adapters));

  let activeTab = $state<CapturedTabInfo | null>(null);
  let windowTabs = $state<CapturedTabInfo[]>([]);
  let selectedGroupId = $state('group-homelab');
  let bulkGroupSelection = $state('group-homelab');
  let newGroupName = $state('');
  let pinned = $state(false);
  let savedMessage = $state<string | null>(null);
  let bulkMessage = $state<string | null>(null);
  let bulkError = $state<string | null>(null);
  let capturingAll = $state(false);

  $effect(() => {
    void (async () => {
      await store.load();
      const defaultGroupId = store.groups[0]?.id ?? 'group-homelab';
      selectedGroupId = defaultGroupId;
      bulkGroupSelection = defaultGroupId;
      const [currentTab, openTabs] = await Promise.all([
        adapters.tabCapture.getActiveTab(),
        adapters.tabCapture.listWindowTabs(),
      ]);
      activeTab = currentTab;
      windowTabs = openTabs;
    })();
  });

  async function handleSaveActiveTab() {
    if (!activeTab) return;
    await store.addService({
      groupId: selectedGroupId,
      name: activeTab.title,
      url: activeTab.url,
      pinned,
      openMode: 'embed',
    });
    savedMessage = 'Saved to TabDock.';
  }

  async function handleSendAllTabs() {
    if (windowTabs.length === 0 || capturingAll) return;
    const creatingNew = bulkGroupSelection === NEW_GROUP_VALUE;
    if (creatingNew && !newGroupName.trim()) {
      bulkError = 'Enter a name for the new group.';
      return;
    }

    capturingAll = true;
    bulkError = null;
    bulkMessage = null;

    try {
      const result = await store.captureTabsToGroup({
        ...(creatingNew ? { newGroupName } : { groupId: bulkGroupSelection }),
        tabs: windowTabs,
      });

      const tabIds = windowTabs
        .map((t) => t.id)
        .filter((id): id is number => typeof id === 'number');

      // INVARIANT: Focus or open the workspace tab before closing captured tabs so the browser window stays open.
      await adapters.tabCapture.focusOrOpenWorkspace();
      await adapters.tabCapture.closeTabs(tabIds);

      windowTabs = [];
      bulkGroupSelection = result.group.id;
      selectedGroupId = result.group.id;
      newGroupName = '';
      bulkMessage =
        result.added.length > 0
          ? `Sent ${result.added.length} tab${result.added.length === 1 ? '' : 's'} to ${result.group.name}.`
          : `All open tabs are already in ${result.group.name}.`;
    } catch (err) {
      bulkError = err instanceof Error ? err.message : 'Failed to capture open tabs.';
    } finally {
      capturingAll = false;
    }
  }

  async function handleOpenWorkspace() {
    await adapters.tabCapture.focusOrOpenWorkspace();
    window.close();
  }
</script>

<div class="flex w-80 flex-col gap-3 bg-background p-4 text-foreground">
  <header class="flex items-center justify-between border-b border-border pb-3">
    <div class="flex items-center gap-2">
      <Layers class="size-5 text-primary" aria-hidden="true" />
      <span class="text-sm font-semibold">TabDock</span>
    </div>
    <span class="font-mono text-xs tabular-nums text-muted-foreground">
      {store.services.length} saved
    </span>
  </header>

  <button
    type="button"
    onclick={handleOpenWorkspace}
    class="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
  >
    <ExternalLink class="size-4" aria-hidden="true" />
    Open Workspace Tab
  </button>

  {#if activeTab && activeTab.url.startsWith('http')}
    <div class="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <div class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Current Tab
      </div>
      <div class="truncate text-sm font-medium">{activeTab.title}</div>
      <div class="truncate font-mono text-xs text-muted-foreground">{activeTab.url}</div>

      <select bind:value={selectedGroupId} aria-label="Target group" class="td-select mt-1 w-full">
        {#each store.groups as group (group.id)}
          <option value={group.id}>{group.name}</option>
        {/each}
      </select>

      <button
        type="button"
        role="switch"
        aria-checked={pinned}
        onclick={() => (pinned = !pinned)}
        class="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
      >
        <span>Pin live in workspace</span>
        <span class="font-mono">{pinned ? 'ON' : 'OFF'}</span>
      </button>

      <button
        type="button"
        onclick={handleSaveActiveTab}
        class="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-sm font-medium hover:opacity-90"
      >
        <Plus class="size-4" aria-hidden="true" />
        Save Tab to TabDock
      </button>

      {#if savedMessage}
        <p class="text-xs text-success">{savedMessage}</p>
      {/if}
    </div>
  {/if}

  <div class="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
    <div class="flex items-center justify-between">
      <div class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Window Capture
      </div>
      <span class="font-mono text-xs tabular-nums text-muted-foreground">
        {windowTabs.length} open
      </span>
    </div>

    <select
      value={bulkGroupSelection}
      onchange={(event) => {
        bulkGroupSelection = event.currentTarget.value;
      }}
      aria-label="Capture target group"
      class="td-select w-full"
    >
      {#each store.groups as group (group.id)}
        <option value={group.id}>{group.name}</option>
      {/each}
      <option value={NEW_GROUP_VALUE}>+ Create new group...</option>
    </select>

    {#if bulkGroupSelection === NEW_GROUP_VALUE}
      <input
        type="text"
        bind:value={newGroupName}
        placeholder="New group name (e.g. Research)"
        aria-label="New group name"
        class="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
      />
    {/if}

    <button
      type="button"
      onclick={handleSendAllTabs}
      disabled={windowTabs.length === 0 || capturingAll}
      class="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-sm font-medium hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Archive class="size-4" aria-hidden="true" />
      Send All Open Tabs to Group
    </button>

    {#if bulkError}
      <p role="alert" class="text-xs text-destructive">{bulkError}</p>
    {/if}
    {#if bulkMessage}
      <p role="status" class="text-xs text-success">{bulkMessage}</p>
    {/if}
  </div>
</div>
