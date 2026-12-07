<script lang="ts">
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Layers from '@lucide/svelte/icons/layers';
  import Moon from '@lucide/svelte/icons/moon';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import X from '@lucide/svelte/icons/x';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const EMBED_TIMEOUT_MS = 10_000;

  const store = getTabDockStore();
  let reloadTokens = $state<Record<string, number>>({});
  let embedErrors = $state<Record<string, string>>({});
  let loadedEmbeds = $state<Record<string, boolean>>({});
  let dismissedBanners = $state<Record<string, boolean>>({});

  function clearFeedback(id: string) {
    const nextErrors = { ...embedErrors };
    delete nextErrors[id];
    embedErrors = nextErrors;

    const nextLoaded = { ...loadedEmbeds };
    delete nextLoaded[id];
    loadedEmbeds = nextLoaded;

    const nextDismissed = { ...dismissedBanners };
    delete nextDismissed[id];
    dismissedBanners = nextDismissed;
  }

  function reloadService(id: string) {
    clearFeedback(id);
    reloadTokens = { ...reloadTokens, [id]: (reloadTokens[id] ?? 0) + 1 };
  }

  function handleFrameLoad(id: string) {
    if (embedErrors[id]) {
      const nextErrors = { ...embedErrors };
      delete nextErrors[id];
      embedErrors = nextErrors;
    }
    loadedEmbeds = { ...loadedEmbeds, [id]: true };
  }

  function handleFrameError(id: string) {
    embedErrors = {
      ...embedErrors,
      [id]: 'Failed to load inside an embedded frame. Check LAN reachability, HTTPS certificate trust, or strict framing/cookie policies.',
    };
    const nextDismissed = { ...dismissedBanners };
    delete nextDismissed[id];
    dismissedBanners = nextDismissed;
  }

  function dismissBanner(id: string) {
    dismissedBanners = { ...dismissedBanners, [id]: true };
  }

  $effect(() => {
    const active = store.activeService;
    if (!active || active.openMode !== 'embed') return;
    const isMounted = store.mountedIds.includes(active.id);
    if (!isMounted || loadedEmbeds[active.id] || embedErrors[active.id]) return;

    const serviceId = active.id;
    const _reloadNonce = reloadTokens[serviceId] ?? 0;
    void _reloadNonce;

    const timer = setTimeout(() => {
      embedErrors = {
        ...embedErrors,
        [serviceId]:
          'Surface is taking longer than expected to respond. Verify LAN/HTTPS reachability or open it in a browser tab.',
      };
    }, EMBED_TIMEOUT_MS);

    return () => clearTimeout(timer);
  });
</script>

<main class="flex min-w-0 flex-1 flex-col bg-background">
  {#if store.activeService}
    {@const active = store.activeService}
    {@const activeError = embedErrors[active.id]}
    <header
      class="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-4"
    >
      <div class="flex min-w-0 items-center gap-3">
        <span class="truncate text-sm font-semibold">{active.name}</span>
        <span class="truncate font-mono text-xs text-muted-foreground">{active.url}</span>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        {#if active.openMode === 'embed'}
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
        {/if}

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

    {#if active.openMode === 'embed' && activeError && !dismissedBanners[active.id]}
      <div
        role="alert"
        class="flex shrink-0 items-center justify-between gap-4 border-b border-warning bg-card px-4 py-3 text-sm"
      >
        <div class="flex min-w-0 items-center gap-3">
          <AlertTriangle class="size-4 shrink-0 text-warning" aria-hidden="true" />
          <p class="text-xs text-foreground">{activeError}</p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onclick={() => store.openInNativeTab(active.id)}
            class="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <ExternalLink class="size-3" aria-hidden="true" />
            Open in Browser Tab
          </button>
          <button
            type="button"
            onclick={() => store.setServiceOpenMode(active.id, 'tab')}
            class="rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Use Tab Mode
          </button>
          <button
            type="button"
            onclick={() => reloadService(active.id)}
            class="rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Reload
          </button>
          <button
            type="button"
            aria-label="Dismiss embed warning"
            onclick={() => dismissBanner(active.id)}
            class="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    {/if}
  {/if}

  <div class="relative flex-1 overflow-hidden">
    {#if !store.activeService}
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
    {:else if store.activeService.openMode === 'tab'}
      {@const tabService = store.activeService}
      <div class="flex h-full flex-col items-center justify-center p-8 text-center">
        <div
          role="status"
          class="w-full max-w-lg rounded-md border border-border bg-card p-6 text-left"
        >
          <div class="flex items-center gap-3">
            <ExternalLink class="size-5 shrink-0 text-primary" aria-hidden="true" />
            <h2 class="text-base font-semibold">Opens in external browser tab</h2>
          </div>
          <p class="mt-2 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">{tabService.name}</span> uses
            <code class="font-mono text-xs text-primary">openMode: 'tab'</code> and is not embedded
            inside this workspace tab (recommended for
            <code class="font-mono text-xs">SameSite=Strict</code>
            cookies, OAuth/SSO flows, or strict anti-framing headers).
          </p>
          <div class="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onclick={() => store.openInNativeTab(tabService.id)}
              class="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <ExternalLink class="size-4" aria-hidden="true" />
              Open in Browser Tab
            </button>
            <button
              type="button"
              onclick={() => store.setServiceOpenMode(tabService.id, 'embed')}
              class="rounded-md border border-border bg-background px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              Switch to Embed Mode
            </button>
          </div>
        </div>
      </div>
    {/if}

    {#each store.mountedServices as svc (svc.id)}
      {@const isVisible =
        store.activeServiceId === svc.id && store.activeService?.openMode === 'embed'}
      {@const nonce = reloadTokens[svc.id] ?? 0}
      <div class="h-full w-full {isVisible ? 'block' : 'hidden'}">
        {#key nonce}
          <iframe
            src={svc.url}
            title={svc.name}
            onload={() => handleFrameLoad(svc.id)}
            onerror={() => handleFrameError(svc.id)}
            class="h-full w-full border-0 bg-background"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        {/key}
      </div>
    {/each}
  </div>
</main>
