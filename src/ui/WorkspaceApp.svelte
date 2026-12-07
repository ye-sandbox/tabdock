<script lang="ts">
  import { untrack } from 'svelte';
  import type { WorkspaceAdapters } from '../core/ports';
  import { setTabDockStore } from '../core/workspace.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = setTabDockStore(untrack(() => adapters));

  $effect(() => {
    void store.load();
    const stopMonitor = store.startIdleMonitor();

    return () => {
      stopMonitor();
    };
  });
</script>

<main class="flex h-screen w-screen items-center justify-center bg-background p-6 text-foreground">
  <section
    aria-label="TabDock Workspace Placeholder"
    class="w-full max-w-md rounded-lg border border-border bg-card p-6 text-card-foreground"
  >
    <h1 class="text-lg font-semibold">TabDock Workspace</h1>
    <p class="mt-1 text-sm text-muted-foreground">UI placeholder connected to TabDockStore.</p>

    <dl class="mt-4 space-y-2 text-sm">
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Status</dt>
        <dd>{store.loaded ? 'Ready' : 'Loading...'}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Groups</dt>
        <dd>{store.groups.length}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Services</dt>
        <dd>{store.services.length}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted-foreground">Active Service</dt>
        <dd>{store.activeService?.name ?? 'None'}</dd>
      </div>
    </dl>
  </section>
</main>
