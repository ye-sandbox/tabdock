<script lang="ts">
  import type { SurfaceBounds } from '../../core/ports';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import NativeHostBackdrop from './NativeHostBackdrop.svelte';
  import SurfaceStateCards from './SurfaceStateCards.svelte';
  import SurfaceStrip from './SurfaceStrip.svelte';

  type Props = {
    onBoundsChange?: (bounds: SurfaceBounds) => void;
  };

  let { onBoundsChange }: Props = $props();
  const store = getTabDockStore();

  const activeService = $derived(store.activeService);
  const activeStatus = $derived(
    activeService ? store.getSurfaceStatus(activeService.id) : 'sleeping'
  );
  const isExternal = $derived(activeService?.openMode === 'tab');
  const isLive = $derived(Boolean(activeService && !isExternal && activeStatus === 'live'));
  const groupNameById = $derived.by<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const group of store.groups) {
      map[group.id] = group.name;
    }
    return map;
  });

  // CRITICAL INVARIANT: Attach ResizeObserver strictly to the inner surface container
  // below the h-10 strip so native Tauri child WebViews never overlap the strip.
  function measureStage(el: HTMLElement) {
    const emit = () => {
      const rect = el.getBoundingClientRect();
      const bounds: SurfaceBounds = {
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      store.setSurfaceBounds(bounds);
      onBoundsChange?.(bounds);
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

{#if !store.loaded}
  <div class="flex-1 min-h-0 flex flex-col bg-canvas">
    <div class="h-10 border-b border-border px-4 flex items-center justify-between gap-4">
      <div class="skeleton h-4 w-48"></div>
      <div class="skeleton h-4 w-32"></div>
    </div>
    <div class="flex-1 p-8 flex flex-col gap-4">
      <div class="skeleton h-8 w-64"></div>
      <div class="skeleton h-40 w-full max-w-3xl"></div>
      <div class="skeleton h-24 w-full max-w-2xl"></div>
    </div>
  </div>
{:else if !activeService}
  <SurfaceStateCards
    kind="empty"
    metrics={store.workspaceMetrics}
    onAddService={() => store.setStageMode('add-service')}
    onOpenSettings={() => store.setStageMode('settings')}
    onOpenMetrics={() => store.setStageMode('metrics')}
  />
{:else}
  <div class="flex-1 min-h-0 flex flex-col bg-canvas overflow-hidden">
    <SurfaceStrip
      service={activeService}
      {isLive}
      {isExternal}
      health={store.healthByServiceId[activeService.id]}
      hasVault={store.hasVault}
      onTogglePin={() => store.togglePin(activeService.id)}
      onSleep={() => store.sleepService(activeService.id)}
      onWake={() => store.wakeService(activeService.id)}
      onOpenExternal={() => store.openInNativeTab(activeService.id)}
      onEdit={() => store.startEditService(activeService.id)}
      onOpenVault={() => store.setStageMode('vault')}
    />

    <div
      aria-label="Service Surface Stage"
      class="flex-1 min-h-0 relative bg-canvas overflow-hidden"
      {@attach measureStage}
    >
      {#if !store.hasSurfaceHost}
        {#each store.mountedServices as svc (svc.id)}
          <iframe
            title={svc.name}
            src={svc.url}
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
            class={`w-full h-full border-0 tablyn-instant ${
              isLive && svc.id === activeService.id ? 'block' : 'hidden'
            }`}
          ></iframe>
        {/each}
      {/if}

      {#if isExternal}
        <SurfaceStateCards
          kind="external"
          service={activeService}
          onOpenTab={() => store.openInNativeTab(activeService.id)}
          onSwitchEmbedded={() => store.setServiceOpenMode(activeService.id, 'embed')}
        />
      {:else if !isLive}
        <SurfaceStateCards
          kind="sleeping"
          service={activeService}
          onWake={() => store.wakeService(activeService.id)}
          onOpenTab={() => store.openInNativeTab(activeService.id)}
        />
      {:else if store.hasSurfaceHost}
        <NativeHostBackdrop
          service={activeService}
          groupName={groupNameById[activeService.groupId]}
          health={store.healthByServiceId[activeService.id]}
          bounds={store.surfaceBounds}
          isCheckingHealth={store.isCheckingHealth}
          onEdit={() => store.startEditService(activeService.id)}
          onOpenExternal={() => store.openInNativeTab(activeService.id)}
          onCheckHealth={() => {
            void store.checkServiceHealth(activeService.id);
          }}
        />
      {/if}
    </div>
  </div>
{/if}
