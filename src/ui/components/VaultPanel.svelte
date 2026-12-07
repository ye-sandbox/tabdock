<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import Lock from '@lucide/svelte/icons/lock';
  import Search from '@lucide/svelte/icons/search';
  import Unlock from '@lucide/svelte/icons/unlock';
  import { untrack } from 'svelte';
  import type { VaultAdapter } from '../../core/ports';
  import type { VaultItemSummary, VaultStatus } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    vault: VaultAdapter;
  };

  let { vault }: Props = $props();
  const store = getTabDockStore();

  const activeService = $derived(store.activeService);

  let status = $state<VaultStatus>({ provider: 'none', status: 'locked' });
  let loading = $state(true);
  let busy = $state(false);
  let password = $state('');
  let query = $state('');
  let items = $state<VaultItemSummary[]>([]);
  let feedback = $state<string | null>(null);
  let errorMsg = $state<string | null>(null);

  function deriveInitialQuery(): string {
    const svc = store.activeService;
    if (!svc) return '';
    try {
      return new URL(svc.url).hostname;
    } catch {
      return svc.name;
    }
  }

  async function refreshStatusAndSearch() {
    loading = true;
    errorMsg = null;
    try {
      const next = await vault.getStatus();
      status = next;
      if (next.status === 'unlocked') {
        if (!query) {
          query = deriveInitialQuery();
        }
        items = await vault.search(query, store.activeService?.url);
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Failed to query vault status';
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    untrack(() => {
      void refreshStatusAndSearch();
    });
  });

  async function handleUnlock(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    errorMsg = null;
    feedback = null;
    try {
      status = await vault.unlock(password);
      password = '';
      if (status.status === 'unlocked') {
        if (!query) {
          query = deriveInitialQuery();
        }
        items = await vault.search(query, activeService?.url);
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Vault unlock failed';
    } finally {
      busy = false;
    }
  }

  async function handleLock() {
    busy = true;
    errorMsg = null;
    feedback = null;
    try {
      status = await vault.lock();
      items = [];
      feedback = 'Vault locked.';
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Vault lock failed';
    } finally {
      busy = false;
    }
  }

  async function handleSearch(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    errorMsg = null;
    feedback = null;
    try {
      items = await vault.search(query, activeService?.url);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Vault search failed';
    } finally {
      busy = false;
    }
  }

  async function handleCopyTotp(item: VaultItemSummary) {
    busy = true;
    errorMsg = null;
    feedback = null;
    try {
      const res = await vault.copyTotp(item.id);
      feedback = res.copied
        ? `TOTP for "${item.name}" copied to clipboard.`
        : `No TOTP copied for "${item.name}".`;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Failed to copy TOTP';
    } finally {
      busy = false;
    }
  }

  async function handleAutofill(item: VaultItemSummary) {
    if (!activeService) return;
    busy = true;
    errorMsg = null;
    feedback = null;
    try {
      await vault.autofillService(activeService.id, item.id);
      store.setStageMode('surface');
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Autofill failed';
    } finally {
      busy = false;
    }
  }
</script>

<section
  aria-label="Vault Credentials"
  class="mx-auto flex h-full w-full max-w-2xl flex-col overflow-y-auto p-6"
>
  <div class="flex items-center justify-between border-b border-border pb-4">
    <div>
      <h2 class="flex items-center gap-2 text-base font-semibold">
        <KeyRound class="size-4" aria-hidden="true" />
        Vault Credentials
      </h2>
      <p class="mt-0.5 text-xs text-muted-foreground">
        Provider: <span class="font-medium text-foreground">{status.provider}</span> · Status:
        <span class="font-medium text-foreground">{status.status}</span>
        {#if activeService}
          · Target: <span class="font-medium text-foreground">{activeService.name}</span>
        {/if}
      </p>
    </div>
    <div class="flex items-center gap-2">
      {#if status.status === 'unlocked'}
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"
          disabled={busy}
          onclick={() => void handleLock()}
        >
          <Lock class="size-3.5" aria-hidden="true" />
          Lock Vault
        </button>
      {/if}
      <button
        type="button"
        class="rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"
        onclick={() => store.setStageMode('surface')}
      >
        Back to Stage
      </button>
    </div>
  </div>

  {#if errorMsg}
    <p
      role="alert"
      class="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      {errorMsg}
    </p>
  {/if}

  {#if feedback}
    <p class="mt-4 rounded-md border border-border bg-secondary px-3 py-2 text-xs text-foreground">
      {feedback}
    </p>
  {/if}

  {#if loading}
    <p class="mt-6 text-xs text-muted-foreground">Checking vault status...</p>
  {:else if status.status === 'unavailable'}
    <div class="mt-6 rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground">
      {status.message ?? 'Install Bitwarden CLI (bw) or rbw to enable desktop vault autofill.'}
    </div>
  {:else if status.status === 'locked'}
    <form
      class="mt-6 space-y-3 rounded-lg border border-border bg-card p-4"
      onsubmit={handleUnlock}
    >
      <p class="text-xs text-muted-foreground">
        Unlock your {status.provider === 'rbw' ? 'rbw' : 'Bitwarden'} vault to search credentials and
        copy TOTP codes. Master session keys stay in Rust memory only.
      </p>
      {#if status.provider === 'bw'}
        <div>
          <label for="vault-master-password" class="block text-xs font-medium">
            Master Password
          </label>
          <input
            id="vault-master-password"
            type="password"
            bind:value={password}
            required
            autocomplete="current-password"
            class="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none"
          />
        </div>
      {/if}
      <button
        type="submit"
        disabled={busy}
        class="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
      >
        <Unlock class="size-3.5" aria-hidden="true" />
        Unlock Vault
      </button>
    </form>
  {:else}
    <form class="mt-6 flex gap-2" onsubmit={handleSearch}>
      <div class="relative flex-1">
        <Search
          class="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="text"
          aria-label="Search Vault Items"
          bind:value={query}
          placeholder="Search by service name, host, or username..."
          class="w-full rounded-md border border-input bg-background py-2 pr-3 pl-8 text-xs text-foreground focus:outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        class="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
      >
        Search
      </button>
    </form>

    <ul class="mt-4 space-y-2">
      {#each items as item (item.id)}
        <li
          class="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
        >
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-foreground">{item.name}</p>
            {#if item.username}
              <p class="truncate text-xs text-muted-foreground">{item.username}</p>
            {/if}
            {#if item.uris[0]}
              <p class="truncate text-xs text-muted-foreground">{item.uris[0]}</p>
            {/if}
          </div>
          <div class="flex shrink-0 items-center gap-2">
            {#if item.hasTotp}
              <button
                type="button"
                disabled={busy}
                class="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2.5 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
                onclick={() => void handleCopyTotp(item)}
              >
                <Copy class="size-3.5" aria-hidden="true" />
                Copy TOTP
              </button>
            {/if}
            {#if activeService && activeService.openMode === 'embed'}
              <button
                type="button"
                disabled={busy}
                class="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                onclick={() => void handleAutofill(item)}
              >
                Autofill {activeService.name}
              </button>
            {/if}
          </div>
        </li>
      {:else}
        <li
          class="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground"
        >
          No matching vault entries found.
        </li>
      {/each}
    </ul>
  {/if}
</section>
