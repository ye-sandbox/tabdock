<script lang="ts">
  import KeyRound from '@lucide/svelte/icons/key-round';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import { requiresMasterPassword, type NormalizedVaultStatus } from './vaultModel';

  type Props = {
    status: NormalizedVaultStatus;
    busy: boolean;
    locale?: TabDockLocale;
    onUnlock: (password: string) => void | Promise<void>;
  };

  let { status, busy, locale = DEFAULT_LOCALE, onUnlock }: Props = $props();
  const t = $derived(getTranslations(locale));
  let password = $state('');
  const needsPassword = $derived(requiresMasterPassword(status));

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    const submitted = needsPassword ? password : '';
    // INVARIANT: Clear master password from frontend component state immediately on submit.
    password = '';
    await onUnlock(submitted);
  }
</script>

<form
  onsubmit={handleSubmit}
  class="w-full max-w-lg rounded-card bg-surface border border-border shadow-card p-6 flex flex-col gap-5"
>
  <div class="flex items-start gap-3">
    <div
      class="inline-flex items-center justify-center size-10 rounded-inner bg-surface-raised border border-border text-accent shrink-0"
    >
      <KeyRound class="size-5" aria-hidden="true" />
    </div>
    <div class="min-w-0 flex flex-col gap-1">
      <h2 class="font-display text-base font-semibold text-ink">
        {needsPassword ? t.vault.unlockBwTitle : t.vault.unlockRbwTitle}
      </h2>
      <p class="text-sm text-ink-muted leading-relaxed">
        {needsPassword ? t.vault.unlockBwDesc : t.vault.unlockRbwDesc}
      </p>
    </div>
  </div>

  <div class="rounded-inner bg-surface-raised border border-border p-4 flex items-start gap-3">
    <ShieldCheck class="size-4 text-accent shrink-0 mt-1" aria-hidden="true" />
    <p class="text-xs text-ink-muted leading-relaxed">
      {t.vault.securityInvariantPrefix}
      <code class="font-mono text-ink">BW_SESSION</code>
      {t.vault.securityInvariantSuffix}
    </p>
  </div>

  {#if needsPassword}
    <div class="flex flex-col gap-2">
      <label for="vault-master-password" class="text-sm font-medium text-ink">
        {t.vault.masterPassword}
      </label>
      <input
        id="vault-master-password"
        type="password"
        autocomplete="current-password"
        bind:value={password}
        disabled={busy}
        placeholder={t.vault.masterPasswordPlaceholder}
        {@attach focusOnMount}
        class="w-full h-10 px-3"
      />
    </div>
  {:else}
    <p class="text-sm text-ink-muted leading-relaxed">
      {t.vault.rbwPinentryPrefix}
      <code class="font-mono text-xs text-ink">rbw</code>
      {t.vault.rbwPinentrySuffix}
    </p>
  {/if}

  <div class="flex items-center justify-end gap-3">
    <button
      type="submit"
      disabled={busy}
      class="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <KeyRound class="size-4 shrink-0" aria-hidden="true" />
      <span>{busy ? t.vault.unlocking : t.vault.unlockVault}</span>
    </button>
  </div>
</form>
