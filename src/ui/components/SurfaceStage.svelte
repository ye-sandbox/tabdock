<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Moon from '@lucide/svelte/icons/moon';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();
  let reloadTokens = $state<Record<string, number>>({});

  function reloadService(id: string) {
    reloadTokens = { ...reloadTokens, [id]: (reloadTokens[id] ?? 0) + 1 };
  }
</script>

<main class="flex min-w-0 flex-1 flex-col bg-background">
  {#if store.activeService}
    {@const active = store.activeService}
    <header
      class="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-4"
    >
      <div class="flex min-w-0 items-center gap-3">
        <span class="truncate text-sm font-semibold">{active.name}</span>
        <span class="truncate font-mono text-xs text-muted-foreground">{active.url}</span>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label={active.pinned ? 'Unpin service' : 'Pin service'}
          onclick={() => store.togglePin(active.id)}
          class="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs {active.pinned
            ? 'text-warning'
            : 'text-muted-foreground hover:text-foreground'}"
        >
          <Pin class="size-3" aria-hidden="true" />
          {active.pinned ? 'Pinned' : 'Pin'}
        </button>

        <button
          type="button"
          aria-label="Reload surface"
          onclick={() => reloadService(active.id)}
          class="rounded-md border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw class="size-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="Sleep surface"
          onclick={() => store.sleepService(active.id)}
          class="rounded-md border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
        >
          <Moon class="size-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onclick={() => store.openInNativeTab(active.id)}
          class="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ExternalLink class="size-3" aria-hidden="true" />
          Open Tab
        </button>
      </div>
    </header>
  {/if}

  <div class="relative flex-1 overflow-hidden">
    {#if store.mountedServices.length === 0 || !store.activeService}
      <div class="flex h-full flex-col items-center justify-center p-8 text-center">
        <Layers class="mb-4 size-10 text-primary" aria-hidden="true" />
        <h2 class="text-lg font-semibold">No active surface selected</h2>
        <p class="mt-2 max-w-md text-sm text-muted-foreground">
          Select a service from the sidebar to wake it, or add a self-hosted dashboard to keep
          inside this single workspace tab.
        </p>
        <button
          type="button"
          onclick={() => store.setStageMode('add-service')}
          class="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus class="size-4" aria-hidden="true" />
          Add First Service
        </button>
      </div>
    {/if}

    {#each store.mountedServices as svc (svc.id)}
      {@const isVisible = store.activeServiceId === svc.id}
      {@const nonce = reloadTokens[svc.id] ?? 0}
      <div class="h-full w-full {isVisible ? 'block' : 'hidden'}">
        {#key nonce}
          <iframe
            src={svc.url}
            title={svc.name}
            class="h-full w-full border-0 bg-background"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        {/key}
      </div>
    {/each}
  </div>
</main>
