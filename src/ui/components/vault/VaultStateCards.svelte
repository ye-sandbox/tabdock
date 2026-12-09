<script lang="ts">
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import { DEFAULT_LOCALE, getTranslations, type TabDockLocale } from '../../../core/i18n';
  import { getDefaultUnavailableMessage } from './vaultModel';

  type Props =
    | { kind: 'loading'; locale?: TabDockLocale }
    | {
        kind: 'unavailable';
        message?: string | undefined;
        busy: boolean;
        locale?: TabDockLocale;
        onRetry: () => void | Promise<void>;
      };

  let props: Props = $props();
  const locale = $derived(props.locale ?? DEFAULT_LOCALE);
  const t = $derived(getTranslations(locale));
</script>

{#if props.kind === 'loading'}
  <section
    aria-label={t.vault.loadingAria}
    aria-busy="true"
    class="rounded-card bg-surface border border-border shadow-card p-6 flex flex-col gap-4"
  >
    <div class="skeleton h-6 w-48"></div>
    <div class="skeleton h-4 w-full"></div>
    <div class="skeleton h-10 w-full"></div>
    <div class="skeleton h-10 w-36"></div>
  </section>
{:else}
  <section class="rounded-card bg-surface border border-border shadow-card p-6 flex flex-col gap-4">
    <div class="flex flex-col gap-1">
      <h2 class="font-display text-base font-semibold text-ink">{t.vault.cliNotDetected}</h2>
      <p class="text-sm text-ink-muted leading-relaxed">
        {props.message ?? getDefaultUnavailableMessage(locale)}
      </p>
    </div>
    <div
      class="rounded-inner bg-surface-raised border border-border p-4 font-mono text-xs text-ink-muted flex flex-col gap-2"
    >
      <span>Bitwarden CLI: bw login</span>
      <span>rbw CLI: rbw register &amp;&amp; rbw sync</span>
    </div>
    <div>
      <button
        type="button"
        disabled={props.busy}
        onclick={() => void props.onRetry()}
        class="inline-flex items-center gap-2 h-10 px-4 rounded-button bg-surface-raised border border-border text-sm font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <RefreshCw class="size-4 shrink-0" aria-hidden="true" />
        <span>{t.vault.retryStatus}</span>
      </button>
    </div>
  </section>
{/if}
