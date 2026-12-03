import type { FilePort } from '../../../src/platform/storage/filePort';
import type { SqlDriver, SqlStatements } from '../../../src/platform/storage/sqlDriver';

// Fault and crash points for tests (plan section 10). One controller wraps a SqlDriver and a
// FilePort and counts operations. A fault is { op, nth, kind }: the nth call (1-based) of `op`.
// After a `crash` every later call is refused, like a dead process; a test then "restarts" by
// opening a fresh storage on the same database file and folder.

export type FaultOp = 'write' | 'move' | 'remove' | 'tx' | 'stmt' | 'commit';
export type FaultKind = 'noSpace' | 'crash' | 'partialCrash';
export type Fault = { op: FaultOp; nth: number; kind: FaultKind };

export class SimulatedCrash extends Error {
  constructor() {
    super('SIMULATED_CRASH');
    this.name = 'SimulatedCrash';
  }
}

const fsFull = () =>
  Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
const sqliteFull = () =>
  Object.assign(new Error('database or disk is full'), {
    errcode: 13,
    errstr: 'database or disk is full',
  });

export type FaultController = {
  readonly crashed: boolean;
  /** Calls seen so far per op (a dry run uses this to enumerate crash points). */
  readonly counts: Readonly<Record<FaultOp, number>>;
  wrapDriver(driver: SqlDriver): SqlDriver;
  wrapPort(port: FilePort): FilePort;
};

export function createFaultController(faults: readonly Fault[] = []): FaultController {
  let dead = false;
  const counts: Record<FaultOp, number> = {
    write: 0,
    move: 0,
    remove: 0,
    tx: 0,
    stmt: 0,
    commit: 0,
  };

  function guard(): void {
    if (dead) throw new SimulatedCrash();
  }

  /** Counts the call and returns the fault planned for it, if any. */
  function hit(op: FaultOp): Fault | undefined {
    guard();
    counts[op] += 1;
    return faults.find((f) => f.op === op && f.nth === counts[op]);
  }

  function crash(): never {
    dead = true;
    throw new SimulatedCrash();
  }

  function sqlFault(fault: Fault | undefined): void {
    if (!fault) return;
    if (fault.kind === 'noSpace') throw sqliteFull();
    crash();
  }

  function wrapStatements(inner: SqlStatements, counted: boolean): SqlStatements {
    const before = () => (counted ? sqlFault(hit('stmt')) : guard());
    return {
      exec: async (sql) => {
        before();
        return inner.exec(sql);
      },
      run: async (sql, params) => {
        before();
        return inner.run(sql, params);
      },
      get: async (sql, params) => {
        before();
        return inner.get(sql, params);
      },
      all: async (sql, params) => {
        before();
        return inner.all(sql, params);
      },
    };
  }

  return {
    get crashed() {
      return dead;
    },
    get counts() {
      return { ...counts };
    },

    wrapDriver(driver) {
      return {
        ...wrapStatements(driver, false),
        async exclusiveTransaction(fn) {
          sqlFault(hit('tx'));
          return driver.exclusiveTransaction(async (tx) => {
            const result = await fn(wrapStatements(tx, true));
            // Fails before COMMIT: the inner driver rolls back, as a failed commit does.
            sqlFault(hit('commit'));
            return result;
          });
        },
        close: () => driver.close(),
      };
    },

    wrapPort(port) {
      return {
        async write(rel, bytes) {
          const fault = hit('write');
          if (fault?.kind === 'noSpace') throw fsFull();
          if (fault?.kind === 'partialCrash') {
            await port.write(rel, bytes.slice(0, Math.floor(bytes.length / 2)));
            crash();
          }
          if (fault) crash();
          return port.write(rel, bytes);
        },
        async move(from, to) {
          const fault = hit('move');
          if (fault?.kind === 'noSpace') throw fsFull();
          if (fault) crash();
          return port.move(from, to);
        },
        async remove(rel) {
          const fault = hit('remove');
          if (fault?.kind === 'noSpace') throw fsFull();
          if (fault) crash();
          return port.remove(rel);
        },
        exists: async (rel) => (guard(), port.exists(rel)),
        read: async (rel) => (guard(), port.read(rel)),
        list: async (rel) => (guard(), port.list(rel)),
        ensureDir: async (rel) => (guard(), port.ensureDir(rel)),
      };
    },
  };
}
