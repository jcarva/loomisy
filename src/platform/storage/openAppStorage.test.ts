import { StorageError } from './errors';
import { openAppStorage } from './openAppStorage';
import { openExpoSqliteDriver } from './expoSqliteDriver';

jest.mock('./expoSqliteDriver', () => ({ openExpoSqliteDriver: jest.fn() }));
jest.mock('./expoFilePort', () => ({
  createDocumentFilePort: jest.fn(() => ({})),
  createCacheFilePort: jest.fn(() => ({})),
}));
jest.mock('./migrations', () => ({ openDatabase: jest.fn().mockResolvedValue(undefined) }));

const open = openExpoSqliteDriver as jest.Mock;

describe('openAppStorage (mocked driver)', () => {
  it('wraps a driver-open failure as STORE_UNAVAILABLE / OPEN_FAILED', async () => {
    const cause = new Error('native open failed');
    open.mockRejectedValue(cause);
    const error = await openAppStorage().catch((e) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({ code: 'STORE_UNAVAILABLE', reason: 'OPEN_FAILED' });
    expect(error.cause).toBe(cause);
  });

  it('close waits for a queued write before closing the driver', async () => {
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    open.mockResolvedValue({
      exclusiveTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        await gate;
        order.push('write done');
        return fn({});
      },
      close: jest.fn(async () => void order.push('close')),
    });
    const app = await openAppStorage();
    const write = app.store.write({ transaction: async () => ({ kind: 'applied', value: 1 }) });
    const closed = app.close();
    await new Promise((r) => setImmediate(r));
    expect(order).toEqual([]);
    release();
    await Promise.all([write, closed]);
    expect(order).toEqual(['write done', 'close']);
  });
});
