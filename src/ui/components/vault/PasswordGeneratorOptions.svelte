<script lang="ts">
  import type { Translations } from '../../../core/i18n';
  import {
    PASSWORD_LENGTH_PRESETS,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    type PasswordGeneratorOptions,
  } from './passwordGenerator';

  type CharsetKey = 'uppercase' | 'lowercase' | 'digits' | 'symbols';

  const CHARSET_SAMPLES: ReadonlyArray<{ key: CharsetKey; sample: string }> = [
    { key: 'uppercase', sample: 'A–Z' },
    { key: 'lowercase', sample: 'a–z' },
    { key: 'digits', sample: '0–9' },
    { key: 'symbols', sample: '!@#$…' },
  ];

  type Props = {
    options: PasswordGeneratorOptions;
    enabledCount: number;
    g: Translations['vault']['generator'];
    onUpdate: (partial: Partial<PasswordGeneratorOptions>) => void;
    onToggleCharset: (key: CharsetKey) => void;
  };

  let { options, enabledCount, g, onUpdate, onToggleCharset }: Props = $props();
</script>

<div class="flex flex-col gap-4">
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <label for="vault-pw-length" class="text-sm font-medium text-ink">{g.length}</label>
      <div class="flex items-center gap-2">
        {#each PASSWORD_LENGTH_PRESETS as preset (preset)}
          <button
            type="button"
            onclick={() => onUpdate({ length: preset })}
            class={`h-8 px-2 rounded-control border text-xs font-mono tabular-nums tablyn-interactive cursor-pointer ${
              options.length === preset
                ? 'bg-selected border-accent text-ink font-medium'
                : 'bg-surface border-border text-ink-muted hover:text-ink hover:bg-hover'
            }`}
          >
            {preset}
          </button>
        {/each}
        <span class="font-mono text-xs font-semibold text-ink tabular-nums w-12 text-right">
          {options.length}
          {g.charsShort}
        </span>
      </div>
    </div>
    <input
      id="vault-pw-length"
      type="range"
      min={PASSWORD_MIN_LENGTH}
      max={PASSWORD_MAX_LENGTH}
      value={options.length}
      oninput={(e) => onUpdate({ length: Number((e.currentTarget as HTMLInputElement).value) })}
      class="w-full appearance-none accent-accent cursor-pointer"
    />
  </div>

  <div class="grid grid-cols-2 gap-3">
    {#each CHARSET_SAMPLES as { key, sample } (key)}
      {@const checked = options[key]}
      <label
        class="flex items-center justify-between gap-2 rounded-inner bg-canvas border border-border px-3 py-2 text-sm text-ink cursor-pointer"
      >
        <span class="flex items-center gap-2 min-w-0">
          <input
            type="checkbox"
            {checked}
            disabled={checked && enabledCount <= 1}
            onchange={() => onToggleCharset(key)}
          />
          <span class="truncate">{g[key]}</span>
        </span>
        <span class="font-mono text-xs text-subtle shrink-0">{sample}</span>
      </label>
    {/each}
  </div>

  <div class="flex items-center justify-between gap-3">
    <span id="vault-exclude-ambiguous-label" class="text-xs text-ink-muted">
      {g.excludeAmbiguous} (<code class="font-mono text-ink">0 O 1 l I |</code>)
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={options.excludeAmbiguous}
      aria-labelledby="vault-exclude-ambiguous-label"
      onclick={() => onUpdate({ excludeAmbiguous: !options.excludeAmbiguous })}
      class="switch"
    >
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>
</div>
