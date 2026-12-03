import type { StorageLog } from './log';
import type { Settings, SettingsPatch, SettingsStore, StepViewMode } from './settings';

export type SettingsState = {
  /** For `useSyncExternalStore`: the same object until a value changes. */
  getSnapshot(): Settings;
  subscribe(listener: () => void): () => void;
  /**
   * Awaited write (R-4): memory changes after the store accepted it. Rejects on a storage error.
   * The step-view mode is memory-first and goes through `setUiPreference` only.
   */
  set(patch: Omit<SettingsPatch, 'stepViewMode'>): Promise<void>;
  /**
   * R-PR-12: memory changes and listeners run at once, then the write is queued. A failed write
   * keeps the memory value, logs `SETTING_SAVE_FAILED` and never rejects.
   */
  setUiPreference(key: 'stepViewMode', value: StepViewMode): Promise<void>;
};

export function createSettingsState(
  initial: Settings,
  store: SettingsStore,
  log: StorageLog,
): SettingsState {
  let snapshot = initial;
  const listeners = new Set<() => void>();

  function apply(patch: SettingsPatch): void {
    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    const next = { ...snapshot, ...defined } as Settings;
    const changed = (Object.keys(next) as (keyof Settings)[]).some((k) => next[k] !== snapshot[k]);
    if (!changed) return;
    snapshot = next;
    for (const listener of [...listeners]) listener();
  }

  return {
    getSnapshot: () => snapshot,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async set(patch) {
      await store.set(patch);
      apply(patch);
    },

    async setUiPreference(key, value) {
      apply({ [key]: value });
      try {
        await store.set({ [key]: value });
      } catch {
        log('SETTING_SAVE_FAILED');
      }
    },
  };
}
