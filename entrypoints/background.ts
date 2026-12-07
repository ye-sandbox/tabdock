import { registerBackgroundSyncListeners } from '../src/adapters/extension/background-sync';

export default defineBackground(() => {
  registerBackgroundSyncListeners();
});
