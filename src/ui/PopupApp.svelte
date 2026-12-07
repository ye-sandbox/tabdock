<script lang="ts">
  import { untrack } from 'svelte';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import FolderDown from '@lucide/svelte/icons/folder-down';
  import Plus from '@lucide/svelte/icons/plus';
  import type { CapturedTabInfo, WorkspaceAdapters } from '../core/ports';
  import { TabDockStore } from '../core/workspace.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = new TabDockStore(untrack(() => adapters));

  let activeTab = $state<CapturedTabInfo | null>(null);
  let openTabsCount = $state(0);
  let selectedGroupId = $state('');
  let closeAfterCapture = $state(false);
  let statusMessage = $state<string | null>(null);

  $effect(() => {
    void (async () => {
      await store.load();
      if (!selectedGroupId && store.groups[0]) {
        selectedGroupId = store.groups[0].id;
      }
      const [currentTab, windowTabs] = await Promise.all([
        adapters.tabCapture.getActiveTab(),
        adapters.tabCapture.listWindowTabs(),
      ]);
      activeTab = currentTab;
      openTabsCount = windowTabs.length;
    })();
  });

  async function handleSaveActiveTab() {
    if (!activeTab) return;
    statusMessage = null;
    try {
      const targetGroupId = selectedGroupId || store.groups[0]?.id || '';
      await store.addService({
        name: activeTab.title || activeTab.url,
        url: activeTab.url,
        groupId: targetGroupId,
      });
      statusMessage = `Saved "${activeTab.title || activeTab.url}".`;
    } catch (err) {
      statusMessage = err instanceof Error ? err.message : String(err);
    }
  }

  async function handleCaptureWindowTabs() {
    statusMessage = null;
    try {
      const tabs = await adapters.tabCapture.listWindowTabs();
      const result = await store.captureTabsToGroup({
        ...(selectedGroupId ? { groupId: selectedGroupId } : {}),
        tabs,
      });
      if (closeAfterCapture && result.added.length > 0) {
        const capturedUrls = new Set(result.added.map((svc) => svc.url));
        const idsToClose = tabs
          .filter((tab) => tab.id !== undefined && capturedUrls.has(tab.url))
          .map((tab) => tab.id as number);
        if (idsToClose.length > 0) {
          await adapters.tabCapture.closeTabs(idsToClose);
        }
      }
      statusMessage = `Captured ${result.added.length} tab(s).`;
    } catch (err) {
      statusMessage = err instanceof Error ? err.message : String(err);
    }
  }

  async function handleOpenWorkspace() {
    await adapters.tabCapture.focusOrOpenWorkspace();
  }
</script>

<main class="w-80 bg-background p-4 text-foreground">
  <section
    aria-label="TabDock Popup"
    class="space-y-4 rounded-lg border border-border bg-card p-4 text-card-foreground"
  >
    <header class="flex items-center justify-between">
      <div>
        <h1 class="text-sm font-semibold">TabDock</h1>
        <p class="text-xs text-muted-foreground tabular-nums">
          {store.services.length} services · {openTabsCount} open tabs
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
        onclick={handleOpenWorkspace}
      >
        <ExternalLink class="size-3" aria-hidden="true" />
        Open Workspace
      </button>
    </header>

    <div class="space-y-2 rounded-md border border-border bg-background p-3 text-xs">
      <div class="flex items-center justify-between">
        <span class="text-muted-foreground">Active Tab</span>
        <span class="max-w-44 truncate font-medium">{activeTab?.title ?? 'None'}</span>
      </div>

      <div>
        <label for="popup-group" class="block text-muted-foreground">Target Group</label>
        <select
          id="popup-group"
          bind:value={selectedGroupId}
          class="mt-1 w-full appearance-none rounded border border-input bg-card px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {#each store.groups as grp (grp.id)}
            <option value={grp.id}>{grp.name}</option>
          {/each}
        </select>
      </div>

      <div class="flex gap-2 pt-1">
        <button
          type="button"
          disabled={!activeTab}
          class="inline-flex flex-1 items-center justify-center gap-1 rounded border border-border bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground disabled:opacity-50"
          onclick={handleSaveActiveTab}
        >
          <Plus class="size-3" aria-hidden="true" />
          Save Tab
        </button>
        <button
          type="button"
          class="inline-flex flex-1 items-center justify-center gap-1 rounded border border-border bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground"
          onclick={handleCaptureWindowTabs}
        >
          <FolderDown class="size-3" aria-hidden="true" />
          Capture All
        </button>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={closeAfterCapture}
        class="w-full rounded border border-border px-2 py-1 text-left text-xs text-muted-foreground"
        onclick={() => (closeAfterCapture = !closeAfterCapture)}
      >
        {closeAfterCapture ? 'Close tabs on capture: On' : 'Close tabs on capture: Off'}
      </button>
    </div>

    {#if statusMessage}
      <p class="text-xs text-muted-foreground">{statusMessage}</p>
    {/if}
  </section>
</main>
