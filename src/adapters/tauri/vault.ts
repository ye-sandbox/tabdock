import type { VaultAdapter } from '../../core/ports';
import type { VaultItemSummary, VaultStatus, VaultTotpResult } from '../../core/types';
import { defaultTauriInvoker, type TauriInvoker } from './ipc';

export class TauriVaultAdapter implements VaultAdapter {
  constructor(private readonly invoker: TauriInvoker = defaultTauriInvoker) {}

  async getStatus(): Promise<VaultStatus> {
    return this.invoker<VaultStatus>('vault_status');
  }

  async unlock(password: string): Promise<VaultStatus> {
    return this.invoker<VaultStatus>('vault_unlock', { password });
  }

  async lock(): Promise<VaultStatus> {
    return this.invoker<VaultStatus>('vault_lock');
  }

  async search(query: string, urlHint?: string): Promise<VaultItemSummary[]> {
    return this.invoker<VaultItemSummary[]>('vault_search', { query, urlHint });
  }

  async copyTotp(itemId: string): Promise<VaultTotpResult> {
    return this.invoker<VaultTotpResult>('vault_copy_totp', { itemId });
  }

  async autofillService(serviceId: string, itemId: string): Promise<void> {
    await this.invoker<void>('vault_autofill_service', { serviceId, itemId });
  }
}
