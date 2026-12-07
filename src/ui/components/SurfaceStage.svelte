<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Moon from '@lucide/svelte/icons/moon';
  import Play from '@lucide/svelte/icons/play';
  import Plus from '@lucide/svelte/icons/plus';
  import type { SurfaceBounds, SurfaceHostAdapter } from '../../core/ports';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    surfaceHost?: SurfaceHostAdapter | undefined;
    onBoundsChange?: (bounds: SurfaceBounds) => void;
  };

  let { surfaceHost, onBoundsChange }: Props = $props();
  const store = getTabDockStore();

  const activeService = $derived(store.activeService);
  const activeStatus = $derived(
    activeService ? store.getSurfaceStatus(activeService.id) : 'sleeping'
  );
  const embeddedServices = $derived(
    store.services.filter(
      (svc) => svc.openMode === 'embed' && store.getSurfaceStatus(svc.id) !== 'sleeping'
    )
  );

  function measureStage(el: HTMLElement) {
    const emit = () => {
      const rect = el.getBoundingClientRect();
      onBoundsChange?.({
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    };

    emit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(emit) : null;
    observer?.observe(el);
    window.addEventListener('resize', emit);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', emit);
    };
  }
</script>

<div
  aria-label="Service Surface Stage"
  class="relative h-full w-full flex-1 overflow-hidden bg-background"
  {@attach measureStage}
>
  {#if !activeService}
    <div class="flex h-full flex-col items-center justify-center p-6 text-center">
      <h2 class="text-base font-semibold">No Service Selected</h2>
      <p class="mt-1 max-w-sm text-xs text-muted-foreground">
        Select a service from the sidebar or add a new self-hosted web UI to launch it here.
      </p>
      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
          onclick={() => store.setStageMode('add-service')}
        >
          <Plus class="size-4" aria-hidden="true" />
          Add Service
        </button>
        <button
          type="button"
          class="rounded-md border border-border bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground"
          onclick={() => store.setStageMode('settings')}
        >
          Open Settings
        </button>
      </div>
    </div>
  {:else if activeService.openMode === 'tab'}
    <div class="flex h-full flex-col items-center justify-center p-6 text-center">
      <h2 class="text-base font-semibold">{activeService.name}</h2>
      <p class="mt-1 text-xs text-muted-foreground">{activeService.url}</p>
      <p class="mt-2 max-w-sm text-xs text-muted-foreground">
        Configured for external browser tab mode.
      </p>
      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
          onclick={() => void store.openInNativeTab(activeService.id)}
        >
          <ExternalLink class="size-4" aria-hidden="true" />
          Open in Browser Tab
        </button>
        <button
          type="button"
          class="rounded-md border border-border bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground"
          onclick={() => void store.setServiceOpenMode(activeService.id, 'embed')}
        >
          Switch to Embedded
        </button>
      </div>
    </div>
  {:else if activeStatus === 'sleeping'}
    <div class="flex h-full flex-col items-center justify-center p-6 text-center">
      <Moon class="size-8 text-muted-foreground" aria-hidden="true" />
      <h2 class="mt-3 text-base font-semibold">{activeService.name} is Sleeping</h2>
      <p class="mt-1 text-xs text-muted-foreground">{activeService.url}</p>
      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
          onclick={() => void store.selectService(activeService.id)}
        >
          <Play class="size-4" aria-hidden="true" />
          Wake Service
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground"
          onclick={() => void store.openInNativeTab(activeService.id)}
        >
          <ExternalLink class="size-4" aria-hidden="true" />
          Open in Browser Tab
        </button>
      </div>
    </div>
  {:else if surfaceHost}
    <div class="flex h-full flex-col items-center justify-center p-6 text-center">
      <p class="text-xs font-medium text-muted-foreground">
        Native WebView active for {activeService.name}
      </p>
      <p class="mt-1 text-xs text-muted-foreground">{activeService.url}</p>
    </div>
  {:else}
    {#each embeddedServices as svc (svc.id)}
      <iframe
        title={svc.name}
        src={svc.url}
        class={`h-full w-full border-0 bg-background ${
          svc.id === activeService.id ? 'block' : 'hidden'
        }`}
      ></iframe>
    {/each}
  {/if}
</div>
