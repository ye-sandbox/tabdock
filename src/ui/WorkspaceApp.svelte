<script lang="ts">
  import { untrack } from 'svelte';
  import type { SurfaceBounds, WorkspaceAdapters } from '../core/ports';
  import { setTabDockStore } from '../core/workspace.svelte';
  import CommandPalette from './components/CommandPalette.svelte';
  import ServiceForm from './components/ServiceForm.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import SurfaceStage from './components/SurfaceStage.svelte';
  import VaultPanel from './components/VaultPanel.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = setTabDockStore(untrack(() => adapters));
  const surfaceHost = untrack(() => adapters.surfaceHost);

  let stageBounds = $state<SurfaceBounds>({ x: 0, y: 0, width: 0, height: 0 });
  let visibleTauriServiceId: string | null = null;

  $effect(() => {
    void store.load();
    const stopMonitor = store.startIdleMonitor();

    const handleKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        store.toggleCommandPalette();
      }
    };
    window.addEventListener('keydown', handleKeydown);

    return () => {
      stopMonitor();
      window.removeEventListener('keydown', handleKeydown);
    };
  });

  $effect(() => {
    if (!surfaceHost) return;

    const active = store.activeService;
    const isSurfaceStage = store.stageMode === 'surface';
    const isEmbeddedLive =
      isSurfaceStage &&
      active !== null &&
      active.openMode === 'embed' &&
      store.getSurfaceStatus(active.id) !== 'sleeping';

    const bounds = stageBounds;

    if (isEmbeddedLive && active && bounds.width > 0 && bounds.height > 0) {
      if (visibleTauriServiceId && visibleTauriServiceId !== active.id) {
        void surfaceHost.hideSurface(visibleTauriServiceId);
      }
      visibleTauriServiceId = active.id;
      void surfaceHost.openSurface(active.id, active.url, bounds);
      return;
    }

    if (visibleTauriServiceId) {
      const toHide = visibleTauriServiceId;
      visibleTauriServiceId = null;
      void surfaceHost.hideSurface(toHide);
    }
  });

  async function handleSleepService(serviceId: string) {
    await store.sleepService(serviceId);
    if (visibleTauriServiceId === serviceId) {
      visibleTauriServiceId = null;
    }
    await surfaceHost?.closeSurface(serviceId);
  }

  async function handleSleepAllUnpinned() {
    const unpinnedIds = store.services
      .filter((svc) => !svc.pinned && store.getSurfaceStatus(svc.id) !== 'sleeping')
      .map((svc) => svc.id);
    await store.sleepAllUnpinned();
    if (visibleTauriServiceId && unpinnedIds.includes(visibleTauriServiceId)) {
      visibleTauriServiceId = null;
    }
    if (surfaceHost) {
      await Promise.all(unpinnedIds.map((id) => surfaceHost.closeSurface(id)));
    }
  }

  async function handleRemoveService(serviceId: string) {
    await store.removeService(serviceId);
    if (visibleTauriServiceId === serviceId) {
      visibleTauriServiceId = null;
    }
    await surfaceHost?.closeSurface(serviceId);
  }
</script>

<main class="flex h-screen w-screen overflow-hidden bg-background text-foreground">
  <Sidebar
    hasVault={Boolean(adapters.vault)}
    onSleepService={handleSleepService}
    onSleepAllUnpinned={handleSleepAllUnpinned}
    onRemoveService={handleRemoveService}
  />

  <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
    {#if store.stageMode === 'surface'}
      <SurfaceStage {surfaceHost} onBoundsChange={(bounds) => (stageBounds = bounds)} />
    {:else if store.stageMode === 'add-service' || store.stageMode === 'edit-service'}
      <ServiceForm />
    {:else if store.stageMode === 'settings'}
      <SettingsPanel tabCapture={adapters.tabCapture} />
    {:else if store.stageMode === 'vault' && adapters.vault}
      <VaultPanel vault={adapters.vault} />
    {:else if store.stageMode === 'command-palette'}
      <CommandPalette
        hasVault={Boolean(adapters.vault)}
        onSleepAllUnpinned={handleSleepAllUnpinned}
      />
    {/if}
  </div>
</main>
