<script lang="ts">
  import type { OpenMode } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();

  const editingService = $derived(
    store.stageMode === 'edit-service' && store.editingServiceId
      ? (store.services.find((svc) => svc.id === store.editingServiceId) ?? null)
      : null
  );

  let name = $state('');
  let url = $state('');
  let groupId = $state('');
  let openMode = $state<OpenMode>('embed');
  let pinned = $state(false);
  let notes = $state('');
  let errorMessage = $state<string | null>(null);
  let saving = $state(false);

  $effect(() => {
    if (editingService) {
      name = editingService.name;
      url = editingService.url;
      groupId = editingService.groupId;
      openMode = editingService.openMode;
      pinned = editingService.pinned;
      notes = editingService.notes ?? '';
      errorMessage = null;
    } else if (store.stageMode === 'add-service') {
      name = '';
      url = '';
      groupId = store.groups[0]?.id ?? '';
      openMode = 'embed';
      pinned = false;
      notes = '';
      errorMessage = null;
    }
  });

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = null;
    saving = true;
    try {
      const targetGroupId = groupId || store.groups[0]?.id || '';
      if (editingService) {
        await store.updateService(editingService.id, {
          name,
          url,
          groupId: targetGroupId,
          openMode,
          pinned,
          notes,
        });
      } else {
        await store.addService({
          name,
          url,
          groupId: targetGroupId,
          openMode,
          pinned,
          notes,
        });
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err);
    } finally {
      saving = false;
    }
  }
</script>

<section
  aria-label={editingService ? 'Edit Service' : 'Add Service'}
  class="mx-auto flex h-full w-full max-w-xl flex-col justify-center p-6"
>
  <div class="rounded-lg border border-border bg-card p-6 text-card-foreground">
    <h2 class="text-base font-semibold">
      {editingService ? `Edit ${editingService.name}` : 'Add Service'}
    </h2>
    <p class="mt-1 text-xs text-muted-foreground">
      Configure an HTTP/HTTPS web UI for embedded or external tab launch.
    </p>

    <form class="mt-4 space-y-4" onsubmit={handleSubmit}>
      <div>
        <label for="svc-name" class="block text-xs font-medium text-muted-foreground">Name</label>
        <input
          id="svc-name"
          type="text"
          required
          bind:value={name}
          placeholder="Grafana"
          class="mt-1 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div>
        <label for="svc-url" class="block text-xs font-medium text-muted-foreground">URL</label>
        <input
          id="svc-url"
          type="url"
          required
          bind:value={url}
          placeholder="https://grafana.lan/"
          class="mt-1 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label for="svc-group" class="block text-xs font-medium text-muted-foreground">
            Group
          </label>
          <select
            id="svc-group"
            bind:value={groupId}
            class="mt-1 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {#each store.groups as grp (grp.id)}
              <option value={grp.id}>{grp.name}</option>
            {/each}
          </select>
        </div>

        <div>
          <label for="svc-mode" class="block text-xs font-medium text-muted-foreground">
            Open Mode
          </label>
          <select
            id="svc-mode"
            bind:value={openMode}
            class="mt-1 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="embed">Embedded Stage</option>
            <option value="tab">Browser Tab</option>
          </select>
        </div>
      </div>

      <div
        class="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2"
      >
        <div>
          <p class="text-xs font-medium">Pin Service</p>
          <p class="text-xs text-muted-foreground">Keep surface live when switching services</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pinned}
          aria-label="Pin Service"
          class={`rounded-full px-3 py-1 text-xs font-medium transition ${
            pinned ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
          }`}
          onclick={() => (pinned = !pinned)}
        >
          {pinned ? 'Pinned' : 'Unpinned'}
        </button>
      </div>

      <div>
        <label for="svc-notes" class="block text-xs font-medium text-muted-foreground">Notes</label>
        <textarea
          id="svc-notes"
          rows={2}
          bind:value={notes}
          class="mt-1 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        ></textarea>
      </div>

      {#if errorMessage}
        <p role="alert" class="text-xs text-destructive">{errorMessage}</p>
      {/if}

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          class="rounded-md border border-border bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground"
          onclick={() => store.setStageMode('surface')}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          class="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          {editingService ? 'Save Changes' : 'Add Service'}
        </button>
      </div>
    </form>
  </div>
</section>
