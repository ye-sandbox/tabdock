<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import Eye from '@lucide/svelte/icons/eye';
  import EyeOff from '@lucide/svelte/icons/eye-off';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import X from '@lucide/svelte/icons/x';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import PasswordGeneratorOptionsPanel from './PasswordGeneratorOptions.svelte';
  import {
    countEnabledCharsetGroups,
    DEFAULT_PASSWORD_OPTIONS,
    evaluatePasswordStrength,
    generateSecurePassword,
    type PasswordGeneratorOptions,
  } from './passwordGenerator';

  type CharsetKey = 'uppercase' | 'lowercase' | 'digits' | 'symbols';

  const ICON_BTN_CLS =
    'inline-flex items-center justify-center size-10 rounded-button bg-surface border border-border text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive cursor-pointer';

  type Props = {
    open: boolean;
    locale?: TabDockLocale;
    onClose: () => void;
    onCopied?: (length: number) => void;
  };

  let { open, locale = DEFAULT_LOCALE, onClose, onCopied }: Props = $props();
  const store = getTabDockStore();
  const t = $derived(getTranslations(locale));
  const g = $derived(t.vault.generator);

  let options = $state<PasswordGeneratorOptions>({ ...DEFAULT_PASSWORD_OPTIONS });
  let password = $state('');
  let revealed = $state(true);
  let copied = $state(false);
  let copyError = $state<string | null>(null);

  function regenerate(nextOptions: PasswordGeneratorOptions) {
    password = generateSecurePassword(nextOptions);
    copied = false;
    copyError = null;
  }

  $effect(() => {
    if (open) {
      regenerate(options);
    } else {
      password = '';
      copied = false;
      copyError = null;
    }
  });

  $effect(() => {
    if (!open) return;
    store.pushModal();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      store.popModal();
      window.removeEventListener('keydown', onKeyDown, true);
    };
  });

  const strength = $derived(evaluatePasswordStrength(options));
  const enabledCount = $derived(countEnabledCharsetGroups(options));

  function updateOptions(partial: Partial<PasswordGeneratorOptions>) {
    const next = { ...options, ...partial };
    options = next;
    regenerate(next);
  }

  function toggleCharset(key: CharsetKey) {
    if (options[key] && enabledCount <= 1) return;
    updateOptions({ [key]: !options[key] });
  }

  async function handleCopy() {
    if (!password) return;
    copyError = null;
    try {
      await navigator.clipboard.writeText(password);
      copied = true;
      onCopied?.(password.length);
    } catch {
      copyError = g.copyUnavailable;
    }
  }

  const toneText = $derived(
    strength.tone === 'success'
      ? 'text-success'
      : strength.tone === 'warning'
        ? 'text-warning'
        : 'text-danger'
  );
  const toneBar = $derived(
    strength.tone === 'success'
      ? 'bg-success'
      : strength.tone === 'warning'
        ? 'bg-warning'
        : 'bg-danger'
  );
  const strengthLabel = $derived(g.strengthLabels[strength.label] ?? strength.label);
</script>

{#if open}
  <div
    role="presentation"
    class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    onmousedown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-pw-gen-title"
      class="w-full max-w-lg rounded-card bg-surface border border-border shadow-card p-6 flex flex-col gap-5"
    >
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0 flex flex-col gap-1">
          <div class="flex items-center gap-2">
            <KeyRound class="size-5 text-accent shrink-0" aria-hidden="true" />
            <h2
              id="vault-pw-gen-title"
              class="font-display text-lg font-semibold text-ink tracking-tight"
            >
              {g.title}
            </h2>
          </div>
          <p class="text-xs text-ink-muted">{g.subtitle}</p>
        </div>
        <button
          type="button"
          onclick={onClose}
          aria-label={g.closeAria}
          class="inline-flex items-center justify-center size-10 rounded-button text-ink-muted hover:text-ink hover:bg-hover tablyn-interactive shrink-0 cursor-pointer"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </div>

      <div class="rounded-inner bg-surface-raised border border-border p-4 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <code
            data-testid="generated-password"
            class="font-mono text-sm text-ink break-all select-all flex-1 min-w-0"
          >
            {revealed ? password : '•'.repeat(password.length || options.length)}
          </code>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onclick={() => (revealed = !revealed)}
              aria-label={revealed ? g.hideAria : g.showAria}
              class={ICON_BTN_CLS}
            >
              {#if revealed}
                <EyeOff class="size-4" aria-hidden="true" />
              {:else}
                <Eye class="size-4" aria-hidden="true" />
              {/if}
            </button>
            <button
              type="button"
              onclick={() => regenerate(options)}
              aria-label={g.regenerateAria}
              class={ICON_BTN_CLS}
            >
              <RefreshCw class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-1 flex-1" aria-hidden="true">
            {#each [1, 2, 3, 4] as step (step)}
              <span
                class={`h-1 flex-1 rounded-control ${step <= strength.segments ? toneBar : 'bg-border'}`}
              ></span>
            {/each}
          </div>
          <span class={`text-xs font-medium tabular-nums whitespace-nowrap ${toneText}`}>
            {strengthLabel} · {strength.entropyBits} bits
          </span>
        </div>
      </div>

      {#if copyError}
        <p role="alert" class="text-xs text-danger">{copyError}</p>
      {/if}

      <PasswordGeneratorOptionsPanel
        {options}
        {enabledCount}
        {g}
        onUpdate={updateOptions}
        onToggleCharset={toggleCharset}
      />

      <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
        <span class="inline-flex items-center gap-2 text-xs text-subtle">
          <ShieldCheck class="size-4 text-accent shrink-0" aria-hidden="true" />
          <span>{g.csprngNote}</span>
        </span>
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onclick={onClose}
            class="inline-flex items-center justify-center h-10 px-4 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
          >
            {t.common.close}
          </button>
          <button
            type="button"
            onclick={() => void handleCopy()}
            class="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover tablyn-interactive whitespace-nowrap cursor-pointer"
          >
            {#if copied}
              <Check class="size-4 shrink-0" aria-hidden="true" />
            {:else}
              <Copy class="size-4 shrink-0" aria-hidden="true" />
            {/if}
            <span>{copied ? g.copied : g.copyPassword}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
