<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import {
    describeHealthPoll,
    describeIdleSleep,
    HEALTH_POLL_MAX,
    HEALTH_POLL_MIN,
    HEALTH_POLL_PRESETS,
    IDLE_SLEEP_MAX,
    IDLE_SLEEP_MIN,
    parseIntervalMinutes,
  } from './settingsModel';

  const store = getTabDockStore();

  let idleInput = $derived(String(store.idleSleepMinutes));
  let pollInput = $derived(String(store.healthPollMinutes));
  let feedback = $state<string | null>(null);
  let error = $state<string | null>(null);

  function handleIdleChange(raw: string) {
    idleInput = raw;
    const parsed = parseIntervalMinutes(
      raw,
      IDLE_SLEEP_MIN,
      IDLE_SLEEP_MAX,
      store.t.settings.automation.idleSleepFieldLabel,
      store.locale
    );
    if (!parsed.ok) {
      error = parsed.error;
      feedback = null;
      return;
    }
    error = null;
    void store.setIdleSleepMinutes(parsed.value);
    feedback =
      parsed.value === 0
        ? store.t.settings.automation.idleOffFeedback
        : store.t.settings.automation.idleUpdatedFeedback(parsed.value);
  }

  function handlePollChange(raw: string) {
    pollInput = raw;
    const parsed = parseIntervalMinutes(
      raw,
      HEALTH_POLL_MIN,
      HEALTH_POLL_MAX,
      store.t.settings.automation.healthPollFieldLabel,
      store.locale
    );
    if (!parsed.ok) {
      error = parsed.error;
      feedback = null;
      return;
    }
    error = null;
    void store.setHealthPollMinutes(parsed.value);
    feedback =
      parsed.value === 0
        ? store.t.settings.automation.pollManualFeedback
        : store.t.settings.automation.pollUpdatedFeedback(parsed.value);
  }

  function handleSelectPollPreset(minutes: number) {
    error = null;
    pollInput = String(minutes);
    void store.setHealthPollMinutes(minutes);
    feedback =
      minutes === 0
        ? store.t.settings.automation.pollManualFeedback
        : store.t.settings.automation.pollUpdatedFeedback(minutes);
  }
</script>

<section
  aria-labelledby="settings-automation-heading"
  class="rounded-card bg-surface border border-border p-6 flex flex-col gap-5"
>
  <div class="flex flex-col gap-1">
    <h2 id="settings-automation-heading" class="font-display text-base font-semibold text-ink">
      {store.t.settings.automation.heading}
    </h2>
    <p class="text-sm text-ink-muted">{store.t.settings.automation.description}</p>
  </div>

  {#if error}
    <div
      role="alert"
      class="px-4 py-3 rounded-inner bg-danger-soft text-danger border border-danger/30 text-sm flex items-start gap-2"
    >
      <CircleAlert class="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
      <span>{error}</span>
    </div>
  {:else if feedback}
    <div
      role="status"
      class="px-4 py-3 rounded-inner bg-success-soft text-ink border border-success/30 text-sm flex items-center gap-2"
    >
      <Check class="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
      <span>{feedback}</span>
    </div>
  {/if}

  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
    <div class="flex flex-col gap-2">
      <label for="settings-idle-sleep" class="text-sm font-medium text-ink">
        {store.t.settings.automation.idleSleepLabel}
      </label>
      <div class="flex items-center gap-2">
        <input
          id="settings-idle-sleep"
          type="number"
          inputmode="numeric"
          min={IDLE_SLEEP_MIN}
          max={IDLE_SLEEP_MAX}
          step={1}
          value={idleInput}
          oninput={(e) => handleIdleChange((e.currentTarget as HTMLInputElement).value)}
          aria-describedby="settings-idle-sleep-hint"
          class="h-10 w-32 px-3 font-mono tabular-nums"
        />
        <span class="text-xs text-ink-muted font-mono tabular-nums">
          {store.t.settings.automation.idleSleepRange}
        </span>
      </div>
      <p id="settings-idle-sleep-hint" class="text-xs text-ink-muted leading-relaxed">
        {describeIdleSleep(store.idleSleepMinutes, store.locale)}
      </p>
    </div>

    <div class="flex flex-col gap-2">
      <label for="settings-health-poll" class="text-sm font-medium text-ink">
        {store.t.settings.automation.healthPollLabel}
      </label>
      <div class="flex items-center gap-2">
        <input
          id="settings-health-poll"
          type="number"
          inputmode="numeric"
          min={HEALTH_POLL_MIN}
          max={HEALTH_POLL_MAX}
          step={1}
          value={pollInput}
          oninput={(e) => handlePollChange((e.currentTarget as HTMLInputElement).value)}
          aria-describedby="settings-health-poll-hint"
          class="h-10 w-32 px-3 font-mono tabular-nums"
        />
        <span class="text-xs text-ink-muted font-mono tabular-nums">
          {store.t.settings.automation.healthPollManualHint}
        </span>
      </div>
      <div
        role="group"
        aria-label={store.t.settings.automation.healthPollPresetsAria}
        class="flex flex-wrap items-center gap-2 pt-1"
      >
        {#each HEALTH_POLL_PRESETS as preset (preset)}
          {@const active = store.healthPollMinutes === preset}
          <button
            type="button"
            onclick={() => handleSelectPollPreset(preset)}
            aria-pressed={active}
            class={`px-3 h-8 rounded-control text-xs font-mono tabular-nums border tablyn-interactive whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-accent text-accent-ink border-accent'
                : 'bg-canvas text-ink-muted border-border hover:text-ink hover:border-border-strong'
            }`}
          >
            {preset === 0 ? store.t.common.manual : `${preset}m`}
          </button>
        {/each}
      </div>
      <p id="settings-health-poll-hint" class="text-xs text-ink-muted leading-relaxed">
        {describeHealthPoll(store.healthPollMinutes, store.locale)}
      </p>
    </div>
  </div>

  <div
    class="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
  >
    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-ink"
        >{store.t.settings.automation.hostAdapterTitle}</span
      >
      <span class="text-xs text-ink-muted">{store.t.settings.capture.runtimeLabel}</span>
    </div>
    <span
      class="px-3 h-8 inline-flex items-center rounded-control bg-canvas border border-border text-xs font-mono text-ink self-start sm:self-auto"
    >
      {store.runtimeMode === 'tauri'
        ? store.t.common.desktopRuntime
        : store.t.common.extensionRuntime}
    </span>
  </div>
</section>
