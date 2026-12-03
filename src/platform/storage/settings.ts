import type { DrawingStore } from './drawingStore';
import type { StorageLog } from './log';

export const STEP_VIEW_MODES = ['sketchOnPhoto', 'sketchOnly', 'photoOnly'] as const;
export type StepViewMode = (typeof STEP_VIEW_MODES)[number];

/** The four R-PR-11 settings. */
export type Settings = {
  onboardingDone: boolean;
  /** An opaque paper id (reading R-3); `null` means no choice yet (the screens show the region default). */
  paperDefault: string | null;
  guidanceSeen: boolean;
  stepViewMode: StepViewMode;
};

export const DEFAULT_SETTINGS: Settings = {
  onboardingDone: false,
  paperDefault: null,
  guidanceSeen: false,
  stepViewMode: 'sketchOnPhoto',
};

export const PAPER_ID_MAX_LENGTH = 32;

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isMode = (v: unknown): v is StepViewMode =>
  typeof v === 'string' && (STEP_VIEW_MODES as readonly string[]).includes(v);
const isPaperId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= PAPER_ID_MAX_LENGTH;

const VALID: { [K in keyof Settings]: (v: unknown) => boolean } = {
  onboardingDone: isBool,
  paperDefault: isPaperId,
  guidanceSeen: isBool,
  stepViewMode: isMode,
};

const KEYS = Object.keys(VALID) as (keyof Settings)[];

/** Rows to settings. A missing row, bad JSON or a wrong type gives the default and a log code. */
export function decodeSettings(
  rows: readonly { key: string; value: string }[],
  log: StorageLog,
): Settings {
  const result: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (!(KEYS as string[]).includes(row.key)) continue; // for example dbCleanupPending
    const key = row.key as keyof Settings;
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value);
    } catch {
      log('SETTING_INVALID');
      continue;
    }
    if (VALID[key](parsed)) {
      (result as Record<string, unknown>)[key] = parsed;
    } else {
      log('SETTING_INVALID');
    }
  }
  return result;
}

export type SettingsPatch = Partial<Settings>;

export type SettingsStore = {
  load(): Promise<Settings>;
  /** Upserts every given key in one write. `paperDefault: null` deletes its row. */
  set(patch: SettingsPatch): Promise<void>;
};

export function createSettingsStore(store: DrawingStore, log: StorageLog): SettingsStore {
  return {
    async load() {
      const rows = await store.read((db) =>
        db.all<{ key: string; value: string }>('SELECT key, value FROM settings'),
      );
      return decodeSettings(rows, log);
    },

    async set(patch) {
      const entries = Object.entries(patch).filter(([, v]) => v !== undefined) as [
        keyof Settings,
        unknown,
      ][];
      for (const [key, value] of entries) {
        if (!KEYS.includes(key)) throw new Error('BAD_SETTING_KEY');
        if (!(key === 'paperDefault' && value === null) && !VALID[key](value)) {
          throw new Error('BAD_SETTING_VALUE');
        }
      }
      if (entries.length === 0) return;
      await store.write({
        transaction: async (tx) => {
          for (const [key, value] of entries) {
            if (value === null) {
              await tx.run('DELETE FROM settings WHERE key = ?', [key]);
            } else {
              await tx.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [
                key,
                JSON.stringify(value),
              ]);
            }
          }
          return { kind: 'applied', value: undefined };
        },
      });
    },
  };
}
