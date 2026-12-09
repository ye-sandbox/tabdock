import { getTranslations, type TabDockLocale } from '../../core/i18n';
import type { OpenMode, ServiceHealthState, ServiceItem, SurfaceStatus } from '../../core/types';

export type CommandActionId =
  'add-service' | 'settings' | 'metrics' | 'vault' | 'sleep-unpinned' | 'check-health';

export type HealthTone = 'success' | 'warning' | 'danger' | 'subtle';

export const DEGRADED_LATENCY_THRESHOLD_MS = 600;

export interface PaletteServiceOption {
  kind: 'service';
  id: string;
  service: ServiceItem;
  host: string;
  surfaceStatus: SurfaceStatus;
  isLive: boolean;
  isExternal: boolean;
  isDown: boolean;
  healthLabel: string;
  healthTone: HealthTone;
  flatIndex: number;
}

export interface PaletteCommandOption {
  kind: 'command';
  id: string;
  actionId: CommandActionId;
  label: string;
  description: string;
  keywords: string;
  flatIndex: number;
}

export type PaletteOption = PaletteServiceOption | PaletteCommandOption;

export interface GroupedPaletteResults {
  services: PaletteServiceOption[];
  commands: PaletteCommandOption[];
  flat: PaletteOption[];
}

export interface BuildPaletteInput {
  services: ReadonlyArray<ServiceItem>;
  surfaceStatusById: Record<string, SurfaceStatus>;
  healthByServiceId: Record<string, ServiceHealthState>;
  hasVault: boolean;
  query: string;
  locale?: TabDockLocale;
}

export function formatServiceHost(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    return `${parsed.host}${path}`;
  } catch {
    return url;
  }
}

export function isHealthDegraded(health: ServiceHealthState | undefined): boolean {
  return (
    health?.status === 'reachable' &&
    typeof health.latencyMs === 'number' &&
    health.latencyMs > DEGRADED_LATENCY_THRESHOLD_MS
  );
}

export function formatHealthSummary(
  health: ServiceHealthState | undefined,
  surfaceStatus: SurfaceStatus,
  openMode: OpenMode,
  locale: TabDockLocale = 'en'
): { text: string; tone: HealthTone } {
  const isPt = locale === 'pt-BR';
  if (health?.status === 'unreachable') {
    return { text: isPt ? 'inacessível' : 'unreachable', tone: 'danger' };
  }
  if (health?.status === 'checking') {
    return { text: isPt ? 'verificando' : 'checking', tone: 'subtle' };
  }
  if (health?.status === 'reachable') {
    if (isHealthDegraded(health)) {
      const base = isPt ? 'degradado' : 'degraded';
      const text = typeof health.latencyMs === 'number' ? `${base} · ${health.latencyMs}ms` : base;
      return { text, tone: 'warning' };
    }
    const base = isPt ? 'saudável' : 'healthy';
    const text = typeof health.latencyMs === 'number' ? `${base} · ${health.latencyMs}ms` : base;
    return { text, tone: 'success' };
  }
  if (openMode === 'tab') {
    return { text: isPt ? 'aba do navegador' : 'browser tab', tone: 'subtle' };
  }
  return surfaceStatus === 'live'
    ? { text: isPt ? 'ativo' : 'live', tone: 'success' }
    : { text: isPt ? 'hibernando' : 'sleeping', tone: 'subtle' };
}

interface CommandTemplate {
  actionId: CommandActionId;
  label: string;
  description: string;
  keywords: string;
}

export function buildWorkspaceCommands(
  hasVault: boolean,
  locale: TabDockLocale = 'en'
): CommandTemplate[] {
  const t = getTranslations(locale).commandPalette.commands;
  const commands: CommandTemplate[] = [
    {
      actionId: 'add-service',
      label: t.addServiceLabel,
      description: t.addServiceDesc,
      keywords: 'new create register endpoint novo criar cadastrar servico',
    },
    {
      actionId: 'settings',
      label: t.settingsLabel,
      description: t.settingsDesc,
      keywords: 'preferences appearance config language idioma portugues ingles configuracoes',
    },
    {
      actionId: 'metrics',
      label: t.metricsLabel,
      description: t.metricsDesc,
      keywords: 'stats latency uptime telemetry metricas latencia saude',
    },
  ];

  if (hasVault) {
    commands.push({
      actionId: 'vault',
      label: t.vaultLabel,
      description: t.vaultDesc,
      keywords: 'bitwarden rbw password totp credentials cofre senha',
    });
  }

  commands.push(
    {
      actionId: 'sleep-unpinned',
      label: t.sleepUnpinnedLabel,
      description: t.sleepUnpinnedDesc,
      keywords: 'hibernate memory suspend hibernar dormir memoria',
    },
    {
      actionId: 'check-health',
      label: t.checkHealthLabel,
      description: t.checkHealthDesc,
      keywords: 'probe ping status refresh verificar saude testar',
    }
  );

  return commands;
}

export function buildGroupedPaletteResults({
  services,
  surfaceStatusById,
  healthByServiceId,
  hasVault,
  query,
  locale = 'en',
}: BuildPaletteInput): GroupedPaletteResults {
  const needle = query.trim().toLowerCase();

  const matchingServices = needle
    ? services.filter(
        (svc) => svc.name.toLowerCase().includes(needle) || svc.url.toLowerCase().includes(needle)
      )
    : services;

  const serviceOptions: PaletteServiceOption[] = matchingServices.map((svc, idx) => {
    const surfaceStatus: SurfaceStatus = surfaceStatusById[svc.id] ?? 'sleeping';
    const isExternal = svc.openMode === 'tab';
    const isLive = !isExternal && surfaceStatus === 'live';
    const health = healthByServiceId[svc.id];
    const summary = formatHealthSummary(health, surfaceStatus, svc.openMode, locale);

    return {
      kind: 'service',
      id: `svc:${svc.id}`,
      service: svc,
      host: formatServiceHost(svc.url),
      surfaceStatus,
      isLive,
      isExternal,
      isDown: health?.status === 'unreachable',
      healthLabel: summary.text,
      healthTone: summary.tone,
      flatIndex: idx,
    };
  });

  const allCommands = buildWorkspaceCommands(hasVault, locale);
  const matchingCommands = needle
    ? allCommands.filter(
        (cmd) =>
          cmd.label.toLowerCase().includes(needle) ||
          cmd.description.toLowerCase().includes(needle) ||
          cmd.keywords.toLowerCase().includes(needle)
      )
    : allCommands;

  const commandOffset = serviceOptions.length;
  const commandOptions: PaletteCommandOption[] = matchingCommands.map((cmd, idx) => ({
    kind: 'command',
    id: `cmd:${cmd.actionId}`,
    actionId: cmd.actionId,
    label: cmd.label,
    description: cmd.description,
    keywords: cmd.keywords,
    flatIndex: commandOffset + idx,
  }));

  return {
    services: serviceOptions,
    commands: commandOptions,
    flat: [...serviceOptions, ...commandOptions],
  };
}

export function clampSelectedIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  if (index < 0) return 0;
  if (index >= count) return count - 1;
  return index;
}

export function stepSelectedIndex(current: number, delta: 1 | -1, count: number): number {
  if (count <= 0) return 0;
  const clamped = clampSelectedIndex(current, count);
  return (clamped + delta + count) % count;
}

export function getOptionDomId(optionId: string): string {
  return `palette-opt-${optionId.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}
