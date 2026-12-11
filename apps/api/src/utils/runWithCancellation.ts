export const runWithCancellation = async <Result>(
  run: () => Promise<Result>,
  signal?: AbortSignal,
) => {
  if (!signal) return run();
  signal.throwIfAborted();

  const { promise: cancelled, reject } = Promise.withResolvers<never>();
  const cancel = () => reject(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });

  try {
    const operation = Promise.resolve().then(() => {
      signal.throwIfAborted();
      return run();
    });
    const result = await Promise.race([operation, cancelled]);
    signal.throwIfAborted();
    return result;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
};
