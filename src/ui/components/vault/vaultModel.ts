import type { TabDockLocale } from '../../../core/i18n';
import type {
  ServiceItem,
  VaultItemSummary,
  VaultLockStatus,
  VaultProvider,
  VaultStatus,
} from '../../../core/types';

export interface NormalizedVaultStatus {
  provider: VaultProvider;
  status: VaultLockStatus;
  message?: string;
}

export const DEFAULT_UNAVAILABLE_MESSAGE =
  'Install and sign in to the Bitwarden CLI (bw login) or rbw CLI (rbw register && rbw sync) on this machine, then refresh vault status.';

export function getDefaultUnavailableMessage(locale: TabDockLocale = 'en'): string {
  if (locale === 'pt-BR') {
    return 'Instale e autentique-se na CLI do Bitwarden (bw login) ou rbw CLI (rbw register && rbw sync) nesta máquina e atualize o status do cofre.';
  }
  return DEFAULT_UNAVAILABLE_MESSAGE;
}

export function normalizeVaultStatus(raw: VaultStatus | null): NormalizedVaultStatus {
  if (!raw) {
    return { provider: 'none', status: 'unavailable' };
  }
  return {
    provider: raw.status === 'unavailable' ? 'none' : raw.provider,
    status: raw.status,
    ...(raw.message ? { message: raw.message } : {}),
  };
}

export function deriveVaultSearchSeed(
  activeService: Pick<ServiceItem, 'name' | 'url'> | null
): string {
  if (!activeService) return '';
  const trimmedUrl = activeService.url.trim();
  if (trimmedUrl) {
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.hostname) {
        return parsed.hostname;
      }
    } catch {
      // Fall back to service name when URL cannot be parsed
    }
  }
  return activeService.name.trim();
}

export function canAutofillService(
  activeService: Pick<ServiceItem, 'id' | 'name' | 'openMode'> | null
): boolean {
  return Boolean(activeService && activeService.openMode === 'embed');
}

export function requiresMasterPassword(status: NormalizedVaultStatus): boolean {
  return status.status === 'locked' && status.provider === 'bw';
}

export function getPrimaryVaultUri(item: Pick<VaultItemSummary, 'uris'>): string {
  const first = item.uris.find((entry) => entry.trim().length > 0);
  return first ? first.trim() : '';
}

export function formatProviderLabel(provider: VaultProvider, locale: TabDockLocale = 'en'): string {
  if (provider === 'bw') return 'bw';
  if (provider === 'rbw') return 'rbw';
  return locale === 'pt-BR' ? 'nenhum' : 'none';
}

export function formatLockStatusLabel(
  status: VaultLockStatus,
  locale: TabDockLocale = 'en'
): string {
  if (locale === 'pt-BR') {
    if (status === 'unlocked') return 'desbloqueado';
    if (status === 'locked') return 'bloqueado';
    return 'indisponível';
  }
  if (status === 'unlocked') return 'unlocked';
  if (status === 'locked') return 'locked';
  return 'unavailable';
}

export function formatTotpFeedback(
  itemName: string,
  result: { copied?: boolean; expiresInSeconds?: number },
  locale: TabDockLocale = 'en'
): string {
  const copied = result.copied !== false;
  const seconds =
    typeof result.expiresInSeconds === 'number' && Number.isFinite(result.expiresInSeconds)
      ? Math.max(0, Math.round(result.expiresInSeconds))
      : null;
  if (locale === 'pt-BR') {
    const expiry = seconds !== null ? ` (expira em ${seconds}s)` : '';
    return copied
      ? `Código TOTP copiado para ${itemName}${expiry}.`
      : `Código TOTP pronto para ${itemName}${expiry}.`;
  }
  const expiry = seconds !== null ? ` (expires in ${seconds}s)` : '';
  return copied
    ? `Copied TOTP code for ${itemName}${expiry}.`
    : `TOTP code ready for ${itemName}${expiry}.`;
}
