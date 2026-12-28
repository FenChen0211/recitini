export function createKeyedMutex(): {
  runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T>;
} {
  const tails = new Map<string, Promise<void>>();

  async function runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    tails.set(
      key,
      previous.then(() => current),
    );

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (tails.get(key) === current) {
        tails.delete(key);
      }
    }
  }

  return { runExclusive };
}
