<script lang="ts">
  import { untrack } from 'svelte';
  import type { WorkspaceAdapters } from '../core/ports';
  import { setTabDockStore } from '../core/workspace.svelte';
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

    window.addEventListener('pointerdown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });

    return () => {
      stopMonitor();
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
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
  {:else}
    <SurfaceStage />
  {/if}
</div>
