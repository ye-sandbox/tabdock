<script lang="ts">
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Globe from '@lucide/svelte/icons/globe';
  import Layers from '@lucide/svelte/icons/layers';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import type { CapturedTabInfo } from '../../../core/ports';
  import type { ServiceGroup } from '../../../core/types';
  import { extractTabHostname } from './popupModel';

  type Props = {
    locale?: TabDockLocale;
    loading: boolean;
    busy: boolean;
    activeTab: CapturedTabInfo | null;
    openTabsCount: number;
    groups: ReadonlyArray<ServiceGroup>;
    selectedGroupId: string;
    closeAfterCapture: boolean;
    onSelectGroup: (groupId: string) => void;
    onToggleCloseAfterCapture: () => void;
    onSaveTab: () => void | Promise<void>;
    onCaptureAll: () => void | Promise<void>;
  };

  let {
    locale = DEFAULT_LOCALE,
    loading,
    busy,
    activeTab,
    openTabsCount,
    groups,
    selectedGroupId,
    closeAfterCapture,
    onSelectGroup,
    onToggleCloseAfterCapture,
    onSaveTab,
    onCaptureAll,
  }: Props = $props();

  const t = $derived(getTranslations(locale));
  const hasGroup = $derived(Boolean(selectedGroupId) && groups.length > 0);
  const saveDisabled = $derived(loading || busy || !activeTab || !hasGroup);
  const captureDisabled = $derived(loading || busy || openTabsCount === 0 || !hasGroup);
  const controlsDisabled = $derived(loading || busy);
</script>

<section
  aria-label={t.popup.quickCaptureAria}
  aria-busy={loading || busy || undefined}
  class="bg-surface rounded-card border border-border shadow-card p-4 flex flex-col gap-3"
>
  <div
    class="rounded-inner bg-canvas border border-border px-3 py-2 flex items-center gap-3 min-w-0"
  >
    <span
      class="inline-flex items-center justify-center w-8 h-8 rounded-control bg-surface border border-border text-ink-muted shrink-0"
      aria-hidden="true"
    >
      <Globe class="w-4 h-4" aria-hidden="true" />
    </span>

    {#if loading}
      <div class="flex-1 min-w-0 flex flex-col gap-2" aria-label={t.popup.loadingTabAria}>
        <div class="skeleton h-4 w-3/4"></div>
        <div class="skeleton h-3 w-1/2"></div>
      </div>
    {:else if activeTab}
      <div class="flex-1 min-w-0 flex flex-col">
        <p class="text-sm font-medium text-ink truncate" title={activeTab.title}>
          {activeTab.title}
        </p>
        <p class="font-mono text-xs text-ink-muted truncate" title={activeTab.url}>
          {extractTabHostname(activeTab.url)}
        </p>
      </div>
    {:else}
      <div class="flex-1 min-w-0 flex flex-col">
        <p class="text-sm font-medium text-ink-muted truncate">{t.popup.noCapturableTab}</p>
        <p class="text-xs text-subtle truncate">{t.popup.internalPagesHint}</p>
      </div>
    {/if}
  </div>

  <div class="flex flex-col gap-1">
    <label for="popup-target-group" class="text-xs font-medium text-ink-muted">
      {t.popup.targetGroup}
    </label>
    <select
      id="popup-target-group"
      value={selectedGroupId}
      disabled={controlsDisabled || groups.length === 0}
      onchange={(e) => onSelectGroup((e.currentTarget as HTMLSelectElement).value)}
      class="w-full h-10 px-3"
    >
      {#if groups.length === 0}
        <option value="">{t.popup.noGroupsAvailable}</option>
      {:else}
        {#each groups as group (group.id)}
          <option value={group.id}>{group.name}</option>
        {/each}
      {/if}
    </select>
  </div>

  <div class="grid grid-cols-2 gap-2">
    <button
      type="button"
      disabled={saveDisabled}
      onclick={() => void onSaveTab()}
      class="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-button bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed tablyn-interactive whitespace-nowrap cursor-pointer"
    >
      <BookmarkPlus class="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{t.popup.saveTab}</span>
    </button>

    <button
      type="button"
      disabled={captureDisabled}
      onclick={() => void onCaptureAll()}
      class="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-button bg-surface-raised text-ink border border-border text-xs font-medium hover:bg-hover disabled:opacity-50 disabled:cursor-not-allowed tablyn-interactive whitespace-nowrap cursor-pointer"
    >
      <Layers class="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{t.popup.captureAll}</span>
    </button>
  </div>

  <div class="pt-3 border-t border-border flex items-center justify-between gap-3">
    <label
      id="popup-close-label"
      for="popup-close-switch"
      class="text-xs font-medium text-ink cursor-pointer"
    >
      {t.popup.closeAfterCapture}
    </label>
    <button
      id="popup-close-switch"
      type="button"
      role="switch"
      aria-checked={closeAfterCapture}
      aria-labelledby="popup-close-label"
      disabled={controlsDisabled}
      onclick={onToggleCloseAfterCapture}
      class="switch"
    >
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>
</section>
