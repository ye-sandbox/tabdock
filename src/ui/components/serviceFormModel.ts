import { normalizeServiceUrl } from '../../core/rules';
import type {
  OpenMode,
  ServiceDraft,
  ServiceGroup,
  ServiceItem,
  SleepPolicy,
} from '../../core/types';

export interface ServiceFormValues {
  name: string;
  url: string;
  groupId: string;
  openMode: OpenMode;
  pinned: boolean;
  notes: string;
}

export type ServiceFormField = 'name' | 'url' | 'group' | 'form';

export type ServiceFormValidationResult =
  | { ok: true; draft: ServiceDraft; sleepPolicy: SleepPolicy }
  | { ok: false; field: ServiceFormField; message: string };

export function deriveSleepPolicy(pinned: boolean): SleepPolicy {
  return pinned ? 'never' : 'idle';
}

export function createInitialFormValues(
  editingService: ServiceItem | null,
  groups: ReadonlyArray<ServiceGroup>,
  defaultOpenMode: OpenMode
): ServiceFormValues {
  if (editingService) {
    return {
      name: editingService.name,
      url: editingService.url,
      groupId: editingService.groupId || groups[0]?.id || '',
      openMode: editingService.openMode,
      pinned: editingService.pinned,
      notes: editingService.notes ?? '',
    };
  }

  return {
    name: '',
    url: '',
    groupId: groups[0]?.id ?? '',
    openMode: defaultOpenMode,
    pinned: false,
    notes: '',
  };
}

export function validateServiceForm(
  values: ServiceFormValues,
  groups: ReadonlyArray<ServiceGroup>
): ServiceFormValidationResult {
  const trimmedName = values.name.trim();
  if (!trimmedName) {
    return { ok: false, field: 'name', message: 'Enter a service name.' };
  }

  let normalizedUrl: string;
  try {
    normalizedUrl = normalizeServiceUrl(values.url);
  } catch (err) {
    return {
      ok: false,
      field: 'url',
      message:
        err instanceof Error
          ? err.message
          : 'Enter a valid HTTP or HTTPS URL (e.g. https://grafana.lan/).',
    };
  }

  const matchedGroup = groups.find((group) => group.id === values.groupId);
  const targetGroupId = matchedGroup?.id ?? groups[0]?.id ?? '';
  if (!targetGroupId) {
    return {
      ok: false,
      field: 'group',
      message: 'Create a group before adding a service.',
    };
  }

  const trimmedNotes = values.notes.trim();

  return {
    ok: true,
    sleepPolicy: deriveSleepPolicy(values.pinned),
    draft: {
      name: trimmedName,
      url: normalizedUrl,
      groupId: targetGroupId,
      openMode: values.openMode,
      pinned: values.pinned,
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    },
  };
}
