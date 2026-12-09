<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import type { CapturedTabInfo } from '../../../core/ports';
  import type { ServiceGroup } from '../../../core/types';
  import PopupCard from './PopupCard.svelte';
  import type { PopupFeedback } from './popupModel';

  type Props = {
    locale?: TabDockLocale;
    servicesCount: number;
    openTabsCount: number;
    loading: boolean;
    busy: boolean;
    activeTab: CapturedTabInfo | null;
    groups: ReadonlyArray<ServiceGroup>;
    selectedGroupId: string;
    closeAfterCapture: boolean;
    feedback: PopupFeedback | null;
    onOpenWorkspace: () => void | Promise<void>;
    onSelectGroup: (groupId: string) => void;
    onToggleCloseAfterCapture: () => void;
    onSaveTab: () => void | Promise<void>;
    onCaptureAll: () => void | Promise<void>;
  };

  let {
    locale = DEFAULT_LOCALE,
    servicesCount,
    openTabsCount,
    loading,
    busy,
    activeTab,
    groups,
    selectedGroupId,
    closeAfterCapture,
    feedback,
    onOpenWorkspace,
    onSelectGroup,
    onToggleCloseAfterCapture,
    onSaveTab,
    onCaptureAll,
  }: Props = $props();

  const t = $derived(getTranslations(locale));
</script>

<div class="w-80 bg-canvas text-ink p-4 flex flex-col gap-3 overflow-x-hidden">
  <header class="flex items-center justify-between gap-3">
    <div class="min-w-0 flex flex-col">
      <h1 class="font-display text-base font-semibold tracking-tight text-ink whitespace-nowrap">
        TabDock
      </h1>
      <p class="text-xs text-ink-muted tabular-nums truncate">
        {t.popup.summary(servicesCount, openTabsCount)}
      </p>
    </div>

    <button
      type="button"
      onclick={() => void onOpenWorkspace()}
      class="inline-flex items-center gap-1 h-10 px-3 rounded-button bg-surface text-ink border border-border text-xs font-medium hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <span>{t.popup.openWorkspace}</span>
      <ExternalLink class="w-3 h-3 shrink-0" aria-hidden="true" />
    </button>
  </header>

  <PopupCard
    {locale}
    {loading}
    {busy}
    {activeTab}
    {openTabsCount}
    {groups}
    {selectedGroupId}
    {closeAfterCapture}
    {onSelectGroup}
    {onToggleCloseAfterCapture}
    {onSaveTab}
    {onCaptureAll}
  />

  {#if feedback}
    <footer
      role={feedback.tone === 'error' ? 'alert' : 'status'}
      aria-live={feedback.tone === 'error' ? 'assertive' : 'polite'}
      class={`w-full min-w-0 px-3 py-2 rounded-inner border text-xs flex items-start gap-2 ${
        feedback.tone === 'error'
          ? 'bg-danger-soft text-danger border-danger/30'
          : 'bg-success-soft text-ink border-success/30'
      }`}
    >
      {#if feedback.tone === 'error'}
        <CircleAlert class="w-4 h-4 shrink-0" aria-hidden="true" />
      {:else}
        <Check class="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
      {/if}
      <span class="min-w-0 break-words">{feedback.message}</span>
    </footer>
  {/if}
</div>
