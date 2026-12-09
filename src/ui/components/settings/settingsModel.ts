import type { TabDockLocale } from '../../../core/i18n';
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
  const isPt = locale === 'pt-BR';
  if (!str) {
    return {
      ok: false,
      error: isPt
        ? `${label} é obrigatório (${min}–${max} min).`
        : `${label} is required (${min}–${max} min).`,
    };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return {
      ok: false,
      error: isPt
        ? `${label} deve ser um número inteiro de minutos.`
        : `${label} must be a whole number of minutes.`,
    };
  }
  if (num < min || num > max) {
    return {
      ok: false,
      error: isPt
        ? `${label} deve estar entre ${min} e ${max} minutos.`
        : `${label} must be between ${min} and ${max} minutes.`,
    };
  }
  return { ok: true, value: num };
}

export function clampIntervalMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function describeIdleSleep(minutes: number, locale: TabDockLocale = 'en'): string {
  if (locale === 'pt-BR') {
    if (minutes <= 0) {
      return 'Hibernação automática desativada; superfícies incorporadas permanecem ativas até serem hibernadas manualmente.';
    }
    return `Superfícies incorporadas não fixadas hibernam após ${minutes} min de inatividade.`;
  }
  if (minutes <= 0) {
    return 'Auto-sleep disabled; embedded surfaces stay live until manually put to sleep.';
  }
  return `Unpinned embedded surfaces hibernate after ${minutes} min of inactivity.`;
}

export function describeHealthPoll(minutes: number, locale: TabDockLocale = 'en'): string {
  if (locale === 'pt-BR') {
    if (minutes <= 0) {
      return 'Apenas verificações manuais; execute testes pela barra lateral ou paleta de comandos.';
    }
    return `Verificações de saúde em segundo plano executam a cada ${minutes} min em todos os serviços.`;
  }
  if (minutes <= 0) {
    return 'Manual health checks only; run probes from the sidebar or command palette.';
  }
  return `Background health probes run every ${minutes} min across all configured services.`;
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
  const isPt = locale === 'pt-BR';
  if (targetGroupId !== NEW_GROUP_OPTION) {
    const existing = groups.find((g) => g.id === targetGroupId);
    if (existing) {
      return { ok: true, mode: 'existing', groupId: existing.id, groupName: existing.name };
    }
    return {
      ok: false,
      error: isPt
        ? 'O grupo de destino selecionado não existe mais.'
        : 'Selected target group no longer exists.',
    };
  }

  const trimmed = newGroupName.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: isPt
        ? 'Informe um nome para o novo grupo de captura.'
        : 'Enter a name for the new capture group.',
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
