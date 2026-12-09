<script lang="ts">
  import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import { untrack } from 'svelte';
  import type { VaultAdapter } from '../../core/ports';
  import type { VaultItemSummary, VaultStatus } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import PasswordGeneratorModal from './vault/PasswordGeneratorModal.svelte';
  import VaultHeader from './vault/VaultHeader.svelte';
  import VaultItemList from './vault/VaultItemList.svelte';
  import VaultStateCards from './vault/VaultStateCards.svelte';
  import VaultUnlockForm from './vault/VaultUnlockForm.svelte';
  import {
    deriveVaultSearchSeed,
    formatTotpFeedback,
    normalizeVaultStatus,
  } from './vault/vaultModel';

  type Props = {
    vault: VaultAdapter;
  };

  let { vault }: Props = $props();
  const store = getTabDockStore();

  let rawStatus = $state<VaultStatus | null>(null);
  let items = $state<VaultItemSummary[]>([]);
  let loading = $state(true);
  let busy = $state(false);
  let errorMsg = $state<string | null>(null);
  let feedback = $state<string | null>(null);
  const activeServiceSeed = $derived(deriveVaultSearchSeed(store.activeService));
  let query = $derived(activeServiceSeed);
  let copiedTotp = $state<{ itemId: string; expiresInSeconds?: number } | null>(null);
  let generatorOpen = $state(false);

  const normalized = $derived(normalizeVaultStatus(rawStatus));

  async function loadStatus() {
    loading = true;
    errorMsg = null;
    try {
      const next = await vault.getStatus();
      rawStatus = next;
      if (normalizeVaultStatus(next).status === 'unlocked') {
        items = await vault.search(query, store.activeService?.url);
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : store.t.vault.queryError;
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    untrack(() => {
      void loadStatus();
    });
  });

  async function runBusy(task: () => Promise<void>, fallbackError: string) {
    busy = true;
    errorMsg = null;
    try {
      await task();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : fallbackError;
    } finally {
      busy = false;
    }
  }

  function handleUnlock(password: string) {
    feedback = null;
    return runBusy(async () => {
      const next = await vault.unlock(password);
      rawStatus = next;
      if (normalizeVaultStatus(next).status === 'unlocked') {
        items = await vault.search(query, store.activeService?.url);
      }
      feedback = store.t.vault.unlockSuccess;
    }, store.t.vault.unlockError);
  }

  function handleLock() {
    feedback = null;
    copiedTotp = null;
    return runBusy(async () => {
      rawStatus = await vault.lock();
      items = [];
      feedback = store.t.vault.lockSuccess;
    }, store.t.vault.lockError);
  }

  function handleSearch(nextQuery: string) {
    return runBusy(async () => {
      items = await vault.search(nextQuery, store.activeService?.url);
    }, store.t.vault.searchError);
  }

  function handleCopyTotp(item: VaultItemSummary) {
    return runBusy(async () => {
      const result = await vault.copyTotp(item.id);
      copiedTotp = {
        itemId: item.id,
        ...(result.expiresInSeconds !== undefined
          ? { expiresInSeconds: result.expiresInSeconds }
          : {}),
      };
      const msg = formatTotpFeedback(item.name, result, store.locale);
      feedback = msg;
      store.notify(msg);
    }, store.t.vault.totpError);
  }

  function handleAutofill(item: VaultItemSummary) {
    const activeService = store.activeService;
    if (!activeService) return;
    return runBusy(async () => {
      await vault.autofillService(activeService.id, item.id);
      store.setStageMode('surface');
    }, store.t.vault.autofillError);
  }
</script>

<div class="flex-1 min-h-0 overflow-y-auto bg-canvas">
  <div class="w-full max-w-3xl mx-auto p-6 flex flex-col gap-6">
    <VaultHeader
      {normalized}
      {loading}
      {busy}
      onOpenGenerator={() => (generatorOpen = true)}
      onLock={handleLock}
      onBack={() => store.setStageMode('surface')}
    />

    {#if errorMsg}
      <div
        role="alert"
        class="rounded-inner bg-danger-soft border border-danger px-4 py-3 flex items-start gap-3 text-sm text-danger"
      >
        <CircleAlert class="size-4 shrink-0 mt-1" aria-hidden="true" />
        <span>{errorMsg}</span>
      </div>
    {/if}

    {#if feedback}
      <div
        role="status"
        aria-live="polite"
        class="rounded-inner bg-surface-raised border border-border px-4 py-3 flex items-start gap-3 text-sm text-ink tabular-nums"
      >
        <CheckCircle2 class="size-4 text-success shrink-0 mt-1" aria-hidden="true" />
        <span>{feedback}</span>
      </div>
    {/if}

    {#if loading}
      <VaultStateCards kind="loading" locale={store.locale} />
    {:else if normalized.status === 'unavailable'}
      <VaultStateCards
        kind="unavailable"
        message={normalized.message}
        {busy}
        locale={store.locale}
        onRetry={loadStatus}
      />
    {:else if normalized.status === 'locked'}
      <VaultUnlockForm status={normalized} {busy} locale={store.locale} onUnlock={handleUnlock} />
    {:else}
      <VaultItemList
        {items}
        {query}
        onQueryChange={(nextQuery) => (query = nextQuery)}
        onSearch={handleSearch}
        activeService={store.activeService}
        {busy}
        {copiedTotp}
        locale={store.locale}
        onCopyTotp={handleCopyTotp}
        onAutofill={handleAutofill}
      />
    {/if}
  </div>

  <PasswordGeneratorModal
    open={generatorOpen}
    locale={store.locale}
    onClose={() => (generatorOpen = false)}
    onCopied={(length) => {
      const msg = store.t.vault.passwordCopied(length);
      feedback = msg;
      store.notify(msg);
    }}
  />
</div>
