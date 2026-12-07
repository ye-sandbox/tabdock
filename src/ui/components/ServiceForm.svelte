<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Plus from '@lucide/svelte/icons/plus';
  import type { OpenMode } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();

  const editingService = $derived(store.editingService);
  const isEditing = $derived(store.stageMode === 'edit-service' && editingService !== null);

  let name = $state('');
  let url = $state('');
  let groupId = $state(store.groups[0]?.id ?? 'group-homelab');
  let pinned = $state(false);
  let openMode = $state<OpenMode>('embed');
  let newGroupName = $state('');
  let errorText = $state<string | null>(null);

  $effect(() => {
    if (store.stageMode === 'edit-service' && editingService) {
      name = editingService.name;
      url = editingService.url;
      groupId = editingService.groupId;
      pinned = editingService.pinned;
      openMode = editingService.openMode;
      errorText = null;
    } else if (store.stageMode === 'add-service') {
      name = '';
      url = '';
      groupId = store.groups[0]?.id ?? 'group-homelab';
      pinned = false;
      openMode = 'embed';
      errorText = null;
    }
  });

  async function handleSubmitService(event: SubmitEvent) {
    event.preventDefault();
    errorText = null;
    try {
      if (isEditing && editingService) {
        await store.updateService(editingService.id, { name, url, groupId, pinned, openMode });
        return;
      }
      await store.addService({ name, url, groupId, pinned, openMode });
      name = '';
      url = '';
      pinned = false;
    } catch (err) {
      errorText = err instanceof Error ? err.message : 'Could not save service.';
    }
  }

  async function handleCreateGroup() {
    if (!newGroupName.trim()) return;
    const created = await store.addGroup(newGroupName);
    groupId = created.id;
    newGroupName = '';
  }
</script>

<div class="flex h-full flex-col overflow-y-auto bg-background p-6">
  <div class="mx-auto w-full max-w-xl">
    <button
      type="button"
      onclick={() => store.setStageMode('surface')}
      class="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft class="size-4" aria-hidden="true" />
      Back to workspace
    </button>

    <div class="rounded-md border border-border bg-card p-6">
      <h1 class="text-lg font-semibold">{isEditing ? 'Edit Service' : 'Add Service'}</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        {isEditing
          ? 'Update service details, group assignment, pin state, or embed mode.'
          : 'Register a self-hosted UI or web app. Pinned services stay live in memory while others can sleep when idle.'}
      </p>

      {#if errorText}
        <p
          class="mt-4 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
        >
          {errorText}
        </p>
      {/if}

      <form class="mt-6 flex flex-col gap-4" onsubmit={handleSubmitService}>
        <label class="flex flex-col gap-2 text-sm">
          <span class="font-medium">Display Name</span>
          <input
            type="text"
            required
            bind:value={name}
            placeholder="Portainer, Grafana, Home Assistant..."
            class="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          />
        </label>

        <label class="flex flex-col gap-2 text-sm">
          <span class="font-medium">Service URL</span>
          <input
            type="text"
            required
            bind:value={url}
            placeholder="http://192.168.1.10:9000 or https://grafana.home"
            class="rounded-md border border-input bg-background px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-ring"
          />
        </label>

        <div class="flex flex-col gap-2 text-sm">
          <span class="font-medium">Group</span>
          <div class="flex gap-2">
            <select bind:value={groupId} class="td-select flex-1">
              {#each store.groups as group (group.id)}
                <option value={group.id}>{group.name}</option>
              {/each}
            </select>
            <input
              type="text"
              bind:value={newGroupName}
              placeholder="New group..."
              aria-label="New group name"
              class="w-40 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
            />
            <button
              type="button"
              onclick={handleCreateGroup}
              aria-label="Create group"
              class="inline-flex items-center rounded-md border border-border bg-secondary px-3 py-2 text-sm hover:opacity-90"
            >
              <Plus class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={pinned}
            onclick={() => (pinned = !pinned)}
            class="flex items-center justify-between rounded-md border px-3 py-2 text-sm {pinned
              ? 'border-warning bg-secondary text-foreground'
              : 'border-border bg-background text-muted-foreground'}"
          >
            <span>Pin live session</span>
            <span class="font-mono text-xs">{pinned ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onclick={() => (openMode = openMode === 'embed' ? 'tab' : 'embed')}
            class="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <span>Open mode</span>
            <span class="font-mono text-xs text-primary">{openMode}</span>
          </button>
        </div>

        <div class="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onclick={() => store.setStageMode('surface')}
            class="rounded-md border border-border bg-background px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            {isEditing ? 'Save Changes' : 'Save & Open'}
          </button>
        </div>
      </form>
    </div>
  </div>
</div>
