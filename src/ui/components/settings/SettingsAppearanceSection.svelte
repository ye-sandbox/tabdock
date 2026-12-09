<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import {
    TABLYN_ACCENTS,
    TABLYN_PALETTES,
    type TablynScheme,
    type TablynThemeState,
  } from '../../../core/theme';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import SettingsAppearanceControls from './SettingsAppearanceControls.svelte';

  const store = getTabDockStore();
  let feedback = $state<string | null>(null);

  const schemes = $derived<ReadonlyArray<{ id: TablynScheme; label: string }>>([
    { id: 'system', label: store.t.settings.appearance.schemeSystem },
    { id: 'dark', label: store.t.settings.appearance.schemeDark },
    { id: 'light', label: store.t.settings.appearance.schemeLight },
  ]);

  const isDarkPreview = $derived(store.theme.scheme !== 'light');

  function updatePref(partial: Partial<TablynThemeState>, message: string) {
    store.updateTheme(partial);
    feedback = message;
  }

  function handleReset() {
    store.resetTheme();
    feedback = store.t.settings.appearance.resetFeedback;
  }
</script>

<section
  aria-labelledby="settings-appearance-heading"
  class="rounded-card bg-surface border border-border p-6 flex flex-col gap-5"
>
  <div class="flex items-start justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h2 id="settings-appearance-heading" class="font-display text-base font-semibold text-ink">
        {store.t.settings.appearance.heading}
      </h2>
      <p class="text-sm text-ink-muted">
        {store.t.settings.appearance.descriptionPrefix}
        <span class="font-mono text-xs">tabdock-*</span>
        {store.t.settings.appearance.descriptionSuffix}
      </p>
    </div>

    <button
      type="button"
      onclick={handleReset}
      class="inline-flex items-center gap-2 px-3 h-9 rounded-control bg-canvas border border-border text-xs font-medium text-ink-muted hover:text-ink hover:border-border-strong tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
    >
      <RotateCcw class="w-4 h-4" aria-hidden="true" />
      <span>{store.t.common.reset}</span>
    </button>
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

  <div class="flex flex-col gap-2">
    <span id="settings-scheme-label" class="text-sm font-medium text-ink">
      {store.t.settings.appearance.colorScheme}
    </span>
    <div
      role="radiogroup"
      aria-labelledby="settings-scheme-label"
      class="grid grid-cols-3 h-10 max-w-sm p-1 rounded-button bg-canvas border border-border gap-1"
    >
      {#each schemes as item (item.id)}
        <button
          type="button"
          role="radio"
          aria-checked={store.theme.scheme === item.id}
          onclick={() =>
            updatePref({ scheme: item.id }, store.t.settings.appearance.schemeFeedback(item.label))}
          class={`rounded-control text-xs font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
            store.theme.scheme === item.id
              ? 'bg-surface-raised text-ink border border-border'
              : 'text-ink-muted border border-transparent hover:text-ink'
          }`}
        >
          {item.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <div class="flex items-baseline justify-between gap-2">
      <span id="settings-palette-label" class="text-sm font-medium text-ink">
        {store.t.settings.appearance.paletteHeading(TABLYN_PALETTES.length)}
      </span>
      <span class="text-xs text-ink-muted">{store.t.settings.appearance.paletteNote}</span>
    </div>
    <div
      role="radiogroup"
      aria-labelledby="settings-palette-label"
      class="grid grid-cols-2 sm:grid-cols-3 gap-2"
    >
      {#each TABLYN_PALETTES as item (item.id)}
        {@const active = store.theme.palette === item.id}
        {@const isA11y = item.id === 'contrast' || item.id === 'colorblind'}
        {@const displayLabel = store.t.settings.appearance.paletteLabels[item.id] ?? item.label}
        <button
          type="button"
          role="radio"
          aria-checked={active}
          onclick={() =>
            updatePref(
              { palette: item.id },
              store.t.settings.appearance.paletteFeedback(displayLabel)
            )}
          class={`px-3 h-10 rounded-control border text-left flex items-center gap-2 tablyn-interactive cursor-pointer min-w-0 ${
            active
              ? 'bg-selected border-accent text-ink'
              : isA11y
                ? 'bg-canvas border-border-strong text-ink hover:bg-hover'
                : 'bg-canvas border-border text-ink-muted hover:text-ink hover:border-border-strong'
          }`}
        >
          <span
            aria-hidden="true"
            class="w-4 h-4 rounded-sm shrink-0 border border-border-strong"
            style:background-color={isDarkPreview ? item.swatchDark : item.swatchLight}
          ></span>
          <span class="min-w-0 truncate text-xs font-medium text-ink">
            {displayLabel}
            {#if item.note}
              <span class="text-ink-muted font-normal"> · {item.note}</span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <span id="settings-accent-label" class="text-sm font-medium text-ink">
      {store.t.settings.appearance.brandAccent}
    </span>
    <div role="radiogroup" aria-labelledby="settings-accent-label" class="flex flex-wrap gap-2">
      {#each TABLYN_ACCENTS as acc (acc.id)}
        {@const active = store.theme.accent === acc.id}
        {@const accentLabel = store.t.settings.appearance.accents[acc.id] ?? acc.label}
        <button
          type="button"
          role="radio"
          aria-checked={active}
          onclick={() =>
            updatePref({ accent: acc.id }, store.t.settings.appearance.accentFeedback(accentLabel))}
          class={`inline-flex items-center gap-2 px-3 h-9 rounded-control text-xs font-medium border tablyn-interactive whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-selected text-ink border-accent'
              : 'bg-canvas text-ink-muted border-border hover:text-ink hover:border-border-strong'
          }`}
        >
          <span
            aria-hidden="true"
            class="w-3 h-3 rounded-sm shrink-0 border border-border-strong"
            style:background-color={acc.swatch}
          ></span>
          <span>{accentLabel}</span>
        </button>
      {/each}
    </div>
  </div>

  <SettingsAppearanceControls theme={store.theme} onUpdate={updatePref} />
</section>
