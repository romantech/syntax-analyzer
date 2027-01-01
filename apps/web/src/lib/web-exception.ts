const errorTypes = new Set([
  'AggregateError',
  'DOMException',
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
const assetUrl = /^(https?:\/\/[^/\s]+\/assets\/[\w-]+-[\w-]{8}\.js)(?:[?#].*)?$/;
const chunkId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const RESIZE_OBSERVER_LOOP = /^ResizeObserver loop\b/i;
const SCRIPT_ERROR = /^Script error\.?$/i;
const EXTENSION_URL_PREFIXES = [
  'chrome-extension://',
  'moz-extension://',
  'safari-extension:',
  'safari-web-extension:',
  'webkit-masked-url:',
  'user-script:',
];
const INJECTED_SCRIPT_GLOBALS = ['__gCrWeb', '__firefox__'];

export type ExceptionMechanism = 'onerror' | 'onunhandledrejection' | 'react' | 'generic';

export interface ExceptionLocation {
  filename?: string;
  lineno?: number;
  colno?: number;
}

export interface ExceptionInput {
  error: unknown;
  handled: boolean;
  mechanism?: ExceptionMechanism;
  message?: string;
  location?: ExceptionLocation;
}

export interface ExceptionContext {
  origin?: string;
  chunkIds?: Record<string, string>;
}

function isDOMException(value: unknown): value is DOMException {
  return (
    (typeof DOMException !== 'undefined' && value instanceof DOMException) ||
    Object.prototype.toString.call(value) === '[object DOMException]'
  );
}

function isErrorObject(value: unknown): value is Error {
  return value instanceof Error || isDOMException(value);
}

function exceptionType(error: unknown) {
  if (isDOMException(error)) return 'DOMException';
  const name = error instanceof Error ? error.name : undefined;
  return name && errorTypes.has(name) ? name : 'Error';
}

function registeredChunks(origin: string, rawChunkIds?: Record<string, string>) {
  // Only the build plugin's registered chunks can supply filenames or symbol set IDs.
  const chunks = new Map<string, string>();
  if (!origin) return chunks;
  for (const [trace, id] of Object.entries(rawChunkIds ?? {})) {
    const filename = asset.exec(trace)?.[1];
    if (filename?.startsWith(`${origin}/`) && typeof id === 'string' && chunkId.test(id))
      chunks.set(filename, id);
  }
  return chunks;
}

function createFrame(filename: string, chunk_id: string, lineno: number, colno: number) {
  return {
    platform: 'web:javascript' as const,
    function: '?', // Required by PostHog. Stack function names can contain user data.
    filename,
    chunk_id,
    lineno,
    colno,
    in_app: true,
  };
}

function stackFrames(stack: string, chunks: Map<string, string>) {
  const frames = [];
  for (const line of stack.split('\n', 50)) {
    const match = asset.exec(line);
    if (!match) continue;
    const [, filename, row, column] = match;
    const chunk_id = chunks.get(filename);
    if (!chunk_id) continue;
    frames.push(createFrame(filename, chunk_id, Number(row), Number(column)));
  }
  return frames.reverse();
}

function locationFrame(location: ExceptionLocation | undefined, chunks: Map<string, string>) {
  if (!location || typeof location.filename !== 'string') return undefined;
  const lineno = location.lineno;
  if (
    typeof lineno !== 'number' ||
    !Number.isInteger(lineno) ||
    lineno <= 0 ||
    lineno > 999_999_999
  )
    return undefined;
  const filename = assetUrl.exec(location.filename)?.[1];
  if (!filename) return undefined;
  const chunk_id = chunks.get(filename);
  if (!chunk_id) return undefined;
  const colno =
    typeof location.colno === 'number' &&
    Number.isInteger(location.colno) &&
    location.colno >= 0 &&
    location.colno <= 999_999_999
      ? location.colno
      : 0;
  return createFrame(filename, chunk_id, lineno, colno);
}

function isExtensionOrInjected(message: string, stack: string, filename: string) {
  if (
    EXTENSION_URL_PREFIXES.some((prefix) => filename.startsWith(prefix) || stack.includes(prefix))
  ) {
    return true;
  }
  return INJECTED_SCRIPT_GLOBALS.some(
    (global) => message.includes(global) || stack.includes(global),
  );
}

function isNonAppLocation(filename: string, origin: string) {
  if (!filename || !origin) return false;
  try {
    const url = new URL(filename, origin);
    return url.origin !== origin || url.pathname.startsWith('/_vercel/');
  } catch {
    return false;
  }
}

export function exceptionProperties(input: ExceptionInput, context?: ExceptionContext) {
  const { error, handled, mechanism = 'generic', message, location } = input;
  const origin = context?.origin ?? globalThis.location?.origin ?? '';
  const rawChunkIds =
    context && 'chunkIds' in context
      ? context.chunkIds
      : (globalThis as typeof globalThis & { _posthogChunkIds?: Record<string, string> })
          ._posthogChunkIds;
  const chunks = registeredChunks(origin, rawChunkIds);

  const isError = isErrorObject(error);
  const rawMessage =
    typeof message === 'string' && message
      ? message
      : isError && typeof error.message === 'string'
        ? error.message
        : '';
  const rawStack = isError && typeof error.stack === 'string' ? error.stack : '';
  const rawFilename = typeof location?.filename === 'string' ? location.filename : '';

  if (mechanism === 'onerror' && RESIZE_OBSERVER_LOOP.test(rawMessage.trim())) return null;

  const frames = rawStack ? stackFrames(rawStack, chunks) : [];
  if (!frames.length && mechanism === 'onerror') {
    const fallback = locationFrame(location, chunks);
    if (fallback) frames.push(fallback);
  }

  if (!handled && !frames.length) {
    if (!isError) return null;
    if (mechanism === 'onerror' && SCRIPT_ERROR.test(rawMessage.trim())) return null;
    if (isExtensionOrInjected(rawMessage, rawStack, rawFilename)) return null;
    if (isNonAppLocation(rawFilename, origin)) return null;
    // Production builds register app chunks; ignore unhandled window errors with no app frames.
    if (chunks.size > 0) return null;
  }

  return {
    $exception_level: 'error' as const,
    $exception_list: [
      {
        type: exceptionType(error),
        value: '[redacted]',
        mechanism: { type: mechanism, handled },
        stacktrace: frames.length ? { type: 'raw' as const, frames } : undefined,
      },
    ],
  };
}
