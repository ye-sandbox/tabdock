<script lang="ts">
  import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { ServiceGroup } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const DELETE_SERVICES_VALUE = '__delete_services__';

  type Props = {
    group: ServiceGroup;
    otherGroups: ServiceGroup[];
    serviceCount: number;
    onDelete: (
      id: string,
      options?: { targetGroupId?: string; deleteServices?: boolean }
    ) => void | Promise<void>;
    onDone: () => void;
  };

  let { group, otherGroups, serviceCount, onDelete, onDone }: Props = $props();
  const store = getTabDockStore();
  const gm = $derived(store.t.sidebar.groupModal);

  let confirmingDelete = $state(false);
  let deleteAction = $derived(otherGroups[0]?.id ?? DELETE_SERVICES_VALUE);

  const deleteDescription = $derived(
    serviceCount === 0
      ? gm.deleteEmptyDesc
      : otherGroups.length === 0
        ? gm.deleteLastWithServicesDesc(serviceCount)
        : gm.deleteDesc
  );

  function handleConfirmDelete() {
    if (otherGroups.length === 0 || deleteAction === DELETE_SERVICES_VALUE) {
      void onDelete(group.id, { deleteServices: true });
    } else {
      void onDelete(group.id, { targetGroupId: deleteAction, deleteServices: false });
    }
    onDone();
  }
</script>

<div class="pt-4 border-t border-border flex flex-col gap-3">
  {#if !confirmingDelete}
    <div class="flex items-center justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <h3 class="text-sm font-medium text-ink">{gm.deleteHeading}</h3>
        <p class="text-xs text-ink-muted">{deleteDescription}</p>
      </div>
      <button
        type="button"
        onclick={() => (confirmingDelete = true)}
        class="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-button bg-danger-soft border border-danger text-xs font-medium text-danger hover:bg-danger hover:text-accent-ink tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Trash2 class="size-4 shrink-0" aria-hidden="true" />
        <span>{gm.deleteButton}</span>
      </button>
    </div>
  {:else}
    <div
      role="region"
      aria-label={gm.deleteHeading}
      class="rounded-inner bg-danger-soft border border-danger p-4 flex flex-col gap-3"
    >
      <div class="flex items-start gap-2">
        <AlertTriangle class="size-4 text-danger shrink-0 mt-1" aria-hidden="true" />
        <div class="min-w-0 flex flex-col gap-1">
          <p class="text-sm font-semibold text-danger">{gm.confirmTitle(group.name)}</p>
          {#if serviceCount === 0}
            <p class="text-xs text-ink-muted">{gm.deleteEmptyDesc}</p>
          {:else if otherGroups.length === 0}
            <p class="text-xs text-ink-muted">{gm.deleteLastWithServicesDesc(serviceCount)}</p>
          {/if}
        </div>
      </div>

      {#if serviceCount > 0 && otherGroups.length > 0}
        <div class="flex flex-col gap-2">
          <label for="group-delete-services-action" class="text-xs font-medium text-ink">
            {gm.servicesActionLabel}
          </label>
          <select
            id="group-delete-services-action"
            bind:value={deleteAction}
            class="h-9 w-full px-3 text-xs bg-surface"
          >
            {#each otherGroups as other (other.id)}
              <option value={other.id}>{gm.moveToGroupOption(other.name)}</option>
            {/each}
            <option value={DELETE_SERVICES_VALUE}>{gm.deleteServicesOption(serviceCount)}</option>
          </select>
        </div>
      {/if}

      <div class="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onclick={() => (confirmingDelete = false)}
          class="inline-flex items-center justify-center h-9 px-3 rounded-button bg-surface border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {store.t.common.cancel}
        </button>
        <button
          type="button"
          onclick={handleConfirmDelete}
          class="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-button bg-danger text-accent-ink text-xs font-medium hover:opacity-90 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          <Trash2 class="size-4 shrink-0" aria-hidden="true" />
          <span>{gm.confirmDeleteButton}</span>
        </button>
      </div>
    </div>
  {/if}
</div>
