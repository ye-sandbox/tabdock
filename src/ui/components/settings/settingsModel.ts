import { getTranslations, type TabDockLocale } from '../../../core/i18n';
import { parseWorkspaceSnapshotJson } from '../../../core/rules';
import type { ServiceGroup, WorkspaceSnapshotV1 } from '../../../core/types';

export const IDLE_SLEEP_MIN = 0;
export const IDLE_SLEEP_MAX = 1440;

export const HEALTH_POLL_MIN = 0;
export const HEALTH_POLL_MAX = 1440;
export const HEALTH_POLL_PRESETS = [0, 1, 5, 15, 60] as const;

export const NEW_GROUP_OPTION = '__new__';

export type IntervalParseResult = { ok: true; value: number } | { ok: false; error: string };

export function parseIntervalMinutes(
  raw: string | number,
  min: number,
  max: number,
  label: string,
  locale: TabDockLocale = 'en'
): IntervalParseResult {
  const str = typeof raw === 'number' ? String(raw) : raw.trim();
  const t = getTranslations(locale).settings.automation;
  if (!str) {
    return {
      ok: false,
      error: t.intervalRequired(label, min, max),
    };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return {
      ok: false,
      error: t.intervalInteger(label),
    };
  }
  if (num < min || num > max) {
    return {
      ok: false,
      error: t.intervalRange(label, min, max),
    };
  }
  return { ok: true, value: num };
}

export function clampIntervalMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function describeIdleSleep(minutes: number, locale: TabDockLocale = 'en'): string {
  const t = getTranslations(locale).settings.automation;
  if (minutes <= 0) {
    return t.idleSleepDisabledDesc;
  }
  return t.idleSleepActiveDesc(minutes);
}

export function describeHealthPoll(minutes: number, locale: TabDockLocale = 'en'): string {
  const t = getTranslations(locale).settings.automation;
  if (minutes <= 0) {
    return t.healthPollManualDesc;
  }
  return t.healthPollActiveDesc(minutes);
}

export type CaptureTargetResult =
  | { ok: true; mode: 'existing'; groupId: string; groupName: string }
  | { ok: true; mode: 'new'; groupName: string }
  | { ok: false; error: string };

export function resolveCaptureTarget(
  targetGroupId: string,
  newGroupName: string,
  groups: ReadonlyArray<ServiceGroup>,
  locale: TabDockLocale = 'en'
): CaptureTargetResult {
  const t = getTranslations(locale).settings.capture;
  if (targetGroupId !== NEW_GROUP_OPTION) {
    const existing = groups.find((g) => g.id === targetGroupId);
    if (existing) {
      return { ok: true, mode: 'existing', groupId: existing.id, groupName: existing.name };
    }
    return {
      ok: false,
      error: t.targetGroupMissing,
    };
  }

  const trimmed = newGroupName.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: t.newGroupNameRequired,
    };
  }
  return { ok: true, mode: 'new', groupName: trimmed };
}

export type SnapshotValidationResult =
  | {
      ok: true;
      snapshot: WorkspaceSnapshotV1;
      groupsImported: number;
      servicesImported: number;
    }
  | { ok: false; error: string };

export function validateSnapshotJson(json: string): SnapshotValidationResult {
  try {
    const snapshot = parseWorkspaceSnapshotJson(json);
    return {
      ok: true,
      snapshot,
      groupsImported: snapshot.groups.length,
      servicesImported: snapshot.services.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid workspace snapshot JSON.',
    };
  }
}
