<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Languages from '@lucide/svelte/icons/languages';
  import { getTranslations, TABDOCK_LOCALES, type TabDockLocale } from '../../../core/i18n';
  import { getTabDockStore } from '../../../core/workspace.svelte';

  const store = getTabDockStore();
  let feedback = $state<string | null>(null);

  function handleSelectLocale(nextLocale: TabDockLocale) {
    store.setLocale(nextLocale);
    const nextT = getTranslations(nextLocale);
    const selected = TABDOCK_LOCALES.find((item) => item.id === nextLocale);
    feedback = nextT.settings.language.feedback(selected?.nativeLabel ?? nextLocale);
  }
</script>

<section
  aria-labelledby="settings-language-heading"
  class="rounded-card bg-surface border border-border p-6 flex flex-col gap-5"
>
  <div class="flex items-start gap-3">
    <div
      class="w-9 h-9 rounded-control bg-canvas border border-border flex items-center justify-center text-ink-muted shrink-0"
      aria-hidden="true"
    >
      <Languages class="w-4 h-4" aria-hidden="true" />
    </div>
    <div class="min-w-0 flex flex-col gap-1">
      <h2 id="settings-language-heading" class="font-display text-base font-semibold text-ink">
        {store.t.settings.language.heading}
      </h2>
      <p class="text-sm text-ink-muted leading-relaxed">
        {store.t.settings.language.description}
      </p>
    </div>
  </div>

  {#if feedback}
    <div
      role="status"
      class="px-4 py-3 rounded-inner bg-success-soft text-ink border border-success/30 text-sm flex items-center gap-2"
    >
      <Check class="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
      <span>{feedback}</span>
    </div>
  {/if}

  <div
    role="radiogroup"
    aria-label={store.t.settings.language.radioGroupAria}
    class="grid grid-cols-1 sm:grid-cols-2 gap-3"
  >
    {#each TABDOCK_LOCALES as option (option.id)}
      {@const active = store.locale === option.id}
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onclick={() => handleSelectLocale(option.id)}
        class={`px-4 py-3 rounded-button border text-left flex items-center justify-between gap-3 tablyn-interactive cursor-pointer ${
          active
            ? 'bg-selected border-accent text-ink'
            : 'bg-canvas border-border text-ink-muted hover:text-ink hover:border-border-strong'
        }`}
      >
        <span class="min-w-0 flex flex-col gap-1">
          <span class="text-sm font-medium text-ink truncate">{option.nativeLabel}</span>
          <span class="text-xs text-ink-muted truncate">{option.secondaryLabel[store.locale]}</span>
        </span>

        <span class="inline-flex items-center gap-2 shrink-0">
          <span class="font-mono text-xs tabular-nums text-subtle">{option.code}</span>
          {#if active}
            <Check class="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          {/if}
        </span>
      </button>
    {/each}
  </div>
</section>
