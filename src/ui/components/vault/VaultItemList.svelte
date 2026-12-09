<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import Search from '@lucide/svelte/icons/search';
  import Send from '@lucide/svelte/icons/send';
  import X from '@lucide/svelte/icons/x';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import type { ServiceItem, VaultItemSummary } from '../../../core/types';
  import { canAutofillService, getPrimaryVaultUri } from './vaultModel';

  type CopiedTotpState = {
    itemId: string;
    expiresInSeconds?: number | undefined;
  };

  type Props = {
    items: VaultItemSummary[];
    query: string;
    onQueryChange: (query: string) => void;
    onSearch: (query: string) => void | Promise<void>;
    activeService: ServiceItem | null;
    busy: boolean;
    copiedTotp: CopiedTotpState | null;
    locale?: TabDockLocale;
    onCopyTotp: (item: VaultItemSummary) => void | Promise<void>;
    onAutofill: (item: VaultItemSummary) => void | Promise<void>;
  };

  let {
    items,
    query,
    onQueryChange,
    onSearch,
    activeService,
    busy,
    copiedTotp,
    locale = DEFAULT_LOCALE,
    onCopyTotp,
    onAutofill,
  }: Props = $props();

  const t = $derived(getTranslations(locale));
  const autofillAllowed = $derived(canAutofillService(activeService));

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    void onSearch(query);
  }

  function handleClear() {
    if (busy) return;
    onQueryChange('');
    void onSearch('');
  }
</script>

<section class="flex flex-col gap-4" aria-label={t.vault.listAria}>
  <form onsubmit={handleSubmit} class="flex flex-wrap sm:flex-nowrap items-center gap-2">
    <div class="relative flex-1 min-w-0 flex items-center">
      <Search class="size-4 text-subtle absolute left-3 pointer-events-none" aria-hidden="true" />
      <input
        type="search"
        value={query}
        oninput={(event) => onQueryChange((event.currentTarget as HTMLInputElement).value)}
        disabled={busy}
        placeholder={t.vault.searchPlaceholder}
        aria-label={t.vault.searchAria}
        class="w-full h-10 pl-10 pr-4"
      />
    </div>

    {#if query.trim().length > 0}
      <button
        type="button"
        onclick={handleClear}
        disabled={busy}
        aria-label={t.vault.clearSearchAria}
        class="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-button bg-surface border border-border text-xs font-medium text-ink-muted hover:text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <X class="size-4 shrink-0" aria-hidden="true" />
        <span>{t.common.clear}</span>
      </button>
    {/if}

    <button
      type="submit"
      disabled={busy}
      class="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Search class="size-4 shrink-0" aria-hidden="true" />
      <span>{t.common.search}</span>
    </button>
  </form>

  <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
    <span class="tabular-nums">{t.vault.matchingEntries(items.length)}</span>
    {#if activeService && !autofillAllowed}
      <span>{t.vault.autofillUnavailable(activeService.name)}</span>
    {/if}
  </div>

  {#if items.length === 0}
    <div
      class="rounded-card bg-surface border border-border shadow-card p-8 flex flex-col items-center text-center gap-3"
    >
      <p class="text-sm font-medium text-ink">{t.vault.noMatchingEntries}</p>
      <p class="text-xs text-ink-muted max-w-md">{t.vault.noMatchingDesc}</p>
      {#if query.trim().length > 0}
        <button
          type="button"
          onclick={handleClear}
          disabled={busy}
          class="mt-1 inline-flex items-center justify-center h-10 px-4 rounded-button bg-surface-raised border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {t.vault.showAllEntries}
        </button>
      {/if}
    </div>
  {:else}
    <ul class="flex flex-col gap-3">
      {#each items as item (item.id)}
        {@const primaryUri = getPrimaryVaultUri(item)}
        {@const isCopied = copiedTotp?.itemId === item.id}
        <li
          class="rounded-card bg-surface border border-border shadow-card p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div class="min-w-0 flex-1 flex flex-col gap-1">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <span class="text-sm font-semibold text-ink truncate">{item.name}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 font-mono text-xs text-ink-muted min-w-0">
              {#if item.username}
                <span class="truncate">{item.username}</span>
              {/if}
              {#if item.username && primaryUri}
                <span class="text-subtle" aria-hidden="true">·</span>
              {/if}
              {#if primaryUri}
                <span class="text-subtle truncate">{primaryUri}</span>
              {/if}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            {#if item.hasTotp}
              <button
                type="button"
                disabled={busy}
                onclick={() => void onCopyTotp(item)}
                class="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-button bg-surface-raised border border-border text-xs font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                {#if isCopied}
                  <Check class="size-4 text-success shrink-0" aria-hidden="true" />
                {:else}
                  <Copy class="size-4 shrink-0" aria-hidden="true" />
                {/if}
                <span>
                  {isCopied && typeof copiedTotp?.expiresInSeconds === 'number'
                    ? t.vault.copiedSeconds(copiedTotp.expiresInSeconds)
                    : t.vault.copyTotp}
                </span>
              </button>
            {/if}

            {#if autofillAllowed && activeService}
              <button
                type="button"
                disabled={busy}
                onclick={() => void onAutofill(item)}
                class="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-button bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send class="size-4 shrink-0" aria-hidden="true" />
                <span class="truncate max-w-48">{t.vault.autofillTarget(activeService.name)}</span>
              </button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
