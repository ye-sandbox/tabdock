<script lang="ts">
  import {
    TABLYN_FONTS,
    TABLYN_TEXT_SCALES,
    type TablynFont,
    type TablynThemeState,
  } from '../../../core/theme';
  import { getTabDockStore } from '../../../core/workspace.svelte';

  type Props = {
    theme: TablynThemeState;
    onUpdate: (partial: Partial<TablynThemeState>, message: string) => void;
  };

  let { theme, onUpdate }: Props = $props();
  const store = getTabDockStore();
  const ap = $derived(store.t.settings.appearance);
</script>

<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
  <div class="flex flex-col gap-2">
    <label for="settings-font-family" class="text-sm font-medium text-ink">
      {ap.fontFamily}
    </label>
    <select
      id="settings-font-family"
      value={theme.font}
      onchange={(e) => {
        const font = (e.currentTarget as HTMLSelectElement).value as TablynFont;
        const match = TABLYN_FONTS.find((f) => f.id === font);
        const label = ap.fonts[font] ?? match?.label ?? font;
        onUpdate({ font }, ap.fontFeedback(label));
      }}
      class="h-10 px-3"
    >
      {#each TABLYN_FONTS as f (f.id)}
        <option value={f.id}>{ap.fonts[f.id] ?? f.label}</option>
      {/each}
    </select>
  </div>

  <div class="flex flex-col gap-2">
    <span id="settings-scale-label" class="text-sm font-medium text-ink">
      {ap.textScale}
    </span>
    <div
      role="radiogroup"
      aria-labelledby="settings-scale-label"
      class="grid grid-cols-3 h-10 p-1 rounded-button bg-canvas border border-border gap-1"
    >
      {#each TABLYN_TEXT_SCALES as scale (scale.id)}
        <button
          type="button"
          role="radio"
          aria-checked={theme.textScale === scale.id}
          onclick={() => onUpdate({ textScale: scale.id }, ap.scaleFeedback(scale.label))}
          class={`rounded-control text-xs font-mono tabular-nums font-medium tablyn-interactive whitespace-nowrap cursor-pointer ${
            theme.textScale === scale.id
              ? 'bg-surface-raised text-ink border border-border'
              : 'text-ink-muted border border-transparent hover:text-ink'
          }`}
        >
          {scale.label}
        </button>
      {/each}
    </div>
  </div>
</div>

<div class="pt-4 border-t border-border flex flex-col divide-y divide-border">
  <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
    <div class="min-w-0 flex flex-col gap-1">
      <label
        id="settings-compact-switch-label"
        for="settings-compact-switch"
        class="text-sm font-medium text-ink cursor-pointer"
      >
        {ap.compactLabel}
      </label>
      <span class="text-xs text-ink-muted">{ap.compactDescription}</span>
    </div>
    <button
      id="settings-compact-switch"
      type="button"
      role="switch"
      aria-checked={theme.density === 'compact'}
      aria-labelledby="settings-compact-switch-label"
      onclick={() => {
        const nextDensity = theme.density === 'compact' ? 'comfortable' : 'compact';
        onUpdate(
          { density: nextDensity },
          nextDensity === 'compact' ? ap.compactOn : ap.compactOff
        );
      }}
      class="switch"
    >
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>

  <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
    <div class="min-w-0 flex flex-col gap-1">
      <label
        id="settings-solid-switch-label"
        for="settings-solid-switch"
        class="text-sm font-medium text-ink cursor-pointer"
      >
        {ap.solidLabel}
      </label>
      <span class="text-xs text-ink-muted">{ap.solidDescription}</span>
    </div>
    <button
      id="settings-solid-switch"
      type="button"
      role="switch"
      aria-checked={theme.solid}
      aria-labelledby="settings-solid-switch-label"
      onclick={() => onUpdate({ solid: !theme.solid }, !theme.solid ? ap.solidOn : ap.solidOff)}
      class="switch"
    >
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>

  <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
    <div class="min-w-0 flex flex-col gap-1">
      <label
        id="settings-underline-switch-label"
        for="settings-underline-switch"
        class="text-sm font-medium text-ink cursor-pointer"
      >
        {ap.underlineLabel}
      </label>
      <span class="text-xs text-ink-muted">{ap.underlineDescription}</span>
    </div>
    <button
      id="settings-underline-switch"
      type="button"
      role="switch"
      aria-checked={theme.underline}
      aria-labelledby="settings-underline-switch-label"
      onclick={() =>
        onUpdate(
          { underline: !theme.underline },
          !theme.underline ? ap.underlineOn : ap.underlineOff
        )}
      class="switch"
    >
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>
</div>
