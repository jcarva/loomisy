export type WriteQueue = {
  /**
   * Runs `job` after every earlier job has settled (FIFO, one at a time). A rejected job does not
   * stop the queue. A job must never await another `enqueue`: that would deadlock. A nested call
   * made synchronously while a job starts throws `QUEUE_REENTRANT` so the mistake shows up in
   * development. Nesting after an await is not detected.
   */
  enqueue<T>(job: () => Promise<T>): Promise<T>;
};

export function createWriteQueue(): WriteQueue {
  let tail: Promise<unknown> = Promise.resolve();
  let starting = false;

  return {
    enqueue<T>(job: () => Promise<T>): Promise<T> {
      if (starting) throw new Error('QUEUE_REENTRANT');
      const result = tail.then(() => {
        starting = true;
        try {
          return job();
        } finally {
          starting = false;
        }
      });
      tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
  };
}
