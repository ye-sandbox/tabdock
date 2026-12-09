<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import ServiceFormControls from './ServiceFormControls.svelte';
  import {
    createInitialFormValues,
    validateServiceForm,
    type ServiceFormField,
    type ServiceFormValues,
  } from './serviceFormModel';

  const ERROR_ID = 'service-form-error';
  const URL_HINT_ID = 'service-url-hint';

  const store = getTabDockStore();
  const isEditing = $derived(store.stageMode === 'edit-service');
  const editingService = $derived(
    isEditing ? (store.services.find((s) => s.id === store.editingServiceId) ?? null) : null
  );

  let values = $state<ServiceFormValues>(
    createInitialFormValues(null, store.groups, store.defaultOpenMode)
  );
  let error = $state<{ field: ServiceFormField; message: string } | null>(null);
  let saving = $state(false);
  let lastHydrationKey = '';

  $effect(() => {
    const key = isEditing ? `edit:${editingService?.id ?? 'missing'}` : 'add';
    if (key !== lastHydrationKey) {
      lastHydrationKey = key;
      values = createInitialFormValues(editingService, store.groups, store.defaultOpenMode);
      error = null;
      saving = false;
    }
  });

  $effect(() => {
    if (!values.groupId && store.groups[0]) {
      values = { ...values, groupId: store.groups[0].id };
    }
  });

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
  }

  function updateField<K extends keyof ServiceFormValues>(
    field: K,
    nextValue: ServiceFormValues[K]
  ) {
    values = { ...values, [field]: nextValue };
    if (error) error = null;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (saving) return;

    const result = validateServiceForm(values, store.groups);
    if (!result.ok) {
      error = { field: result.field, message: result.message };
      return;
    }

    error = null;
    saving = true;
    try {
      if (isEditing && editingService) {
        await store.updateService(editingService.id, result.draft);
      } else {
        await store.addService(result.draft);
      }
    } catch (err) {
      error = {
        field: 'form',
        message: err instanceof Error ? err.message : store.t.serviceForm.unableToSave,
      };
    } finally {
      saving = false;
    }
  }

  const title = $derived(
    isEditing
      ? store.t.serviceForm.editTitle(editingService?.name ?? store.t.metrics.colService)
      : store.t.serviceForm.addTitle
  );
  const subtitle = $derived(
    isEditing ? store.t.serviceForm.editSubtitle : store.t.serviceForm.addSubtitle
  );
  const submitLabel = $derived(
    saving
      ? isEditing
        ? store.t.serviceForm.saving
        : store.t.serviceForm.adding
      : isEditing
        ? store.t.serviceForm.saveChanges
        : store.t.serviceForm.addService
  );
</script>

<div class="flex-1 min-h-0 overflow-y-auto bg-canvas px-4 py-6 sm:px-6 sm:py-8">
  <div class="w-full max-w-xl mx-auto flex flex-col gap-6">
    <header class="flex items-start justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <h1 class="font-display text-xl font-semibold text-ink tracking-tight">{title}</h1>
        <p class="text-sm text-ink-muted leading-relaxed">{subtitle}</p>
      </div>
      <button
        type="button"
        onclick={() => store.setStageMode('surface')}
        aria-label={store.t.serviceForm.cancelAria}
        class="inline-flex items-center gap-2 px-3 h-10 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap shrink-0 cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.common.backToStage}</span>
      </button>
    </header>

    <form
      onsubmit={handleSubmit}
      novalidate
      class="bg-surface border border-border rounded-card shadow-card p-6 space-y-4"
    >
      {#if error}
        <div
          id={ERROR_ID}
          role="alert"
          class="flex items-start gap-3 px-4 py-3 rounded-button bg-danger-soft border border-danger text-sm text-danger"
        >
          <CircleAlert class="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
          <span>{error.message}</span>
        </div>
      {/if}

      <div class="flex flex-col gap-2">
        <label for="service-name" class="text-sm font-medium text-ink">
          {store.t.serviceForm.nameLabel}
        </label>
        <input
          id="service-name"
          type="text"
          required
          {@attach focusOnMount}
          disabled={saving}
          value={values.name}
          oninput={(e) => updateField('name', (e.currentTarget as HTMLInputElement).value)}
          placeholder="Grafana"
          aria-invalid={error?.field === 'name' || undefined}
          aria-describedby={error?.field === 'name' ? ERROR_ID : undefined}
          class="h-10 w-full px-3"
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for="service-url" class="text-sm font-medium text-ink">
          {store.t.serviceForm.urlLabel}
        </label>
        <input
          id="service-url"
          type="url"
          required
          disabled={saving}
          value={values.url}
          oninput={(e) => updateField('url', (e.currentTarget as HTMLInputElement).value)}
          placeholder="https://grafana.lan/"
          aria-invalid={error?.field === 'url' || undefined}
          aria-describedby={error?.field === 'url' ? `${ERROR_ID} ${URL_HINT_ID}` : URL_HINT_ID}
          class="h-10 w-full px-3 font-mono"
        />
        <p id={URL_HINT_ID} class="text-xs text-ink-muted">
          {store.t.serviceForm.urlHintPrefix}
          <span class="font-mono">http://</span>
          {store.t.serviceForm.urlHintJoin}
          <span class="font-mono">https://</span>.
        </p>
      </div>

      <ServiceFormControls
        groups={store.groups}
        groupId={values.groupId}
        groupInvalid={error?.field === 'group'}
        errorId={ERROR_ID}
        openMode={values.openMode}
        pinned={values.pinned}
        disabled={saving}
        onGroupChange={(groupId) => updateField('groupId', groupId)}
        onCreateDefaultGroup={() => {
          void store.addGroup(store.t.serviceForm.defaultGroupName);
        }}
        onOpenModeChange={(mode) => updateField('openMode', mode)}
        onPinnedChange={(pinned) => updateField('pinned', pinned)}
      />

      <div class="flex flex-col gap-2">
        <label for="service-notes" class="text-sm font-medium text-ink">
          {store.t.serviceForm.notesLabel}
        </label>
        <textarea
          id="service-notes"
          rows={3}
          disabled={saving}
          value={values.notes}
          oninput={(e) => updateField('notes', (e.currentTarget as HTMLTextAreaElement).value)}
          placeholder={store.t.serviceForm.notesPlaceholder}
          class="w-full p-3 resize-y"
        ></textarea>
      </div>

      <div class="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <button
          type="button"
          disabled={saving}
          onclick={() => store.setStageMode('surface')}
          class="px-4 h-10 rounded-button bg-surface border border-border text-sm font-medium text-ink hover:bg-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {store.t.common.cancel}
        </button>
        <button
          type="submit"
          disabled={saving}
          aria-busy={saving || undefined}
          class="px-5 h-10 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  </div>
</div>
