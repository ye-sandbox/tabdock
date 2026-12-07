<script lang="ts">
  import { untrack } from 'svelte';
  import type { CapturedTabInfo, WorkspaceAdapters } from '../core/ports';
  import { TabDockStore } from '../core/workspace.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = new TabDockStore(untrack(() => adapters));

  let activeTab = $state<CapturedTabInfo | null>(null);
  let openTabsCount = $state(0);

  $effect(() => {
    void (async () => {
      await store.load();
      const [currentTab, windowTabs] = await Promise.all([
        adapters.tabCapture.getActiveTab(),
        adapters.tabCapture.listWindowTabs(),
      ]);
      activeTab = currentTab;
      openTabsCount = windowTabs.length;
    })();
  });

  async function handleOpenWorkspace() {
    await adapters.tabCapture.focusOrOpenWorkspace();
  }
</script>

<main class="w-80 bg-background p-4 text-foreground">
  <section
    aria-label="TabDock Popup Placeholder"
    class="rounded-lg border border-border bg-card p-4 text-card-foreground"
  >
    <h1 class="text-base font-semibold">TabDock Popup</h1>
    <p class="mt-1 text-xs text-muted-foreground">UI placeholder connected to TabDockStore.</p>

    <dl class="mt-3 space-y-1 text-xs">
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Open Tabs</dt>
        <dd>{openTabsCount}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Active Tab</dt>
        <dd class="truncate pl-2">{activeTab?.title ?? 'None'}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Services</dt>
        <dd>{store.services.length}</dd>
      </div>
    </dl>

    <button
      type="button"
      class="mt-4 w-full rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
      onclick={handleOpenWorkspace}
    >
      Open Workspace
    </button>
  </section>
</main>
