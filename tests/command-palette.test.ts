import { describe, expect, it } from 'vitest';
import type { ServiceHealthState, ServiceItem, SurfaceStatus } from '../src/core/types';
import {
  buildGroupedPaletteResults,
  buildWorkspaceCommands,
  clampSelectedIndex,
  formatHealthSummary,
  formatServiceHost,
  getOptionDomId,
  stepSelectedIndex,
} from '../src/ui/components/commandPaletteModel';

const SAMPLE_SERVICES: ServiceItem[] = [
  {
    id: 'svc-grafana',
    groupId: 'grp-obs',
    name: 'Grafana',
    url: 'https://grafana.lan/d/infra',
    openMode: 'embed',
    pinned: true,
    sleepPolicy: 'never',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
  {
    id: 'svc-portainer',
    groupId: 'grp-infra',
    name: 'Portainer',
    url: 'http://192.168.1.20:9000/',
    openMode: 'embed',
    pinned: false,
    sleepPolicy: 'idle',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
  {
    id: 'svc-proxmox',
    groupId: 'grp-infra',
    name: 'Proxmox VE',
    url: 'https://pve.homelab.internal:8006/',
    openMode: 'tab',
    pinned: false,
    sleepPolicy: 'idle',
    createdAt: '2026-12-08T12:00:00.000Z',
    updatedAt: '2026-12-08T12:00:00.000Z',
  },
];

const SAMPLE_SURFACE_STATUS: Record<string, SurfaceStatus> = {
  'svc-grafana': 'live',
  'svc-portainer': 'sleeping',
  'svc-proxmox': 'sleeping',
};

const SAMPLE_HEALTH: Record<string, ServiceHealthState> = {
  'svc-grafana': {
    status: 'reachable',
    latencyMs: 24,
    checkedAt: '2026-12-08T12:00:00.000Z',
  },
  'svc-portainer': {
    status: 'reachable',
    latencyMs: 750,
    checkedAt: '2026-12-08T12:00:00.000Z',
  },
  'svc-proxmox': {
    status: 'unreachable',
    checkedAt: '2026-12-08T12:00:00.000Z',
  },
};

describe('commandPaletteModel', () => {
  it('returns grouped services followed by workspace commands with contiguous flat indexes', () => {
    const withoutVault = buildGroupedPaletteResults({
      services: SAMPLE_SERVICES,
      surfaceStatusById: SAMPLE_SURFACE_STATUS,
      healthByServiceId: SAMPLE_HEALTH,
      hasVault: false,
      query: '',
    });

    expect(withoutVault.services).toHaveLength(3);
    expect(withoutVault.commands).toHaveLength(5);
    expect(withoutVault.flat).toHaveLength(8);
    expect(withoutVault.flat[0]?.kind).toBe('service');
    expect(withoutVault.flat[0]?.flatIndex).toBe(0);
    expect(withoutVault.commands[0]?.flatIndex).toBe(3);
    expect(withoutVault.commands.some((cmd) => cmd.actionId === 'vault')).toBe(false);
  });

  it('includes Vault command strictly when hasVault is true', () => {
    expect(buildWorkspaceCommands(false).map((c) => c.actionId)).toEqual([
      'add-service',
      'settings',
      'metrics',
      'sleep-unpinned',
      'check-health',
    ]);
    expect(buildWorkspaceCommands(true).map((c) => c.actionId)).toEqual([
      'add-service',
      'settings',
      'metrics',
      'vault',
      'sleep-unpinned',
      'check-health',
    ]);
  });

  it('filters services and commands case-insensitively', () => {
    const byName = buildGroupedPaletteResults({
      services: SAMPLE_SERVICES,
      surfaceStatusById: SAMPLE_SURFACE_STATUS,
      healthByServiceId: SAMPLE_HEALTH,
      hasVault: true,
      query: '  GRAF ',
    });
    expect(byName.services.map((s) => s.service.id)).toEqual(['svc-grafana']);
    expect(byName.commands).toHaveLength(0);

    const byUrl = buildGroupedPaletteResults({
      services: SAMPLE_SERVICES,
      surfaceStatusById: SAMPLE_SURFACE_STATUS,
      healthByServiceId: SAMPLE_HEALTH,
      hasVault: true,
      query: '192.168.1.20:9000',
    });
    expect(byUrl.services.map((s) => s.service.id)).toEqual(['svc-portainer']);

    const byCommand = buildGroupedPaletteResults({
      services: SAMPLE_SERVICES,
      surfaceStatusById: SAMPLE_SURFACE_STATUS,
      healthByServiceId: SAMPLE_HEALTH,
      hasVault: true,
      query: 'vault',
    });
    expect(byCommand.services).toHaveLength(0);
    expect(byCommand.commands.map((c) => c.actionId)).toEqual(['vault']);
    expect(byCommand.commands[0]?.flatIndex).toBe(0);
  });

  it('clamps and wraps selected index safely', () => {
    expect(clampSelectedIndex(5, 3)).toBe(2);
    expect(clampSelectedIndex(-2, 3)).toBe(0);
    expect(clampSelectedIndex(1, 0)).toBe(0);

    expect(stepSelectedIndex(0, 1, 4)).toBe(1);
    expect(stepSelectedIndex(3, 1, 4)).toBe(0);
    expect(stepSelectedIndex(0, -1, 4)).toBe(3);
    expect(stepSelectedIndex(2, -1, 4)).toBe(1);
    expect(stepSelectedIndex(0, -1, 0)).toBe(0);
  });

  it('formats service host, health summary, and deterministic ARIA IDs', () => {
    expect(formatServiceHost('https://grafana.lan/d/infra')).toBe('grafana.lan/d/infra');
    expect(formatServiceHost('http://192.168.1.20:9000/')).toBe('192.168.1.20:9000');

    expect(formatHealthSummary(SAMPLE_HEALTH['svc-grafana'], 'live', 'embed')).toEqual({
      text: 'healthy · 24ms',
      tone: 'success',
    });
    expect(formatHealthSummary(SAMPLE_HEALTH['svc-portainer'], 'sleeping', 'embed')).toEqual({
      text: 'degraded · 750ms',
      tone: 'warning',
    });
    expect(formatHealthSummary(SAMPLE_HEALTH['svc-proxmox'], 'sleeping', 'tab')).toEqual({
      text: 'unreachable',
      tone: 'danger',
    });
    expect(formatHealthSummary(undefined, 'live', 'embed')).toEqual({
      text: 'live',
      tone: 'success',
    });
    expect(formatHealthSummary(undefined, 'sleeping', 'embed')).toEqual({
      text: 'sleeping',
      tone: 'subtle',
    });
    expect(formatHealthSummary(undefined, 'sleeping', 'tab')).toEqual({
      text: 'browser tab',
      tone: 'subtle',
    });

    expect(formatHealthSummary(SAMPLE_HEALTH['svc-grafana'], 'live', 'embed', 'pt-BR')).toEqual({
      text: 'saudável · 24ms',
      tone: 'success',
    });
    expect(
      formatHealthSummary(SAMPLE_HEALTH['svc-portainer'], 'sleeping', 'embed', 'pt-BR')
    ).toEqual({
      text: 'degradado · 750ms',
      tone: 'warning',
    });
    expect(
      formatHealthSummary({ status: 'checking', checkedAt: '' }, 'live', 'embed', 'pt-BR')
    ).toEqual({
      text: 'verificando',
      tone: 'subtle',
    });
    expect(formatHealthSummary(SAMPLE_HEALTH['svc-proxmox'], 'sleeping', 'tab', 'pt-BR')).toEqual({
      text: 'inacessível',
      tone: 'danger',
    });
    expect(formatHealthSummary(undefined, 'live', 'embed', 'pt-BR')).toEqual({
      text: 'ativo',
      tone: 'success',
    });
    expect(formatHealthSummary(undefined, 'sleeping', 'embed', 'pt-BR')).toEqual({
      text: 'hibernando',
      tone: 'subtle',
    });
    expect(formatHealthSummary(undefined, 'sleeping', 'tab', 'pt-BR')).toEqual({
      text: 'aba do navegador',
      tone: 'subtle',
    });

    expect(getOptionDomId('svc:svc-grafana')).toBe('palette-opt-svc-svc-grafana');
    expect(getOptionDomId('cmd:add-service')).toBe('palette-opt-cmd-add-service');
  });
});
