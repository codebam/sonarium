export const BOOTSTRAP_GLOBAL_KEY = '__SONARIUM_PLUGIN_BOOTSTRAP__';

export const PLUGIN_SHADOW_NAMES = [
  'window',
  'self',
  'globalThis',
  'top',
  'parent',
  'frames',
  'document',
  'navigator',
  'location',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'caches',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'Worker',
  'SharedWorker',
  'importScripts',
  'postMessage',
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'BroadcastChannel',
  'MessageChannel',
  'MessagePort',
  'WebTransport',
  'WebAssembly',
  'FileReader',
  'SonariumAndroid',
  'SonariumChallenge',
  'ipc',
  '__TAURI__',
  '__TAURI_INTERNALS__',
  'alert',
  'confirm',
  'prompt',
  'open',
  'print',
  'FileReaderSync',
  'Notification',
] as const;

export type PluginShadowName = (typeof PLUGIN_SHADOW_NAMES)[number];

export class PluginIsolationError extends Error {
  readonly code = 'plugin-isolation-blocked';

  constructor(what: string) {
    super(`plugin cannot access ${what}`);
    this.name = 'PluginIsolationError';
  }
}

const blocked = (what: string): never => {
  throw new PluginIsolationError(what);
};

export const createBlockedProxy = (what: string): unknown => {
  const target = function blockedAccess(): never {
    return blocked(what);
  };
  return new Proxy(target, {
    get: () => blocked(what),
    set: () => blocked(what),
    has: () => blocked(what),
    ownKeys: () => blocked(what),
    getOwnPropertyDescriptor: () => blocked(what),
    defineProperty: () => blocked(what),
    deleteProperty: () => blocked(what),
    apply: () => blocked(what),
    construct: () => blocked(what),
  });
};

/**
 * Capture the small set of benign worker primitives before the worker global
 * is locked down. Everything captured here is also exposed through the
 * compatibility `window` shim, but never the network/storage/dom/bridge APIs.
 */
export type SafeWorkerGlobals = {
  setTimeout: (
    handler: (...args: unknown[]) => void,
    timeout?: number,
    ...args: unknown[]
  ) => unknown;
  clearTimeout: (id: unknown) => void;
  setInterval: (
    handler: (...args: unknown[]) => void,
    timeout?: number,
    ...args: unknown[]
  ) => unknown;
  clearInterval: (id: unknown) => void;
  queueMicrotask: (callback: () => void) => void;
  requestAnimationFrame: (callback: (time: number) => void) => unknown;
  cancelAnimationFrame: (id: unknown) => void;
  URL: typeof URL;
  URLSearchParams: typeof URLSearchParams;
  TextEncoder: typeof TextEncoder;
  TextDecoder: typeof TextDecoder;
  AbortController: typeof AbortController;
  AbortSignal: typeof AbortSignal;
  Headers: typeof Headers;
  Request: typeof Request;
  Response: typeof Response;
  Blob: typeof Blob;
  crypto: {
    getRandomValues: <T extends ArrayBufferView | null>(array: T) => T;
    randomUUID: () => string;
  };
  performance: { now: () => number };
  console: Console;
  atob: (input: string) => string;
  btoa: (input: string) => string;
  structuredClone: <T>(value: T) => T;
};

type ScopeLike = Record<string, unknown>;

export const captureSafeWorkerGlobals = (
  scope: ScopeLike,
): SafeWorkerGlobals => {
  const source = scope as unknown as {
    setTimeout: typeof setTimeout;
    clearTimeout: typeof clearTimeout;
    setInterval: typeof setInterval;
    clearInterval: typeof clearInterval;
    queueMicrotask: typeof queueMicrotask;
    requestAnimationFrame?: (callback: (time: number) => void) => unknown;
    cancelAnimationFrame?: (id: unknown) => void;
    URL: typeof URL;
    URLSearchParams: typeof URLSearchParams;
    TextEncoder: typeof TextEncoder;
    TextDecoder: typeof TextDecoder;
    AbortController: typeof AbortController;
    AbortSignal: typeof AbortSignal;
    Headers: typeof Headers;
    Request: typeof Request;
    Response: typeof Response;
    Blob: typeof Blob;
    crypto: Crypto;
    performance: Performance;
    console: Console;
    atob: (input: string) => string;
    btoa: (input: string) => string;
    structuredClone: typeof structuredClone;
  };

  let nextFrameId = 1;
  const frameHandles = new Map<number, unknown>();
  const requestAnimationFrameImpl: (
    callback: (time: number) => void,
  ) => unknown =
    typeof source.requestAnimationFrame === 'function'
      ? (callback) => source.requestAnimationFrame!(callback)
      : (callback) => {
          const id = nextFrameId++;
          const handle = source.setTimeout(() => {
            frameHandles.delete(id);
            callback(source.performance.now());
          }, 16);
          frameHandles.set(id, handle);
          return id;
        };
  const cancelAnimationFrameImpl: (id: unknown) => void =
    typeof source.cancelAnimationFrame === 'function'
      ? (id) => source.cancelAnimationFrame!(id)
      : (id) => {
          const handle = frameHandles.get(id as number);
          if (handle !== undefined) {
            frameHandles.delete(id as number);
            source.clearTimeout(handle as ReturnType<typeof setTimeout>);
          }
        };

  return {
    setTimeout: (handler, timeout, ...args) =>
      source.setTimeout(handler as TimerHandler, timeout, ...args),
    clearTimeout: (id) =>
      source.clearTimeout(id as ReturnType<typeof setTimeout>),
    setInterval: (handler, timeout, ...args) =>
      source.setInterval(handler as TimerHandler, timeout, ...args),
    clearInterval: (id) =>
      source.clearInterval(id as ReturnType<typeof setInterval>),
    queueMicrotask: (callback) => source.queueMicrotask(callback),
    requestAnimationFrame: requestAnimationFrameImpl,
    cancelAnimationFrame: cancelAnimationFrameImpl,
    URL: source.URL,
    URLSearchParams: source.URLSearchParams,
    TextEncoder: source.TextEncoder,
    TextDecoder: source.TextDecoder,
    AbortController: source.AbortController,
    AbortSignal: source.AbortSignal,
    Headers: source.Headers,
    Request: source.Request,
    Response: source.Response,
    Blob: source.Blob,
    crypto: {
      getRandomValues: (array) =>
        source.crypto.getRandomValues(array as ArrayBufferView) as typeof array,
      randomUUID: () => source.crypto.randomUUID(),
    },
    performance: {
      now: () => source.performance.now(),
    },
    console: source.console,
    atob: (input) => source.atob(input),
    btoa: (input) => source.btoa(input),
    structuredClone: (value) => source.structuredClone(value),
  };
};

const WINDOW_ALLOWLIST = (globals: SafeWorkerGlobals) => ({
  setTimeout: globals.setTimeout,
  clearTimeout: globals.clearTimeout,
  setInterval: globals.setInterval,
  clearInterval: globals.clearInterval,
  queueMicrotask: globals.queueMicrotask,
  requestAnimationFrame: globals.requestAnimationFrame,
  cancelAnimationFrame: globals.cancelAnimationFrame,
  atob: globals.atob,
  btoa: globals.btoa,
  structuredClone: globals.structuredClone,
  URL: globals.URL,
  URLSearchParams: globals.URLSearchParams,
  TextEncoder: globals.TextEncoder,
  TextDecoder: globals.TextDecoder,
  AbortController: globals.AbortController,
  AbortSignal: globals.AbortSignal,
  Headers: globals.Headers,
  Request: globals.Request,
  Response: globals.Response,
  console: globals.console,
  crypto: globals.crypto,
  performance: globals.performance,
});

const createWindowShim = (globals: SafeWorkerGlobals): Window => {
  const allowlist = WINDOW_ALLOWLIST(globals);
  const proxy = new Proxy(allowlist as unknown as Window, {
    get: (_target, prop: string | symbol) => {
      if (typeof prop === 'symbol') {
        return undefined;
      }
      if (prop === 'window' || prop === 'self' || prop === 'globalThis') {
        return proxy;
      }
      if (prop in allowlist) {
        return allowlist[prop as keyof typeof allowlist];
      }
      return blocked(`window.${prop}`);
    },
    set: (_target, prop: string | symbol) => blocked(`window.${String(prop)}`),
    has: (_target, prop: string | symbol) =>
      typeof prop === 'string' && prop in allowlist,
    ownKeys: () => Reflect.ownKeys(allowlist),
    getOwnPropertyDescriptor: (_target, prop: string | symbol) => {
      if (typeof prop === 'string' && prop in allowlist) {
        return {
          configurable: true,
          enumerable: true,
          value: allowlist[prop as keyof typeof allowlist],
        };
      }
      return undefined;
    },
    defineProperty: (_target, prop: string | symbol) =>
      blocked(`window.${String(prop)}`),
    deleteProperty: (_target, prop: string | symbol) =>
      blocked(`window.${String(prop)}`),
  });
  return proxy;
};

const BLOCKED_SHADOW_NAMES = new Set<string>(PLUGIN_SHADOW_NAMES);

export const createPluginShadowValues = (
  globals: SafeWorkerGlobals,
): unknown[] => {
  const windowShim = createWindowShim(globals);
  const navigatorShim = Object.freeze({
    userAgent: 'sonarium-plugin-worker',
    language: 'en',
    languages: ['en'],
    onLine: true,
  });
  return PLUGIN_SHADOW_NAMES.map((name) => {
    if (name === 'window' || name === 'self' || name === 'globalThis') {
      return windowShim;
    }
    if (name === 'top' || name === 'parent' || name === 'frames') {
      return windowShim;
    }
    if (name === 'navigator') {
      return navigatorShim;
    }
    if (BLOCKED_SHADOW_NAMES.has(name)) {
      return createBlockedProxy(name);
    }
    return undefined;
  });
};

const BLOCKED_IMPORT_FN = '__sonarium_plugin_blocked_import__';

const isIdentStart = (ch: string | undefined): boolean =>
  ch !== undefined && /[A-Za-z_$]/.test(ch);
const isIdentPart = (ch: string | undefined): boolean =>
  ch !== undefined && /[A-Za-z0-9_$]/.test(ch);

const REGEX_PREFIX_CHARS = new Set([
  '(',
  '[',
  '{',
  '=',
  ',',
  ':',
  ';',
  '!',
  '&',
  '|',
  '?',
  '+',
  '-',
  '*',
  '%',
  '^',
  '~',
  '<',
  '>',
]);
const REGEX_PREFIX_KEYWORDS = new Set([
  'return',
  'typeof',
  'case',
  'throw',
  'delete',
  'void',
  'in',
  'of',
  'yield',
  'await',
  'else',
  'do',
]);

/**
 * Rewrite dynamic `import()`/`import.meta` in plugin source to a rejecting
 * stub. The plugin wrapper runs inside a module realm, so an unguarded
 * dynamic import could load an attacker blob:/data: module with raw access to
 * the worker global. Most compiled plugins are also transformed to CommonJS
 * require by the compiler; this is the runtime backstop for every source path.
 */
export const blockPluginDynamicImport = (code: string): string => {
  let output = '';
  let i = 0;
  const length = code.length;
  let previousToken = '';

  const skipLineComment = () => {
    output += code.slice(
      i,
      code.indexOf('\n', i) === -1 ? length : code.indexOf('\n', i),
    );
    i = code.indexOf('\n', i) === -1 ? length : code.indexOf('\n', i);
  };
  const skipBlockComment = () => {
    const end = code.indexOf('*/', i + 2);
    const stop = end === -1 ? length : end + 2;
    output += code.slice(i, stop);
    i = stop;
  };
  const copyString = (quote: string) => {
    const start = i;
    i += 1;
    while (i < length) {
      const ch = code[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      i += 1;
      if (ch === quote) {
        break;
      }
    }
    output += code.slice(start, i);
  };
  const copyRegex = () => {
    const start = i;
    i += 1;
    let inClass = false;
    while (i < length) {
      const ch = code[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '[') {
        inClass = true;
      } else if (ch === ']') {
        inClass = false;
      } else if (ch === '/' && !inClass) {
        i += 1;
        while (i < length && /[A-Za-z]/.test(code[i]!)) {
          i += 1;
        }
        break;
      }
      i += 1;
    }
    output += code.slice(start, i);
  };
  const endsExpression = (): boolean => {
    if (previousToken.length === 0) {
      return false;
    }
    if (
      REGEX_PREFIX_KEYWORDS.has(previousToken) ||
      REGEX_PREFIX_CHARS.has(previousToken)
    ) {
      return false;
    }
    return true;
  };

  const scan = (stopAtClosingBrace: boolean) => {
    let braceDepth = 0;
    while (i < length) {
      const ch = code[i]!;
      if (stopAtClosingBrace && ch === '}' && braceDepth === 0) {
        return;
      }
      if (ch === '/' && code[i + 1] === '/') {
        skipLineComment();
        continue;
      }
      if (ch === '/' && code[i + 1] === '*') {
        skipBlockComment();
        continue;
      }
      if (ch === "'" || ch === '"') {
        copyString(ch);
        previousToken = 'string';
        continue;
      }
      if (ch === '`') {
        output += '`';
        i += 1;
        while (i < length) {
          const templateChar = code[i]!;
          if (templateChar === '\\') {
            output += code.slice(i, i + 2);
            i += 2;
            continue;
          }
          if (templateChar === '`') {
            output += '`';
            i += 1;
            break;
          }
          if (templateChar === '$' && code[i + 1] === '{') {
            output += '${';
            i += 2;
            previousToken = '';
            scan(true);
            if (code[i] === '}') {
              output += '}';
              i += 1;
            }
            continue;
          }
          output += templateChar;
          i += 1;
        }
        previousToken = 'string';
        continue;
      }
      if (
        ch === '/' &&
        !endsExpression() &&
        code[i + 1] !== '=' &&
        code[i + 1] !== '/'
      ) {
        copyRegex();
        previousToken = 'regex';
        continue;
      }
      if (ch === '{') {
        braceDepth += 1;
        output += ch;
        i += 1;
        previousToken = ch;
        continue;
      }
      if (ch === '}') {
        braceDepth -= 1;
        output += ch;
        i += 1;
        previousToken = ch;
        continue;
      }
      if (isIdentStart(ch)) {
        const start = i;
        i += 1;
        while (i < length && isIdentPart(code[i])) {
          i += 1;
        }
        const word = code.slice(start, i);
        if (word === 'import' && previousToken !== '.') {
          let lookahead = i;
          while (lookahead < length) {
            const next = code[lookahead]!;
            if (/\s/.test(next)) {
              lookahead += 1;
              continue;
            }
            if (next === '/' && code[lookahead + 1] === '/') {
              const newline = code.indexOf('\n', lookahead + 2);
              lookahead = newline === -1 ? length : newline;
              continue;
            }
            if (next === '/' && code[lookahead + 1] === '*') {
              const end = code.indexOf('*/', lookahead + 2);
              lookahead = end === -1 ? length : end + 2;
              continue;
            }
            break;
          }
          if (code[lookahead] === '(' || code[lookahead] === '.') {
            output += BLOCKED_IMPORT_FN;
          } else {
            output += word;
          }
        } else {
          output += word;
        }
        previousToken = word;
        continue;
      }
      if (/\s/.test(ch)) {
        output += ch;
        i += 1;
        continue;
      }
      output += ch;
      i += 1;
      previousToken = ch;
    }
  };

  scan(false);
  return output;
};

export const wrapPluginSource = (code: string): string =>
  `(function(module, exports, require, ${PLUGIN_SHADOW_NAMES.join(', ')}) {\nconst ${BLOCKED_IMPORT_FN} = () => {\n  const error = new Error('plugin cannot use dynamic import');\n  error.name = 'PluginIsolationError';\n  error.code = 'plugin-isolation-blocked';\n  return Promise.reject(error);\n};\n${blockPluginDynamicImport(code)}\n;return module.exports;\n})`;

export const buildPluginEsmSource = (code: string): string => `
const __bootstrap = globalThis[${JSON.stringify(BOOTSTRAP_GLOBAL_KEY)}];
try { delete globalThis[${JSON.stringify(BOOTSTRAP_GLOBAL_KEY)}]; } catch {}
const __module = { exports: {} };
const __result = (${wrapPluginSource(code)})(
  __module,
  __module.exports,
  __bootstrap.require,
  ...__bootstrap.values
);
export default __result;
`;

export const buildPluginScriptSource = (code: string): string => `
(function () {
  const __bootstrap = globalThis[${JSON.stringify(BOOTSTRAP_GLOBAL_KEY)}];
  try { delete globalThis[${JSON.stringify(BOOTSTRAP_GLOBAL_KEY)}]; } catch {}
  const __module = { exports: {} };
  const __result = (${wrapPluginSource(code)})(
    __module,
    __module.exports,
    __bootstrap.require,
    ...__bootstrap.values
  );
  return __result;
})()
`;

const CRITICAL_LOCKDOWN_NAMES = new Set<string>([
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'Worker',
  'SharedWorker',
  'importScripts',
  'postMessage',
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'BroadcastChannel',
  'MessageChannel',
  'MessagePort',
  'indexedDB',
  'caches',
  'WebAssembly',
  'localStorage',
  'sessionStorage',
  'document',
  'window',
  'SonariumAndroid',
  'SonariumChallenge',
  'ipc',
  '__TAURI__',
  '__TAURI_INTERNALS__',
]);

export const LOCKDOWN_GLOBAL_NAMES = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'WebTransport',
  'Worker',
  'SharedWorker',
  'importScripts',
  'postMessage',
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'BroadcastChannel',
  'MessageChannel',
  'MessagePort',
  'indexedDB',
  'caches',
  'WebAssembly',
  'close',
  'localStorage',
  'sessionStorage',
  'document',
  'window',
  'location',
  'navigator',
  'SonariumAndroid',
  'SonariumChallenge',
  'ipc',
  '__TAURI__',
  '__TAURI_INTERNALS__',
  'alert',
  'confirm',
  'prompt',
  'open',
  'print',
  'FileReader',
  'FileReaderSync',
  'Notification',
  'self',
  'top',
  'parent',
  'frames',
] as const;

const defineBlocker = (
  target: ScopeLike,
  name: string,
  what: string,
): boolean => {
  const blocker = createBlockedProxy(what);
  try {
    Object.defineProperty(target, name, {
      value: blocker,
      writable: false,
      configurable: false,
      enumerable: false,
    });
    return true;
  } catch {
    try {
      target[name] = blocker;
      return true;
    } catch {
      return false;
    }
  }
};

/**
 * Permanently shadow privileged worker-global names with throwing proxies.
 * `configurable: false` prevents plugin code from deleting the shadow to reach
 * a prototype property underneath. The worker entry calls this after capturing
 * its private RPC transport and safe globals, and before importing any plugin.
 *
 * WebIDL primitives also live on the WorkerGlobalScope prototype chain, so the
 * same names are shadowed on every prototype above the worker global. A plugin
 * that gets the raw global (for example through a timer callback's `this`)
 * cannot reach `Object.getPrototypeOf(globalThis).fetch`.
 */
export const lockdownWorkerGlobals = (scope: ScopeLike): void => {
  for (const name of LOCKDOWN_GLOBAL_NAMES) {
    if (!defineBlocker(scope, name, `globalThis.${name}`)) {
      if (CRITICAL_LOCKDOWN_NAMES.has(name)) {
        throw new PluginIsolationError(`globalThis.${name}`);
      }
    }
  }

  const seen = new Set<object>();
  let proto = Object.getPrototypeOf(scope) as ScopeLike | null;
  while (proto && proto !== Object.prototype && !seen.has(proto)) {
    seen.add(proto);
    for (const name of LOCKDOWN_GLOBAL_NAMES) {
      if (!Object.prototype.hasOwnProperty.call(proto, name)) {
        continue;
      }
      if (!defineBlocker(proto, name, `globalThis.${name}`)) {
        if (CRITICAL_LOCKDOWN_NAMES.has(name)) {
          throw new PluginIsolationError(`globalThis.${name}`);
        }
      }
    }
    proto = Object.getPrototypeOf(proto) as ScopeLike | null;
  }
};

type DynamicImport = (specifier: string) => Promise<Record<string, unknown>>;

// The specifier is generated by this module from user code held in memory;
// CSP allows blob: modules (worker + hydrateView) and never unsafe-eval.
const dynamicImport: DynamicImport = (specifier) =>
  import(/* @vite-ignore */ specifier) as Promise<Record<string, unknown>>;

const encodeBase64Utf8 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
};

/**
 * Import generated module source without eval/new Function. Browsers use a
 * short-lived blob: URL (allowed by script-src blob:). Test/jsdom environments
 * without URL.createObjectURL fall back to a data: module URL.
 */
const isNodeRuntime = (): boolean => {
  const candidate = globalThis as unknown as {
    process?: { versions?: { node?: string } };
  };
  return typeof candidate.process?.versions?.node === 'string';
};

export const importModuleSource = async (
  source: string,
): Promise<Record<string, unknown>> => {
  if (
    !isNodeRuntime() &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof Blob !== 'undefined'
  ) {
    const url = URL.createObjectURL(
      new Blob([source], { type: 'text/javascript' }),
    );
    try {
      return await dynamicImport(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const dataUrl = `data:text/javascript;base64,${encodeBase64Utf8(source)}`;
  return dynamicImport(dataUrl);
};
