<script lang="ts">
  import FolderPlus from '@lucide/svelte/icons/folder-plus';
  import type { OpenMode, ServiceGroup } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import { deriveSleepPolicy } from './serviceFormModel';

  type Props = {
    groups: ServiceGroup[];
    groupId: string;
    groupInvalid: boolean;
    errorId: string;
    openMode: OpenMode;
    pinned: boolean;
    disabled: boolean;
    onGroupChange: (groupId: string) => void;
    onCreateDefaultGroup: () => void | Promise<void>;
    onOpenModeChange: (mode: OpenMode) => void;
    onPinnedChange: (pinned: boolean) => void;
  };

  let {
    groups,
    groupId,
    groupInvalid,
    errorId,
    openMode,
    pinned,
    disabled,
    onGroupChange,
    onCreateDefaultGroup,
    onOpenModeChange,
    onPinnedChange,
  }: Props = $props();

  const store = getTabDockStore();
  const sleepPolicy = $derived(deriveSleepPolicy(pinned));
  const policyCopy = $derived(
    openMode === 'tab'
      ? store.t.serviceForm.pinTabHint
      : sleepPolicy === 'never'
        ? store.t.serviceForm.pinNeverSleepHint
        : store.t.serviceForm.pinIdleSleepHint
  );
</script>

<div class="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 items-start">
  <div class="flex flex-col gap-2">
    <label for="service-group" class="text-sm font-medium text-ink">
      {store.t.serviceForm.groupLabel}
    </label>

    {#if groups.length > 0}
      <select
        id="service-group"
        value={groupId}
        {disabled}
        aria-invalid={groupInvalid || undefined}
        aria-describedby={groupInvalid ? errorId : undefined}
        onchange={(e) => onGroupChange((e.currentTarget as HTMLSelectElement).value)}
        class="h-10 w-full px-3"
      >
        {#each groups as group (group.id)}
          <option value={group.id}>{group.name}</option>
        {/each}
      </select>
    {:else}
      <div
        id="service-group"
        class="min-h-10 px-3 py-2 rounded-control bg-canvas border border-border flex items-center justify-between gap-2"
      >
        <span class="text-xs text-ink-muted">{store.t.serviceForm.noGroupsYet}</span>
        <button
          type="button"
          {disabled}
          onclick={() => void onCreateDefaultGroup()}
          class="inline-flex items-center gap-1 px-2 h-8 rounded-control bg-surface border border-border text-xs font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderPlus class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{store.t.serviceForm.createDefault}</span>
        </button>
      </div>
    {/if}
  </div>

  <div class="flex flex-col gap-2">
    <span id="service-open-mode-label" class="text-sm font-medium text-ink">
      {store.t.serviceForm.openModeLabel}
    </span>
    <div
      role="radiogroup"
      aria-labelledby="service-open-mode-label"
      aria-describedby="service-open-mode-hint"
      class="grid grid-cols-2 h-10 p-1 rounded-button bg-canvas border border-border gap-1"
    >
      <button
        type="button"
        role="radio"
        aria-checked={openMode === 'embed'}
        {disabled}
        onclick={() => onOpenModeChange('embed')}
        class={`inline-flex items-center justify-center px-3 rounded-control text-xs font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
          openMode === 'embed'
            ? 'bg-surface-raised text-ink border border-border'
            : 'text-ink-muted border border-transparent hover:text-ink'
        }`}
      >
        {store.t.serviceForm.embeddedStage}
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={openMode === 'tab'}
        {disabled}
        onclick={() => onOpenModeChange('tab')}
        class={`inline-flex items-center justify-center px-3 rounded-control text-xs font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
          openMode === 'tab'
            ? 'bg-surface-raised text-ink border border-border'
            : 'text-ink-muted border border-transparent hover:text-ink'
        }`}
      >
        {store.t.serviceForm.browserTab}
      </button>
    </div>
    <p id="service-open-mode-hint" class="text-xs text-ink-muted leading-relaxed">
      {openMode === 'tab'
        ? store.t.serviceForm.openModeTabHint
        : store.t.serviceForm.openModeEmbedHint}
    </p>
  </div>
</div>

<div
  class="p-4 rounded-button bg-surface-raised border border-border flex items-center justify-between gap-4"
>
  <div class="min-w-0 flex flex-col gap-1">
    <label
      id="service-pin-label"
      for="service-pin-switch"
      class="text-sm font-medium text-ink cursor-pointer"
    >
      {store.t.serviceForm.pinKeepLive}
    </label>
    <p id="service-pin-desc" class="text-xs text-ink-muted leading-relaxed">{policyCopy}</p>
  </div>

  <button
    id="service-pin-switch"
    type="button"
    role="switch"
    aria-checked={pinned}
    aria-labelledby="service-pin-label"
    aria-describedby="service-pin-desc"
    {disabled}
    onclick={() => onPinnedChange(!pinned)}
    class="switch"
  >
    <span class="switch-thumb" aria-hidden="true"></span>
  </button>
</div>
