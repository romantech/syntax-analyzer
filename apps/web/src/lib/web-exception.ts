const errorTypes = new Set([
  'AggregateError',
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
]);

// V8 uses "at fn (url:line:column)", WebKit and Firefox use "fn@url:line:column".
const asset =
  /(?:^|[ (@])(https?:\/\/[^/\s]+\/assets\/[\w-]+-[\w-]{8}\.js)(?:[?#]\S*)?:(\d{1,9}):(\d{1,9})\)?$/m;
const chunkId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

function stackFrames(stack: string) {
  // Only the build plugin's registered chunks can supply filenames or symbol set IDs.
  const { _posthogChunkIds } = window as Window & { _posthogChunkIds?: Record<string, string> };
  const chunks = new Map<string, string>();
  for (const [trace, id] of Object.entries(_posthogChunkIds ?? {})) {
    const filename = asset.exec(trace)?.[1];
    if (filename?.startsWith(`${location.origin}/`) && typeof id === 'string' && chunkId.test(id))
      chunks.set(filename, id);
  }

  const frames = [];
  for (const line of stack.split('\n', 50)) {
    const match = asset.exec(line);
    if (!match) continue;
    const [, filename, row, column] = match;
    const chunk_id = chunks.get(filename);
    if (!chunk_id) continue;
    frames.push({
      platform: 'web:javascript',
      function: '?', // Required by PostHog. Stack function names can contain user data.
      filename,
      chunk_id,
      lineno: Number(row),
      colno: Number(column),
      in_app: true,
    });
  }
  return frames.reverse();
}

export function exceptionProperties(error: unknown, handled: boolean) {
  const name = error instanceof Error ? error.name : undefined;
  const stack = error instanceof Error ? error.stack : undefined;
  const frames = typeof stack === 'string' ? stackFrames(stack) : [];
  return {
    $exception_level: 'error',
    $exception_list: [
      {
        type: name && errorTypes.has(name) ? name : 'Error',
        value: '[redacted]',
        mechanism: { type: 'generic', handled },
        stacktrace: frames.length ? { type: 'raw', frames } : undefined,
      },
    ],
  };
}
