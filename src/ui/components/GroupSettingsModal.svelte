<script lang="ts">
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import Settings from '@lucide/svelte/icons/settings';
  import X from '@lucide/svelte/icons/x';
  import type { ServiceGroup } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import { focusOnMount } from '../utils/dom';
  import GroupDeleteSection from './GroupDeleteSection.svelte';
  import ModalShell from './ModalShell.svelte';

  type Props = {
    group: ServiceGroup | null;
    otherGroups: ServiceGroup[];
    serviceCount: number;
    onClose: () => void;
    onSave: (id: string, name: string) => void | Promise<void>;
    onDelete: (
      id: string,
      options?: { targetGroupId?: string; deleteServices?: boolean }
    ) => void | Promise<void>;
  };

  let { group, otherGroups, serviceCount, onClose, onSave, onDelete }: Props = $props();
  const store = getTabDockStore();
  const gm = $derived(store.t.sidebar.groupModal);

  let name = $derived(group?.name ?? '');
  let error = $state<string | null>(null);

  $effect(() => {
    if (!group) return;
    error = null;
  });

  function handleSave(event: SubmitEvent) {
    event.preventDefault();
    if (!group) return;
    const trimmed = name.trim();
    if (!trimmed) {
      error = gm.nameRequired;
      return;
    }
    if (trimmed !== group.name) {
      void onSave(group.id, trimmed);
    }
    onClose();
  }
</script>

<ModalShell
  open={Boolean(group)}
  labelledBy="group-settings-modal-title"
  maxWidthClass="max-w-md"
  {onClose}
>
  {#if group}
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <Settings class="size-5 text-accent shrink-0" aria-hidden="true" />
          <h2
            id="group-settings-modal-title"
            class="font-display text-lg font-semibold text-ink tracking-tight"
          >
            {gm.title}
          </h2>
        </div>
        <p class="text-xs text-ink-muted">{gm.serviceCount(serviceCount)}</p>
      </div>
      <button
        type="button"
        onclick={onClose}
        aria-label={gm.closeAria}
        class="inline-flex items-center justify-center size-10 rounded-button text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive shrink-0 cursor-pointer"
      >
        <X class="size-4" aria-hidden="true" />
      </button>
    </div>

    <form onsubmit={handleSave} novalidate class="flex flex-col gap-4">
      <div class="flex flex-col gap-2">
        <label for="group-settings-name" class="text-sm font-medium text-ink">
          {gm.nameLabel}
        </label>
        <input
          id="group-settings-name"
          type="text"
          {@attach focusOnMount}
          bind:value={name}
          oninput={() => {
            if (error) error = null;
          }}
          placeholder={gm.namePlaceholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'group-settings-error' : undefined}
          class="h-10 w-full px-3 text-sm"
        />
        {#if error}
          <p
            id="group-settings-error"
            role="alert"
            class="flex items-center gap-2 text-xs text-danger"
          >
            <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        {/if}
      </div>

      <div class="flex items-center justify-end gap-2">
        <button
          type="button"
          onclick={onClose}
          class="inline-flex items-center justify-center h-10 px-4 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {store.t.common.cancel}
        </button>
        <button
          type="submit"
          class="inline-flex items-center justify-center h-10 px-4 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {gm.saveChanges}
        </button>
      </div>
    </form>

    <GroupDeleteSection {group} {otherGroups} {serviceCount} {onDelete} onDone={onClose} />
  {/if}
</ModalShell>
