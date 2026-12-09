import { describe, expect, it } from 'vitest';
import type { CapturedTabInfo } from '../src/core/ports';
import type { ServiceGroup } from '../src/core/types';
import {
  buildSaveTabDraft,
  collectClosableTabIds,
  extractTabHostname,
  formatCaptureFeedback,
  formatPopupSummary,
  formatSaveFeedback,
  resolveSelectedGroupId,
} from '../src/ui/components/popup/popupModel';

const SAMPLE_GROUPS: ServiceGroup[] = [
  { id: 'grp-obs', name: 'Observability', collapsed: false, order: 0 },
  { id: 'grp-infra', name: 'Infrastructure', collapsed: false, order: 1 },
];

const SAMPLE_TAB: CapturedTabInfo = {
  id: 42,
  title: 'Kubernetes Dashboard — Production Cluster',
  url: 'https://k8s.lan:8443/workloads',
};

describe('popupModel', () => {
  it('formats hostnames, summary counts, drafts, closable tab IDs, and feedback', () => {
    expect(extractTabHostname('https://k8s.lan:8443/workloads')).toBe('k8s.lan:8443');
    expect(extractTabHostname('https://grafana.lan/explore')).toBe('grafana.lan');
    expect(formatPopupSummary(8, 4)).toBe('8 services · 4 open tabs');
    expect(formatPopupSummary(1, 1)).toBe('1 service · 1 open tab');

    expect(resolveSelectedGroupId(SAMPLE_GROUPS, 'grp-infra')).toBe('grp-infra');
    expect(resolveSelectedGroupId(SAMPLE_GROUPS, 'grp-missing')).toBe('grp-obs');
    expect(resolveSelectedGroupId([], 'grp-obs')).toBe('');

    expect(buildSaveTabDraft(SAMPLE_TAB, 'grp-infra', 'embed')).toEqual({
      name: 'Kubernetes Dashboard — Production Cluster',
      url: 'https://k8s.lan:8443/workloads',
      groupId: 'grp-infra',
      openMode: 'embed',
      pinned: false,
    });

    const untitledDraft = buildSaveTabDraft(
      { title: '   ', url: 'https://netbox.lan/ipam' },
      'grp-obs',
      'tab'
    );
    expect(untitledDraft.name).toBe('netbox.lan');
    expect(untitledDraft.openMode).toBe('tab');

    expect(formatSaveFeedback('Grafana')).toBe('Saved "Grafana"');
    expect(formatCaptureFeedback(3, 'Infrastructure', 0)).toBe(
      'Captured 3 tabs into "Infrastructure"'
    );
    expect(formatCaptureFeedback(1, 'Observability', 1)).toBe(
      'Captured 1 tab into "Observability" (1 closed)'
    );
    expect(
      collectClosableTabIds([
        { id: 10, title: 'A', url: 'https://a.lan' },
        { title: 'B', url: 'https://b.lan' },
        { id: 12, title: 'C', url: 'https://c.lan' },
      ])
    ).toEqual([10, 12]);
  });
});
