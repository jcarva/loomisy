import * as fc from 'fast-check';

import { createDrawingStore } from '../../src/platform/storage/drawingStore';
import { createWriteQueue } from '../../src/platform/storage/writeQueue';
import { createTempEnv, openTempStorage, type TempEnv } from '../support/storage/tempStorage';

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise<void>((r) => setImmediate(r));

describe('write queue (T-3a, T-3d)', () => {
  it('does not start job 2 while job 1 is pending', async () => {
    const q = createWriteQueue();
    const events: string[] = [];
    const gate = deferred();
    const p1 = q.enqueue(async () => {
      events.push('start1');
      await gate.promise;
      events.push('end1');
    });
    const p2 = q.enqueue(async () => {
      events.push('start2');
      events.push('end2');
    });
    await flush();
    expect(events).toEqual(['start1']);
    gate.resolve();
    await Promise.all([p1, p2]);
    expect(events).toEqual(['start1', 'end1', 'start2', 'end2']);
  });

  it('keeps going after a rejected job', async () => {
    const q = createWriteQueue();
    const failed = q.enqueue(() => Promise.reject(new Error('x')));
    await expect(failed).rejects.toThrow('x');
    await expect(q.enqueue(async () => 7)).resolves.toBe(7);
  });

  it('throws QUEUE_REENTRANT for a synchronous nested enqueue', async () => {
    const q = createWriteQueue();
    const outcome = q.enqueue(async () => {
      q.enqueue(async () => 1);
    });
    await expect(outcome).rejects.toThrow('QUEUE_REENTRANT');
    await expect(q.enqueue(async () => 2)).resolves.toBe(2);
  });

  it('allows enqueue from outside while a job awaits', async () => {
    const q = createWriteQueue();
    const gate = deferred();
    const first = q.enqueue(() => gate.promise);
    await flush();
    const second = q.enqueue(async () => 'ok');
    gate.resolve();
    await first;
    await expect(second).resolves.toBe('ok');
  });
});

describe('write queue property (T-3b)', () => {
  it('alternates starts and ends, keeps FIFO order and survives failures', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ fail: fc.boolean(), rank: fc.nat(1000) }), {
          minLength: 1,
          maxLength: 12,
        }),
        async (specs) => {
          const q = createWriteQueue();
          const events: string[] = [];
          const gates = specs.map(() => deferred());
          const results = specs.map((spec, i) =>
            q
              .enqueue(async () => {
                events.push(`start${i}`);
                await gates[i].promise;
                events.push(`end${i}`);
                if (spec.fail) throw new Error('fail');
                return i;
              })
              .then(
                (v) => v,
                () => -1,
              ),
          );
          // Resolve the gates in a random order (by rank); each job only runs once reached.
          const order = specs.map((s, i) => [s.rank, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
          for (const [, i] of order) {
            await flush();
            gates[i].resolve();
          }
          const settled = await Promise.all(results);
          const expected = specs.flatMap((_, i) => [`start${i}`, `end${i}`]);
          expect(events).toEqual(expected);
          expect(settled).toEqual(specs.map((s, i) => (s.fail ? -1 : i)));
        },
      ),
      { numRuns: 50 },
    );
  });
});

describe('write queue with real SQLite (T-3c)', () => {
  let env: TempEnv;
  beforeEach(() => {
    env = createTempEnv();
  });
  afterEach(() => env.cleanup());

  it('two overlapping writes lose no update', async () => {
    const s = await openTempStorage(env, {
      migrations: [
        { version: 1, sql: ['CREATE TABLE counter (n INTEGER)', 'INSERT INTO counter VALUES (0)'] },
      ],
    });
    const store = createDrawingStore({
      driver: s.driver,
      files: s.files,
      queue: s.queue,
      log: () => undefined,
    });
    const gate = deferred();
    const bump = () =>
      store.write({
        transaction: async (tx) => {
          const row = await tx.get<{ n: number }>('SELECT n FROM counter');
          await gate.promise;
          await tx.run('UPDATE counter SET n = ?', [(row?.n ?? 0) + 1]);
          return { kind: 'applied', value: undefined };
        },
      });
    const a = bump();
    const b = bump();
    await flush();
    gate.resolve();
    await Promise.all([a, b]);
    expect(await s.rawDriver.get('SELECT n FROM counter')).toEqual({ n: 2 });
    await s.close();
  });
});
