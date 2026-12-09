<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Dices from '@lucide/svelte/icons/dices';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import Lock from '@lucide/svelte/icons/lock';
  import LockOpen from '@lucide/svelte/icons/lock-open';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import {
    formatLockStatusLabel,
    formatProviderLabel,
    type NormalizedVaultStatus,
  } from './vaultModel';

  type Props = {
    normalized: NormalizedVaultStatus;
    loading: boolean;
    busy: boolean;
    onOpenGenerator: () => void;
    onLock: () => void | Promise<void>;
    onBack: () => void;
  };

  let { normalized, loading, busy, onOpenGenerator, onLock, onBack }: Props = $props();
  const store = getTabDockStore();

  const statusToneClass = $derived(
    normalized.status === 'unlocked'
      ? 'text-success'
      : normalized.status === 'locked'
        ? 'text-warning'
        : 'text-ink-muted'
  );
</script>

<header class="flex flex-wrap items-start justify-between gap-4">
  <div class="min-w-0 flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <KeyRound class="size-5 text-accent shrink-0" aria-hidden="true" />
      <h1 class="font-display text-xl font-semibold text-ink tracking-tight">
        {store.t.vault.title}
      </h1>
    </div>
    <div class="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
      <span>
        {store.t.vault.providerLabel}
        <span class="font-mono text-ink">
          {loading
            ? store.t.vault.checking
            : formatProviderLabel(normalized.provider, store.locale)}
        </span>
      </span>
      <span aria-hidden="true">·</span>
      <span class={`inline-flex items-center gap-1 font-medium ${statusToneClass}`}>
        {#if normalized.status === 'unlocked'}
          <LockOpen class="size-4 shrink-0" aria-hidden="true" />
        {:else}
          <Lock class="size-4 shrink-0" aria-hidden="true" />
        {/if}
        <span>
          {loading ? store.t.vault.loading : formatLockStatusLabel(normalized.status, store.locale)}
        </span>
      </span>
      {#if store.activeService}
        <span aria-hidden="true">·</span>
        <span class="truncate">
          {store.t.vault.targetLabel}
          <span class="text-ink font-medium">{store.activeService.name}</span>
        </span>
      {/if}
    </div>
  </div>

  <div class="flex flex-wrap items-center gap-2 shrink-0">
    <button
      type="button"
      onclick={onOpenGenerator}
      class="inline-flex items-center gap-2 h-10 px-3 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Dices class="size-4 shrink-0" aria-hidden="true" />
      <span>{store.t.vault.generatePassword}</span>
    </button>
    {#if !loading && normalized.status === 'unlocked'}
      <button
        type="button"
        disabled={busy}
        onclick={() => void onLock()}
        class="inline-flex items-center gap-2 h-10 px-3 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Lock class="size-4 shrink-0" aria-hidden="true" />
        <span>{store.t.vault.lockVault}</span>
      </button>
    {/if}
    <button
      type="button"
      onclick={onBack}
      aria-label={store.t.common.backToStageAria}
      class="inline-flex items-center gap-2 h-10 px-3 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
      <span>{store.t.common.backToStage}</span>
    </button>
  </div>
</header>
