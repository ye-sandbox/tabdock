<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Plus from '@lucide/svelte/icons/plus';
  import { untrack } from 'svelte';
  import type { CapturedTabInfo, WorkspaceAdapters } from '../core/ports';
  import { TabDockStore } from '../core/workspace.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = new TabDockStore(untrack(() => adapters));

  let activeTab = $state<CapturedTabInfo | null>(null);
  let selectedGroupId = $state('group-homelab');
  let pinned = $state(false);
  let savedMessage = $state<string | null>(null);

  $effect(() => {
    void (async () => {
      await store.load();
      selectedGroupId = store.groups[0]?.id ?? 'group-homelab';
      activeTab = await adapters.tabCapture.getActiveTab();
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
</div>
