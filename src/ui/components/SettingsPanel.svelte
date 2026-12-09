<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import SettingsAppearanceSection from './settings/SettingsAppearanceSection.svelte';
  import SettingsAutomationSection from './settings/SettingsAutomationSection.svelte';
  import SettingsBackupSection from './settings/SettingsBackupSection.svelte';
  import SettingsCaptureSection from './settings/SettingsCaptureSection.svelte';
  import SettingsLanguageSection from './settings/SettingsLanguageSection.svelte';

  const store = getTabDockStore();
</script>

<div class="flex-1 min-h-0 overflow-y-auto bg-canvas">
  <div class="w-full max-w-3xl mx-auto p-6 flex flex-col gap-6">
    <header class="flex items-start justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <h1 class="font-display text-xl font-semibold text-ink tracking-tight">
          {store.t.settings.title}
        </h1>
        <p class="text-sm text-ink-muted leading-relaxed">{store.t.settings.subtitle}</p>
      </div>
      <button
        type="button"
        onclick={() => store.setStageMode('surface')}
        aria-label={store.t.common.backToStageAria}
        class="inline-flex items-center gap-2 px-3 h-10 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.common.backToStage}</span>
      </button>
    </header>

    <SettingsLanguageSection />
    <SettingsAutomationSection />
    <SettingsAppearanceSection />
    {#if store.adapters.tabCapture}
      <SettingsCaptureSection />
    {/if}
    <SettingsBackupSection />
  </div>
</div>
