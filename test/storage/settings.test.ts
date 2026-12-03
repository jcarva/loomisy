import * as fc from 'fast-check';

import { APP_MIGRATIONS } from '../../src/platform/storage/appMigrations';
import {
  DEFAULT_SETTINGS,
  STEP_VIEW_MODES,
  type Settings,
  type SettingsPatch,
} from '../../src/platform/storage/settings';
import { createSettingsState } from '../../src/platform/storage/settingsState';
import type { Fault } from '../support/storage/faults';
import {
  createTempEnv,
  openTempStorage,
  snapshotDb,
  type TempEnv,
  type TempStorage,
} from '../support/storage/tempStorage';

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const open = (faults?: Fault[]) => openTempStorage(env, { migrations: APP_MIGRATIONS, faults });

async function roundTrip(patch: SettingsPatch): Promise<Settings> {
  const first = await open();
  await first.settings.set(patch);
  await first.close();
  const second = await open();
  const loaded = await second.settings.load();
  await second.close();
  return loaded;
}

describe('settings round trip (T-6a)', () => {
  const cases: [string, SettingsPatch][] = [
    ['onboardingDone true', { onboardingDone: true }],
    ['onboardingDone false', { onboardingDone: false }],
    ['guidanceSeen true', { guidanceSeen: true }],
    ['guidanceSeen false', { guidanceSeen: false }],
    ['a paper id', { paperDefault: 'a4' }],
    ...STEP_VIEW_MODES.map((mode): [string, SettingsPatch] => [
      `stepViewMode ${mode}`,
      { stepViewMode: mode },
    ]),
  ];

  it.each(cases)('keeps %s across a reopen', async (_name, patch) => {
    expect(await roundTrip(patch)).toEqual({ ...DEFAULT_SETTINGS, ...patch });
  });

  it('null deletes the paperDefault row', async () => {
    const s = await open();
    await s.settings.set({ paperDefault: 'letter' });
    await s.settings.set({ paperDefault: null });
    expect(await s.rawDriver.all('SELECT key FROM settings')).toEqual([]);
    expect((await s.settings.load()).paperDefault).toBeNull();
    await s.close();
  });

  it('an empty database gives the defaults (T-6c)', async () => {
    const s = await open();
    expect(await s.settings.load()).toEqual({
      onboardingDone: false,
      paperDefault: null,
      guidanceSeen: false,
      stepViewMode: 'sketchOnPhoto',
    });
    await s.close();
  });

  it('the last value per key wins after a reopen (T-6b)', async () => {
    const patch = fc.record(
      {
        onboardingDone: fc.boolean(),
        guidanceSeen: fc.boolean(),
        stepViewMode: fc.constantFrom(...STEP_VIEW_MODES),
        paperDefault: fc.oneof(fc.constant(null), fc.string({ minLength: 1, maxLength: 32 })),
      },
      { requiredKeys: [] },
    );
    await fc.assert(
      fc.asyncProperty(fc.array(patch, { maxLength: 6 }), async (patches) => {
        const e = createTempEnv();
        try {
          const first = await openTempStorage(e, { migrations: APP_MIGRATIONS });
          const expected: Settings = { ...DEFAULT_SETTINGS };
          for (const p of patches) {
            await first.settings.set(p);
            Object.assign(expected, p);
          }
          await first.close();
          const second = await openTempStorage(e, { migrations: APP_MIGRATIONS });
          expect(await second.settings.load()).toEqual(expected);
          await second.close();
        } finally {
          e.cleanup();
        }
      }),
      { numRuns: 25 },
    );
  });
});

describe('settings decoding (T-6d)', () => {
  it('bad JSON, a wrong type or an unknown mode give the default and log SETTING_INVALID', async () => {
    const s = await open();
    const put = (k: string, v: string) =>
      s.rawDriver.run('INSERT INTO settings (key, value) VALUES (?, ?)', [k, v]);
    await put('onboardingDone', '{not json');
    await put('guidanceSeen', '"yes"');
    await put('stepViewMode', '"sideways"');
    await put('paperDefault', '42');
    await put('dbCleanupPending', 'true');
    expect(await s.settings.load()).toEqual(DEFAULT_SETTINGS);
    expect(s.logs).toEqual(Array(4).fill('SETTING_INVALID'));
    await s.close();
  });

  it('rejects an empty or over-long paper id on write', async () => {
    const s = await open();
    await expect(s.settings.set({ paperDefault: '' })).rejects.toThrow('BAD_SETTING_VALUE');
    await expect(s.settings.set({ paperDefault: 'x'.repeat(33) })).rejects.toThrow(
      'BAD_SETTING_VALUE',
    );
    await s.close();
  });
});

describe('settings write is one transaction (T-6e)', () => {
  it('a commit fault leaves both onboardingDone and paperDefault unchanged', async () => {
    const s = await open([{ op: 'commit', nth: 1, kind: 'noSpace' }]);
    await expect(
      s.settings.set({ onboardingDone: true, paperDefault: 'a4' }),
    ).rejects.toMatchObject({ code: 'STORAGE_FULL' });
    expect(await s.settings.load()).toEqual(DEFAULT_SETTINGS);
    await s.close();
  });

  it('one set call writes both keys together', async () => {
    const s = await open();
    await s.settings.set({ onboardingDone: true, paperDefault: 'a4' });
    expect(await s.settings.load()).toMatchObject({ onboardingDone: true, paperDefault: 'a4' });
    await s.close();
  });
});

describe('snapshotDb on the app schema (R1)', () => {
  it('orders the WITHOUT ROWID settings table and sees changes', async () => {
    const s = await open();
    const empty = await snapshotDb(s.rawDriver);
    await s.settings.set({ onboardingDone: true, guidanceSeen: true });
    const full = await snapshotDb(s.rawDriver);
    expect(full).not.toEqual(empty);
    expect(await snapshotDb(s.rawDriver)).toEqual(full);
    await s.close();
  });
});

describe('SettingsState (T-7, R-PR-12)', () => {
  async function withState(s: TempStorage) {
    return createSettingsState(await s.settings.load(), s.settings, (c) => void s.logs.push(c));
  }

  it('setUiPreference changes memory and notifies at once, before the write resolves', async () => {
    const s = await open();
    const state = await withState(s);
    const listener = jest.fn();
    state.subscribe(listener);
    const before = state.getSnapshot();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const blocker = s.queue.enqueue(() => gate);
    const done = state.setUiPreference('stepViewMode', 'photoOnly');
    expect(state.getSnapshot().stepViewMode).toBe('photoOnly');
    expect(state.getSnapshot()).not.toBe(before);
    expect(listener).toHaveBeenCalledTimes(1);
    // Queued behind the blocked job: nothing is stored yet.
    await new Promise((r) => setImmediate(r));
    expect((await s.settings.load()).stepViewMode).toBe('sketchOnPhoto');
    release();
    await blocker;
    await done;
    expect((await s.settings.load()).stepViewMode).toBe('photoOnly');
    expect(listener).toHaveBeenCalledTimes(1);
    await s.close();
  });

  it('keeps the memory value, logs SETTING_SAVE_FAILED and does not reject on a full disk', async () => {
    const s = await open([{ op: 'tx', nth: 1, kind: 'noSpace' }]);
    const state = await withState(s);
    await expect(state.setUiPreference('stepViewMode', 'sketchOnly')).resolves.toBeUndefined();
    expect(state.getSnapshot().stepViewMode).toBe('sketchOnly');
    expect(s.logs).toContain('SETTING_SAVE_FAILED');
    expect((await s.settings.load()).stepViewMode).toBe('sketchOnPhoto');
    await s.close();
  });

  it('two quick switches A then B store B', async () => {
    const s = await open();
    const state = await withState(s);
    const a = state.setUiPreference('stepViewMode', 'sketchOnly');
    const b = state.setUiPreference('stepViewMode', 'photoOnly');
    await Promise.all([a, b]);
    expect(state.getSnapshot().stepViewMode).toBe('photoOnly');
    expect((await s.settings.load()).stepViewMode).toBe('photoOnly');
    await s.close();
  });

  it('set (awaited) updates memory only after the store accepted it, and rejects on failure', async () => {
    const s = await open([{ op: 'commit', nth: 1, kind: 'noSpace' }]);
    const state = await withState(s);
    await expect(state.set({ guidanceSeen: true })).rejects.toMatchObject({ code: 'STORAGE_FULL' });
    expect(state.getSnapshot().guidanceSeen).toBe(false);
    await state.set({ guidanceSeen: true });
    expect(state.getSnapshot().guidanceSeen).toBe(true);
    await s.close();
  });

  it('set drops undefined entries, like the store does', async () => {
    const s = await open();
    const state = await withState(s);
    const listener = jest.fn();
    state.subscribe(listener);
    await state.set({ guidanceSeen: undefined });
    expect(state.getSnapshot().guidanceSeen).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    await state.set({ guidanceSeen: undefined, onboardingDone: true });
    expect(state.getSnapshot()).toMatchObject({ guidanceSeen: false, onboardingDone: true });
    await s.close();
  });

  it('set does not accept stepViewMode (memory-first only, R-4)', async () => {
    const s = await open();
    const state = await withState(s);
    // @ts-expect-error stepViewMode goes through setUiPreference only.
    const call = () => state.set({ stepViewMode: 'photoOnly' });
    expect(call).toBeInstanceOf(Function);
    await s.close();
  });

  it('does not notify when nothing changes and stops after unsubscribe', async () => {
    const s = await open();
    const state = await withState(s);
    const listener = jest.fn();
    const off = state.subscribe(listener);
    await state.set({ guidanceSeen: false });
    expect(listener).not.toHaveBeenCalled();
    off();
    await state.set({ guidanceSeen: true });
    expect(listener).not.toHaveBeenCalled();
    await s.close();
  });
});
