import { describe, expect, it } from 'vitest';
import type { ServiceGroup, ServiceItem } from '../src/core/types';
import {
  createInitialFormValues,
  deriveSleepPolicy,
  validateServiceForm,
} from '../src/ui/components/serviceFormModel';

const SAMPLE_GROUPS: ServiceGroup[] = [
  { id: 'grp-obs', name: 'Observability', collapsed: false, order: 0 },
  { id: 'grp-infra', name: 'Infrastructure', collapsed: false, order: 1 },
];

const SAMPLE_SERVICE: ServiceItem = {
  id: 'svc-grafana',
  groupId: 'grp-obs',
  name: 'Grafana',
  url: 'https://grafana.lan/',
  openMode: 'embed',
  pinned: true,
  sleepPolicy: 'never',
  notes: 'Port 3000 via reverse proxy',
  createdAt: '2026-12-08T12:00:00.000Z',
  updatedAt: '2026-12-08T12:00:00.000Z',
};

describe('serviceFormModel', () => {
  it('hydrates defaults for add-service and preserves edit-service without mutating source', () => {
    const addValues = createInitialFormValues(null, SAMPLE_GROUPS, 'embed');
    expect(addValues).toEqual({
      name: '',
      url: '',
      groupId: 'grp-obs',
      openMode: 'embed',
      pinned: false,
      notes: '',
    });

    const snapshotBefore = { ...SAMPLE_SERVICE };
    const editValues = createInitialFormValues(SAMPLE_SERVICE, SAMPLE_GROUPS, 'tab');
    expect(editValues).toEqual({
      name: 'Grafana',
      url: 'https://grafana.lan/',
      groupId: 'grp-obs',
      openMode: 'embed',
      pinned: true,
      notes: 'Port 3000 via reverse proxy',
    });
    editValues.name = 'Mutated Locally';
    expect(SAMPLE_SERVICE).toEqual(snapshotBefore);

    expect(createInitialFormValues(null, [], 'embed').groupId).toBe('');
  });

  it('enforces required fields, URL normalization, no-groups edge case, and sleepPolicy', () => {
    const emptyName = validateServiceForm(
      {
        name: '   ',
        url: 'https://grafana.lan/',
        groupId: 'grp-obs',
        openMode: 'embed',
        pinned: false,
        notes: '',
      },
      SAMPLE_GROUPS
    );
    expect(emptyName.ok).toBe(false);
    if (!emptyName.ok) expect(emptyName.field).toBe('name');

    const badUrl = validateServiceForm(
      {
        name: 'Grafana',
        url: 'javascript:void(0)',
        groupId: 'grp-obs',
        openMode: 'embed',
        pinned: false,
        notes: '',
      },
      SAMPLE_GROUPS
    );
    expect(badUrl.ok).toBe(false);
    if (!badUrl.ok) expect(badUrl.field).toBe('url');

    const noGroups = validateServiceForm(
      {
        name: 'Grafana',
        url: 'https://grafana.lan/',
        groupId: '',
        openMode: 'embed',
        pinned: false,
        notes: '',
      },
      []
    );
    expect(noGroups.ok).toBe(false);
    if (!noGroups.ok) expect(noGroups.field).toBe('group');

    const valid = validateServiceForm(
      {
        name: '  Grafana  ',
        url: 'https://grafana.lan',
        groupId: 'grp-infra',
        openMode: 'tab',
        pinned: true,
        notes: '  SSO via Authentik  ',
      },
      SAMPLE_GROUPS
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.sleepPolicy).toBe('never');
      expect(valid.draft).toEqual({
        name: 'Grafana',
        url: 'https://grafana.lan/',
        groupId: 'grp-infra',
        openMode: 'tab',
        pinned: true,
        notes: 'SSO via Authentik',
      });
    }

    expect(deriveSleepPolicy(true)).toBe('never');
    expect(deriveSleepPolicy(false)).toBe('idle');
  });
});
