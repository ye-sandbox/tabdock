<script lang="ts">
  import { untrack } from 'svelte';
  import type { WorkspaceAdapters } from '../core/ports';
  import { setTabDockStore } from '../core/workspace.svelte';
  import CommandPalette from './components/CommandPalette.svelte';
  import ServiceForm from './components/ServiceForm.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import SurfaceStage from './components/SurfaceStage.svelte';

  type Props = {
    adapters: WorkspaceAdapters;
  };

  let { adapters }: Props = $props();
  const store = setTabDockStore(untrack(() => adapters));

  $effect(() => {
    void store.load();
    const stopMonitor = store.startIdleMonitor();

    const handleActivity = () => {
      if (store.activeServiceId) {
        store.touchService(store.activeServiceId);
      }
    };

    const handleGlobalKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        store.toggleCommandPalette();
      } else if (event.key === 'Escape' && store.stageMode === 'command-palette') {
        event.preventDefault();
        store.closeCommandPalette();
      }
    };

    window.addEventListener('pointerdown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleGlobalKeydown);

    return () => {
      stopMonitor();
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('keydown', handleGlobalKeydown);
    };
  });
</script>

<div class="flex h-screen w-screen overflow-hidden bg-background text-foreground">
  <Sidebar />

  {#if store.stageMode === 'add-service' || store.stageMode === 'edit-service'}
    <div class="min-w-0 flex-1">
      <ServiceForm />
    </div>
  {:else if store.stageMode === 'settings'}
    <div class="min-w-0 flex-1">
      <SettingsPanel />
    </div>
  {:else if store.stageMode === 'command-palette'}
    <div class="min-w-0 flex-1">
      <CommandPalette />
    </div>
  {:else}
    <SurfaceStage />
  {/if}
</div>
