import {
  DEFAULT_AUTO_WAKE_ON_SELECT,
  DEFAULT_HEALTH_POLL_MINUTES,
  DEFAULT_IDLE_SLEEP_MINUTES,
  DEFAULT_OPEN_MODE,
  type OpenMode,
  type ServiceGroup,
  type ServiceItem,
  type SleepPolicy,
  type WorkspaceSnapshotV1,
} from './types';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

export const DNR_RULE_ID_START = 1000;
export const DNR_RULE_ID_MAX = 4999;

export const STRIPPED_FRAME_HEADERS = [
  'x-frame-options',
  'content-security-policy',
  'content-security-policy-report-only',
] as const;

export function normalizeServiceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Service URL cannot be empty.');
  }

  const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;

  const parsed = new URL(withProtocol);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Use http:// or https://.`);
  }

  return parsed.toString();
}

export function extractUniqueOrigins(urls: string[]): string[] {
  const origins = new Set<string>();
  for (const raw of urls) {
    try {
      const parsed = new URL(normalizeServiceUrl(raw));
      origins.add(parsed.origin);
    } catch {
      // Ignore malformed entries when computing frame rules
    }
  }
  return Array.from(origins).sort();
}

export function buildOriginPermissionPattern(rawUrl: string): string | null {
  try {
    const parsed = new URL(normalizeServiceUrl(rawUrl));
    return `${parsed.origin}/*`;
  } catch {
    return null;
  }
}

export function extractOriginPermissionPatterns(urls: string[]): string[] {
  return extractUniqueOrigins(urls).map((origin) => `${origin}/*`);
}

export function isFrameBlockingHeader(name: string, value = ''): boolean {
  const normalizedName = name.trim().toLowerCase();
  if (normalizedName === 'x-frame-options') {
    return value.trim().length > 0;
  }
  if (
    normalizedName === 'content-security-policy' ||
    normalizedName === 'content-security-policy-report-only'
  ) {
    return /\bframe-ancestors\b/i.test(value);
  }
  return false;
}

export interface DnrHeaderRuleSpec {
  id: number;
  originPrefix: string;
}

export function buildFrameRuleSpecs(
  urls: string[],
  startId = DNR_RULE_ID_START,
  maxId = DNR_RULE_ID_MAX
): DnrHeaderRuleSpec[] {
  const capacity = maxId - startId + 1;
  if (capacity <= 0) {
    return [];
  }

  return extractUniqueOrigins(urls)
    .slice(0, capacity)
    .map((origin, idx) => ({
      id: startId + idx,
      originPrefix: `${origin}/`,
    }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseGroupEntry(entry: unknown, index: number): ServiceGroup {
  if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()) {
    throw new Error(`Invalid backup: group at index ${index} is missing a valid "id".`);
  }
  if (typeof entry.name !== 'string' || !entry.name.trim()) {
    throw new Error(`Invalid backup: group "${entry.id}" is missing a valid "name".`);
  }
  return {
    id: entry.id.trim(),
    name: entry.name.trim(),
    collapsed: typeof entry.collapsed === 'boolean' ? entry.collapsed : false,
    order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : index,
  };
}

function parseServiceEntry(entry: unknown, index: number): ServiceItem {
  if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()) {
    throw new Error(`Invalid backup: service at index ${index} is missing a valid "id".`);
  }
  if (typeof entry.groupId !== 'string' || !entry.groupId.trim()) {
    throw new Error(`Invalid backup: service "${entry.id}" is missing a valid "groupId".`);
  }
  if (typeof entry.name !== 'string' || !entry.name.trim()) {
    throw new Error(`Invalid backup: service "${entry.id}" is missing a valid "name".`);
  }
  if (typeof entry.url !== 'string') {
    throw new Error(`Invalid backup: service "${entry.name}" is missing a valid "url".`);
  }

  const normalizedUrl = normalizeServiceUrl(entry.url);
  const openMode: OpenMode =
    entry.openMode === undefined
      ? 'embed'
      : entry.openMode === 'embed' || entry.openMode === 'tab'
        ? entry.openMode
        : (() => {
            throw new Error(`Invalid backup: service "${entry.name}" has unsupported openMode.`);
          })();

  const pinned = typeof entry.pinned === 'boolean' ? entry.pinned : false;
  const sleepPolicy: SleepPolicy =
    entry.sleepPolicy === 'never' || entry.sleepPolicy === 'idle'
      ? entry.sleepPolicy
      : pinned
        ? 'never'
        : 'idle';
  const now = new Date().toISOString();
  const notes =
    typeof entry.notes === 'string' && entry.notes.trim() ? entry.notes.trim() : undefined;

  return {
    id: entry.id.trim(),
    groupId: entry.groupId.trim(),
    name: entry.name.trim(),
    url: normalizedUrl,
    pinned,
    openMode,
    sleepPolicy,
    ...(notes ? { notes } : {}),
    createdAt: typeof entry.createdAt === 'string' && entry.createdAt ? entry.createdAt : now,
    updatedAt: typeof entry.updatedAt === 'string' && entry.updatedAt ? entry.updatedAt : now,
  };
}

export function parseWorkspaceSnapshotJson(raw: string): WorkspaceSnapshotV1 {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Backup JSON cannot be empty.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid JSON syntax. Please check the file or pasted text.');
  }

  if (!isRecord(parsed) || parsed.version !== 1) {
    throw new Error('Unsupported backup format. Expected WorkspaceSnapshotV1 (version: 1).');
  }

  if (!Array.isArray(parsed.groups) || parsed.groups.length === 0) {
    throw new Error('Invalid backup: "groups" must be a non-empty array.');
  }
  if (!Array.isArray(parsed.services)) {
    throw new Error('Invalid backup: "services" must be an array.');
  }

  const groups = parsed.groups.map((entry, idx) => parseGroupEntry(entry, idx));
  const services = parsed.services.map((entry, idx) => parseServiceEntry(entry, idx));

  const settings = isRecord(parsed.settings) ? parsed.settings : undefined;

  const rawIdleSleep =
    parsed.idleSleepMinutes !== undefined ? parsed.idleSleepMinutes : settings?.idleSleepMinutes;
  const idleSleepMinutes =
    rawIdleSleep === undefined
      ? DEFAULT_IDLE_SLEEP_MINUTES
      : typeof rawIdleSleep === 'number' && Number.isFinite(rawIdleSleep) && rawIdleSleep >= 0
        ? Math.floor(rawIdleSleep)
        : (() => {
            throw new Error('Invalid backup: "idleSleepMinutes" must be a non-negative number.');
          })();

  const rawHealthPoll =
    parsed.healthPollMinutes !== undefined ? parsed.healthPollMinutes : settings?.healthPollMinutes;
  const healthPollMinutes =
    rawHealthPoll === undefined
      ? DEFAULT_HEALTH_POLL_MINUTES
      : typeof rawHealthPoll === 'number' && Number.isFinite(rawHealthPoll) && rawHealthPoll >= 0
        ? Math.floor(rawHealthPoll)
        : (() => {
            throw new Error('Invalid backup: "healthPollMinutes" must be a non-negative number.');
          })();

  const rawDefaultOpenMode =
    parsed.defaultOpenMode !== undefined ? parsed.defaultOpenMode : settings?.defaultOpenMode;
  const defaultOpenMode: OpenMode = rawDefaultOpenMode === 'tab' ? 'tab' : DEFAULT_OPEN_MODE;

  const rawAutoWake =
    parsed.autoWakeOnSelect !== undefined ? parsed.autoWakeOnSelect : settings?.autoWakeOnSelect;
  const autoWakeOnSelect =
    typeof rawAutoWake === 'boolean' ? rawAutoWake : DEFAULT_AUTO_WAKE_ON_SELECT;

  const rawActiveId = parsed.activeServiceId;
  if (rawActiveId !== undefined && rawActiveId !== null && typeof rawActiveId !== 'string') {
    throw new Error('Invalid backup: "activeServiceId" must be a string or null.');
  }
  const activeServiceId =
    typeof rawActiveId === 'string' && services.some((s) => s.id === rawActiveId)
      ? rawActiveId
      : null;

  return {
    version: 1,
    groups,
    services,
    activeServiceId,
    idleSleepMinutes,
    healthPollMinutes,
    defaultOpenMode,
    autoWakeOnSelect,
    updatedAt:
      typeof parsed.updatedAt === 'string' && parsed.updatedAt
        ? parsed.updatedAt
        : typeof parsed.exportedAt === 'string' && parsed.exportedAt
          ? parsed.exportedAt
          : new Date().toISOString(),
  };
}
