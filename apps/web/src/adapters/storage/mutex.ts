export function createKeyedMutex(): {
  runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T>;
  tailCount(): number;
} {
  const tails = new Map<string, Promise<void>>();

  async function runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = tails.get(key) ?? Promise.resolve();
    const chained = previous.then(() => current);
    tails.set(key, chained);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (tails.get(key) === chained) {
        tails.delete(key);
      }
    }
  }

  return {
    runExclusive,
    tailCount: () => tails.size,
  };
}
