import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  getTranslations,
  normalizeLocale,
  TABDOCK_LOCALES,
} from '../src/core/i18n';
import {
  DEFAULT_THEME_STATE,
  normalizeThemeState,
  TABLYN_ACCENTS,
  TABLYN_FONTS,
  TABLYN_PALETTES,
  TABLYN_TEXT_SCALES,
} from '../src/core/theme';
import type { ServiceGroup, WorkspaceSnapshotV1 } from '../src/core/types';
import {
  clampIntervalMinutes,
  describeHealthPoll,
  describeIdleSleep,
  HEALTH_POLL_MAX,
  HEALTH_POLL_MIN,
  HEALTH_POLL_PRESETS,
  IDLE_SLEEP_MAX,
  IDLE_SLEEP_MIN,
  NEW_GROUP_OPTION,
  parseIntervalMinutes,
  resolveCaptureTarget,
  validateSnapshotJson,
} from '../src/ui/components/settings/settingsModel';

const SAMPLE_GROUPS: ServiceGroup[] = [
  { id: 'grp-obs', name: 'Observability', collapsed: false, order: 0 },
  { id: 'grp-infra', name: 'Infrastructure', collapsed: false, order: 1 },
];

describe('settingsModel, theme, and i18n', () => {
  it('enforces 0-1440 integer bounds for intervals', () => {
    expect(parseIntervalMinutes('0', IDLE_SLEEP_MIN, IDLE_SLEEP_MAX, 'Idle auto-sleep')).toEqual({
      ok: true,
      value: 0,
    });
    expect(parseIntervalMinutes('1440', IDLE_SLEEP_MIN, IDLE_SLEEP_MAX, 'Idle auto-sleep')).toEqual(
      {
        ok: true,
        value: 1440,
      }
    );
    expect(
      parseIntervalMinutes('15', HEALTH_POLL_MIN, HEALTH_POLL_MAX, 'Health poll interval')
    ).toEqual({
      ok: true,
      value: 15,
    });

    expect(parseIntervalMinutes('-5', 0, 1440, 'Idle auto-sleep').ok).toBe(false);
    expect(parseIntervalMinutes('1441', 0, 1440, 'Idle auto-sleep').ok).toBe(false);
    expect(parseIntervalMinutes('2.5', 0, 1440, 'Health poll interval').ok).toBe(false);
    expect(parseIntervalMinutes('   ', 0, 1440, 'Idle auto-sleep').ok).toBe(false);

    expect(clampIntervalMinutes(-10, 0, 1440)).toBe(0);
    expect(clampIntervalMinutes(2000, 0, 1440)).toBe(1440);
    expect([...HEALTH_POLL_PRESETS]).toEqual([0, 1, 5, 15, 60]);
    expect(describeIdleSleep(0)).toMatch(/disabled/i);
    expect(describeIdleSleep(30)).toMatch(/30 min/);
    expect(describeHealthPoll(0)).toMatch(/Manual/i);
    expect(describeHealthPoll(5)).toMatch(/every 5 min/);
  });

  it('resolves capture target for existing group, new group, and errors', () => {
    expect(resolveCaptureTarget('grp-infra', '', SAMPLE_GROUPS)).toEqual({
      ok: true,
      mode: 'existing',
      groupId: 'grp-infra',
      groupName: 'Infrastructure',
    });

    expect(resolveCaptureTarget(NEW_GROUP_OPTION, '  Captured Tabs  ', SAMPLE_GROUPS)).toEqual({
      ok: true,
      mode: 'new',
      groupName: 'Captured Tabs',
    });

    expect(resolveCaptureTarget(NEW_GROUP_OPTION, '   ', SAMPLE_GROUPS).ok).toBe(false);
    expect(resolveCaptureTarget('grp-missing', '', SAMPLE_GROUPS).ok).toBe(false);
  });

  it('validates WorkspaceSnapshotV1 JSON payloads cleanly', () => {
    const validSnapshot: WorkspaceSnapshotV1 = {
      version: 1,
      groups: SAMPLE_GROUPS,
      services: [
        {
          id: 'svc-1',
          groupId: 'grp-obs',
          name: 'Grafana',
          url: 'https://grafana.lan/',
          openMode: 'embed',
          pinned: true,
          sleepPolicy: 'never',
          createdAt: '2026-12-08T12:00:00.000Z',
          updatedAt: '2026-12-08T12:00:00.000Z',
        },
      ],
      activeServiceId: 'svc-1',
      idleSleepMinutes: 20,
      healthPollMinutes: 5,
      updatedAt: '2026-12-08T12:00:00.000Z',
    };

    const okRes = validateSnapshotJson(JSON.stringify(validSnapshot));
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.groupsImported).toBe(2);
      expect(okRes.servicesImported).toBe(1);
      expect(okRes.snapshot.idleSleepMinutes).toBe(20);
      expect(okRes.snapshot.healthPollMinutes).toBe(5);
    }

    expect(validateSnapshotJson('   ').ok).toBe(false);
    expect(validateSnapshotJson('{not-json').ok).toBe(false);
    expect(validateSnapshotJson(JSON.stringify({ version: 2, groups: [], services: [] })).ok).toBe(
      false
    );
  });

  it('exposes 18 palettes, 7 accents, legible font, 100/112/125 scales, and migrates legacy keys', () => {
    expect(TABLYN_PALETTES).toHaveLength(18);
    expect(TABLYN_PALETTES.find((p) => p.id === 'contrast')?.note).toBe('WCAG AAA');
    expect(TABLYN_PALETTES.some((p) => p.id === 'colorblind')).toBe(true);

    expect(TABLYN_ACCENTS.map((a) => a.id)).toEqual([
      'neutral',
      'blue',
      'emerald',
      'violet',
      'amber',
      'rose',
      'teal',
    ]);
    expect(TABLYN_FONTS.some((f) => f.id === 'legible')).toBe(true);
    expect(TABLYN_TEXT_SCALES.map((s) => s.id)).toEqual(['100', '112', '125']);

    expect(
      normalizeThemeState({
        scheme: 'system',
        palette: 'contrast',
        accent: 'cobalt',
        density: 'compact',
        solid: true,
        font: 'legible',
        textScale: 'lg',
        underline: true,
      })
    ).toEqual({
      scheme: 'system',
      palette: 'contrast',
      accent: 'blue',
      density: 'compact',
      solid: true,
      font: 'legible',
      textScale: '112',
      underline: true,
    });

    expect(
      normalizeThemeState({
        scheme: 'invalid',
        palette: 'unknown',
        accent: 'unknown',
        font: 'unknown',
        textScale: '999',
      })
    ).toEqual(DEFAULT_THEME_STATE);
  });

  it('exposes Portuguese and English locales and translates settings helpers', () => {
    expect(TABDOCK_LOCALES.map((option) => option.id)).toEqual(['pt-BR', 'en']);
    expect(normalizeLocale('pt')).toBe('pt-BR');
    expect(normalizeLocale('pt-BR')).toBe('pt-BR');
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('fr-FR')).toBe(DEFAULT_LOCALE);

    const pt = getTranslations('pt-BR');
    const en = getTranslations('en');
    expect(pt.settings.language.heading).toBe('Idioma');
    expect(en.settings.language.heading).toBe('Language');
    expect(pt.settings.title).toBe('Configurações do Workspace');
    expect(pt.metrics.title).toBe('Métricas e Telemetria');
    expect(pt.vault.title).toBe('Credenciais do Cofre');
    expect(pt.popup.openWorkspace).toBe('Abrir Workspace');
    expect(pt.stage.nativeWebViewActiveTitle('Grafana')).toBe('WebView nativa ativa para Grafana');
    expect(en.stage.nativeWebViewActiveTitle('Grafana')).toBe('Native WebView active for Grafana');

    expect(describeIdleSleep(0, 'pt-BR')).toMatch(/desativada/i);
    expect(describeHealthPoll(5, 'pt-BR')).toMatch(/a cada 5 min/);
    expect(parseIntervalMinutes('', 0, 1440, 'Hibernação', 'pt-BR')).toEqual({
      ok: false,
      error: 'Hibernação é obrigatório (0–1440 min).',
    });
    expect(parseIntervalMinutes('1.5', 0, 1440, 'Hibernação', 'pt-BR')).toEqual({
      ok: false,
      error: 'Hibernação deve ser um número inteiro de minutos.',
    });
    expect(parseIntervalMinutes('2000', 0, 1440, 'Hibernação', 'pt-BR')).toEqual({
      ok: false,
      error: 'Hibernação deve estar entre 0 e 1440 minutos.',
    });
    expect(resolveCaptureTarget(NEW_GROUP_OPTION, '   ', SAMPLE_GROUPS, 'pt-BR')).toEqual({
      ok: false,
      error: 'Informe um nome para o novo grupo de captura.',
    });
    expect(resolveCaptureTarget('grp-missing', '', SAMPLE_GROUPS, 'pt-BR')).toEqual({
      ok: false,
      error: 'O grupo de destino selecionado não existe mais.',
    });
  });
});
