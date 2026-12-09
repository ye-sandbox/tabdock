import { describe, expect, it } from 'vitest';
import type { ServiceItem, VaultItemSummary } from '../src/core/types';
import {
  clampPasswordLength,
  DEFAULT_PASSWORD_OPTIONS,
  evaluatePasswordStrength,
  generateSecurePassword,
  getActiveCharacterPools,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  secureRandomInt,
} from '../src/ui/components/vault/passwordGenerator';
import {
  canAutofillService,
  DEFAULT_UNAVAILABLE_MESSAGE,
  deriveVaultSearchSeed,
  formatLockStatusLabel,
  formatProviderLabel,
  formatTotpFeedback,
  getDefaultUnavailableMessage,
  getPrimaryVaultUri,
  normalizeVaultStatus,
  requiresMasterPassword,
} from '../src/ui/components/vault/vaultModel';

const SYNTHETIC_EMBED_SERVICE: ServiceItem = {
  id: 'svc-grafana',
  groupId: 'grp-obs',
  name: 'Grafana',
  url: 'https://grafana.lan/d/overview',
  openMode: 'embed',
  pinned: true,
  sleepPolicy: 'never',
  createdAt: '2026-12-08T12:00:00.000Z',
  updatedAt: '2026-12-08T12:00:00.000Z',
};

const SYNTHETIC_TAB_SERVICE: ServiceItem = {
  id: 'svc-git',
  groupId: 'grp-code',
  name: 'Forgejo',
  url: 'https://git.lan/explore',
  openMode: 'tab',
  pinned: false,
  sleepPolicy: 'idle',
  createdAt: '2026-12-08T12:00:00.000Z',
  updatedAt: '2026-12-08T12:00:00.000Z',
};

const SYNTHETIC_ITEM: VaultItemSummary = {
  id: 'vault-1',
  name: 'Grafana Admin',
  username: 'ops-admin',
  uris: ['  ', 'https://grafana.lan/'],
  hasTotp: true,
};

describe('vaultModel and passwordGenerator', () => {
  it('normalizes vault status and detects master password requirement', () => {
    expect(normalizeVaultStatus(null)).toEqual({ provider: 'none', status: 'unavailable' });

    const unavailable = normalizeVaultStatus({
      provider: 'bw',
      status: 'unavailable',
      message: 'bw binary not found',
    });
    expect(unavailable.provider).toBe('none');
    expect(unavailable.status).toBe('unavailable');

    const bwLocked = normalizeVaultStatus({ provider: 'bw', status: 'locked' });
    expect(requiresMasterPassword(bwLocked)).toBe(true);

    const rbwLocked = normalizeVaultStatus({ provider: 'rbw', status: 'locked' });
    expect(requiresMasterPassword(rbwLocked)).toBe(false);

    expect(formatProviderLabel('bw')).toBe('bw');
    expect(formatProviderLabel('rbw')).toBe('rbw');
    expect(formatProviderLabel('none')).toBe('none');
    expect(formatLockStatusLabel('unlocked')).toBe('unlocked');
    expect(formatLockStatusLabel('locked')).toBe('locked');
    expect(formatLockStatusLabel('unavailable')).toBe('unavailable');
    expect(DEFAULT_UNAVAILABLE_MESSAGE).toContain('bw login');
  });

  it('derives search seed, autofill eligibility, primary URI, and TOTP feedback', () => {
    expect(deriveVaultSearchSeed(SYNTHETIC_EMBED_SERVICE)).toBe('grafana.lan');
    expect(deriveVaultSearchSeed({ name: 'Local Tool', url: 'not-valid' })).toBe('Local Tool');
    expect(deriveVaultSearchSeed(null)).toBe('');

    expect(canAutofillService(SYNTHETIC_EMBED_SERVICE)).toBe(true);
    expect(canAutofillService(SYNTHETIC_TAB_SERVICE)).toBe(false);
    expect(canAutofillService(null)).toBe(false);

    expect(getPrimaryVaultUri(SYNTHETIC_ITEM)).toBe('https://grafana.lan/');
    expect(formatTotpFeedback('Grafana Admin', { copied: true, expiresInSeconds: 19 })).toBe(
      'Copied TOTP code for Grafana Admin (expires in 19s).'
    );
    expect(formatTotpFeedback('Grafana Admin', { copied: true })).toBe(
      'Copied TOTP code for Grafana Admin.'
    );
    expect(getDefaultUnavailableMessage('pt-BR')).toContain('bw login');
    expect(formatProviderLabel('none', 'pt-BR')).toBe('nenhum');
    expect(formatLockStatusLabel('unlocked', 'pt-BR')).toBe('desbloqueado');
    expect(formatLockStatusLabel('locked', 'pt-BR')).toBe('bloqueado');
    expect(formatLockStatusLabel('unavailable', 'pt-BR')).toBe('indisponível');
    expect(
      formatTotpFeedback('Grafana Admin', { copied: true, expiresInSeconds: 19 }, 'pt-BR')
    ).toBe('Código TOTP copiado para Grafana Admin (expira em 19s).');
    expect(formatTotpFeedback('Grafana Admin', { copied: false }, 'pt-BR')).toBe(
      'Código TOTP pronto para Grafana Admin.'
    );
  });

  it('generates CSPRNG passwords satisfying charsets and rejection sampling', () => {
    const pw = generateSecurePassword(DEFAULT_PASSWORD_OPTIONS);
    expect(pw).toHaveLength(DEFAULT_PASSWORD_OPTIONS.length);
    expect(pw).toMatch(/[A-Z]/);
    expect(pw).toMatch(/[a-z]/);
    expect(pw).toMatch(/[0-9]/);

    const unambiguous = generateSecurePassword({
      length: 48,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: false,
      excludeAmbiguous: true,
    });
    expect(unambiguous).toHaveLength(48);
    expect(unambiguous).not.toMatch(/[0Oo1lI|]/);

    expect(clampPasswordLength(2)).toBe(PASSWORD_MIN_LENGTH);
    expect(clampPasswordLength(200)).toBe(PASSWORD_MAX_LENGTH);
    expect(
      getActiveCharacterPools({
        length: 16,
        uppercase: false,
        lowercase: false,
        digits: false,
        symbols: false,
        excludeAmbiguous: false,
      })
    ).toHaveLength(0);

    const sequence = [0xffff_ffff, 7];
    let idx = 0;
    const sampled = secureRandomInt(10, (buf) => {
      buf[0] = sequence[idx++] ?? 0;
    });
    expect(sampled).toBe(7);
    expect(idx).toBe(2);

    const weak = evaluatePasswordStrength({
      length: 8,
      uppercase: false,
      lowercase: false,
      digits: true,
      symbols: false,
      excludeAmbiguous: false,
    });
    expect(weak.label).toBe('Weak');
    expect(weak.tone).toBe('danger');

    const veryStrong = evaluatePasswordStrength(DEFAULT_PASSWORD_OPTIONS);
    expect(veryStrong.label).toBe('Very Strong');
    expect(veryStrong.tone).toBe('success');
  });
});
