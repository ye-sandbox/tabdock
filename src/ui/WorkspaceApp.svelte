<script lang="ts">
  import { untrack } from 'svelte';
  import { subscribeTabDockLocale } from '../core/i18n';
  import type { SurfaceBounds, WorkspaceAdapters } from '../core/ports';
  import { subscribeTablynTheme } from '../core/theme';
  import { setTabDockStore } from '../core/workspace.svelte';
  import CommandPalette from './components/CommandPalette.svelte';
  import MetricsPanel from './components/MetricsPanel.svelte';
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
  let lastOpenedTauriSync: {
    serviceId: string;
    url: string;
    bounds: SurfaceBounds;
  } | null = null;
  let pendingOpenRafId: number | null = null;

  function sameBounds(a: SurfaceBounds, b: SurfaceBounds): boolean {
    return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
  }

  function handleStageBoundsChange(bounds: SurfaceBounds): void {
    if (sameBounds(stageBounds, bounds)) return;
    stageBounds = bounds;
  }

  $effect(() => {
    void store.load().then(() => {
      if (store.healthPollMinutes > 0) {
        store.startHealthMonitor();
      }
      if (store.hasSystemMetrics) {
        void store.refreshSystemMetrics();
      }
    });

    const stopIdle = store.startIdleMonitor();
    const unsubTheme = subscribeTablynTheme((next) => {
      store.theme = next;
    });
    const unsubLocale = subscribeTabDockLocale((next) => {
      store.locale = next;
    });

    const handleKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        store.toggleCommandPalette();
      } else if (event.key === 'Escape' && store.stageMode !== 'surface' && !store.hasModalOpen) {
        event.preventDefault();
        if (store.stageMode === 'command-palette') {
          store.closeCommandPalette();
        } else {
          store.setStageMode('surface');
        }
      }
    };
    window.addEventListener('keydown', handleKeydown);

    return () => {
      stopIdle();
      store.stopHealthMonitor();
      unsubTheme();
      unsubLocale();
      window.removeEventListener('keydown', handleKeydown);
    };
  });

  $effect(() => {
    if (!surfaceHost) return;

    const active = store.activeService;
    const isSurfaceStage = store.stageMode === 'surface' && !store.hasModalOpen;
    const isEmbeddedLive =
      isSurfaceStage &&
      active !== null &&
      active.openMode === 'embed' &&
      store.getSurfaceStatus(active.id) !== 'sleeping';

    const bounds = stageBounds;

    if (pendingOpenRafId !== null) {
      cancelAnimationFrame(pendingOpenRafId);
      pendingOpenRafId = null;
    }

    if (isEmbeddedLive && active && bounds.width > 0 && bounds.height > 0) {
      if (visibleTauriServiceId && visibleTauriServiceId !== active.id) {
        void surfaceHost.hideSurface(visibleTauriServiceId);
        lastOpenedTauriSync = null;
      }

      const alreadySynced =
        visibleTauriServiceId === active.id &&
        lastOpenedTauriSync !== null &&
        lastOpenedTauriSync.serviceId === active.id &&
        lastOpenedTauriSync.url === active.url &&
        sameBounds(lastOpenedTauriSync.bounds, bounds);

      if (alreadySynced) return;

      const nextSync = {
        serviceId: active.id,
        url: active.url,
        bounds: { ...bounds },
      };

      // INVARIANT: Coalesce same-frame stageBounds updates into a single openSurface IPC call.
      pendingOpenRafId = requestAnimationFrame(() => {
        pendingOpenRafId = null;
        visibleTauriServiceId = nextSync.serviceId;
        lastOpenedTauriSync = nextSync;
        void surfaceHost.openSurface(nextSync.serviceId, nextSync.url, nextSync.bounds);
      });

      return () => {
        if (pendingOpenRafId !== null) {
          cancelAnimationFrame(pendingOpenRafId);
          pendingOpenRafId = null;
        }
      };
    }

    if (visibleTauriServiceId) {
      const toHide = visibleTauriServiceId;
      visibleTauriServiceId = null;
      lastOpenedTauriSync = null;
      void surfaceHost.hideSurface(toHide);
    }
  });
</script>

<div class="h-dvh w-screen overflow-hidden flex bg-canvas text-ink">
  <Sidebar />

  <main class="flex-1 min-w-0 h-full flex flex-col overflow-hidden bg-canvas">
    {#if store.stageMode === 'surface'}
      <SurfaceStage onBoundsChange={handleStageBoundsChange} />
    {:else if store.stageMode === 'add-service' || store.stageMode === 'edit-service'}
      <ServiceForm />
    {:else if store.stageMode === 'command-palette'}
      <CommandPalette />
    {:else if store.stageMode === 'settings'}
      <SettingsPanel />
    {:else if store.stageMode === 'metrics'}
      <MetricsPanel />
    {:else if store.stageMode === 'vault' && adapters.vault}
      <VaultPanel vault={adapters.vault} />
    {/if}
  </main>
</div>
