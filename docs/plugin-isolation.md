# plugin isolation

logic plugin code executes in a dedicated Web Worker; view plugins still render
in the app page. this note is the threat model and the current implementation.

## today

### logic plugins (phase 2 hardened)

- `PluginLoader` compiles the plugin bundle on the host (esbuild-wasm) and
  starts `PluginWorkerHost`, which creates a module worker from
  `services/plugins/pluginWorker.ts`.
- the worker entry captures the native `postMessage`/`addEventListener`
  channel and benign primitives (`URL`, `TextEncoder`, timers, crypto
  randomness, console) in closures, then calls `lockdownWorkerGlobals` before
  any plugin code runs. network, storage, DOM, messaging, wasm and Tauri/Android
  bridge names (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`,
  `Worker`, `importScripts`, `postMessage`, `addEventListener`, `indexedDB`,
  `caches`, `WebAssembly`, `localStorage`, `document`, `window`,
  `SonariumAndroid`, `SonariumChallenge`, `ipc`, `__TAURI*`, ...) are replaced
  with permanent non-configurable throwing proxies on the worker global and on
  every prototype in its chain (`DedicatedWorkerGlobalScope`,
  `WorkerGlobalScope`, `EventTarget`). a plugin that gets the raw global (for
  example through a timer callback's `this`) cannot read unshadowed WebIDL
  methods through `Object.getPrototypeOf(globalThis)`. critical names fail
  closed if a shadow cannot be installed.
- the compiled plugin is loaded as a module from a short-lived `blob:` URL.
  CSP has no `'unsafe-eval'`; `eval`/`Function` are blocked by the webview CSP
  (not by a sandbox shadow). the injected plugin wrapper shadows the
  restricted globals with a narrow `window` shim (timers, `URL`,
  `TextEncoder`/`TextDecoder`, `AbortController`, `crypto.getRandomValues`,
  `performance.now`, `atob`/`btoa`, `structuredClone`, console) and throwing
  proxies for everything else.
- the plugin wrapper rewrites dynamic `import()` and `import.meta` to a
  rejecting stub before plugin code executes, and the bootstrap global is
  deleted before the plugin module runs. esbuild compiles plugin TS/JS to
  CommonJS (`require` shim only), so dynamic imports cannot load a `blob:` or
  `data:` module with raw worker globals. the source rewrite is a containment
  layer, not a formal JS parser, and runs on every plugin entry path.
- load and lifecycle work is bounded: `PluginLoader` times out the whole load
  (compile, worker start, `onLoad`) and disposes the worker on timeout;
  `PluginWorkerHost` also times out worker start and hook requests, terminates
  the worker and rejects pending calls. late worker messages after dispose are
  ignored. failed loads clear settings, widgets and custom views; unload and
  reload terminate the worker, release subscriptions and unregister providers.
- all host interaction goes through the typed RPC messages in
  `services/plugins/pluginRpc.ts`: lifecycle hooks, `api.*` calls,
  subscriptions, and provider registration/invocation. every payload is
  validated and copied to plain JSON; functions, class instances, symbols,
  cycles and non-finite numbers are rejected rather than crossing the boundary.
- the worker builds a compatibility shim for the current `NuclearPluginAPI`
  surface (`Settings`, `Providers`, `Queue`, `Streaming`, `Metadata`, `Http`,
  `Ytdlp`, `Favorites`, `Logger`, `Dashboard`, `Discovery`, `Playback`,
  `Playlists`, `Events`, `Shell`, `Lyrics`, `Navigation`, `History`).
  providers register metadata and method names; the host keeps a provider proxy
  whose methods call back into the worker over RPC, so provider results and
  arguments are plain JSON as well.
- `api.Http` still routes through the host guard and strict offline/privacy
  check; every host domain is behind a capability grant (`providers`,
  `streaming`, `metadata`, `lyrics`, `dashboard`, `discovery`, `events`,
  `queue`, `playback`, `favorites`, `playlists`, `history`, `shell`,
  `navigation`, `views`, `discord-presence`), and global settings need
  `storage` plus secret/privacy restrictions. provider registration is scoped
  so one plugin cannot overwrite or unregister another provider.
  `["permissions": ["none"]]` is default-deny; a missing or empty permissions
  list stays on the explicit legacy full-access contract (except
  `discord-presence`) while the ecosystem migrates
  (`docs/plugin-permissions.md`).
- `api.Views.register`/`unregister` and `Settings.registerWidget` are not
  available in the logic worker; they fail with
  `plugin-view-host-unavailable` / `plugin-widget-host-unavailable`.
  providers keep working; sync host queries (`Providers.list`/`get`,
  `Navigation.current`) return promises over RPC, and `PlaylistProvider.matchesUrl`
  is invoked asynchronously by the app's two playlist-import call sites.
- CSP: `script-src` no longer has `'unsafe-eval'`; it keeps `'wasm-unsafe-eval'`
  for esbuild-wasm compilation and adds `blob:` for the worker/view module
  imports, with `worker-src 'self'`. `pluginCsp.test.ts` enforces the directive
  and checks the evaluator files for `new Function`/`eval`.
- the hostile fixture test (`pluginWorkerIsolation.test.ts`) runs a plugin that
  probes window/Tauri bridge access, realm `Function` tricks, raw
  fetch/XHR/WebSocket/EventSource/Worker, storage, cookies/document,
  postMessage/addEventListener, location, dynamic `import()`, capability-gated
  APIs, views/widgets and non-JSON results. unit tests also cover
  prototype-chain shadowing and the dynamic import source rewrite.

### view plugins and remaining risk (phase 3 not done)

- **logic-worker residual risk:** the prototype-chain and dynamic-import routes
  above are blocked, but the worker is still same-origin and not a separate
  process or origin. a plugin can still spin the worker or allocate memory
  (no CPU/memory quota), attempt engine-level exploits, or benefit from a
  future code path that runs plugin source outside the wrapper or compiler
  rewrite. phase-2 worker isolation is a containment layer, not an OS security
  boundary against a determined plugin. do not ship untrusted third-party
  plugins without a stronger sandbox (cross-origin iframe/worker with
  `blob:` removed from `script-src`, a separate process, or an interpreter)
  and never treat plugin execution as safe for secrets. keep only trusted
  plugins installed until that host lands; strict offline and the native
  network gates do not protect a WebView script that has already escaped to
  raw worker globals.
- **exact phase-3 blocker for view plugins:** custom view sources
  (`hydrateView` for `RawViewDefinition`) and view components still run in the
  app page and render React into the app DOM. `hydrateView` no longer uses
  `new Function`/eval (it imports transformed source as a `blob:` module), but
  it has no iframe sandbox yet: view plugin code has the page realm's
  `document`, `window`, storage, network and bridge access
  (`window.SonariumAndroid`, Tauri internals). it is not isolated. phase 3
  requires a sandboxed iframe host with no `allow-same-origin`, a postMessage
  contract for theme tokens, playback state, settings and API calls, a React
  rendering entry inside the iframe, routing/slot ownership in the parent,
  and a strict CSP for the iframe document. until that exists,
  `api.Views.register` from a worker-hosted logic plugin is rejected so
  existing plugins that ship custom views need phase 3, and page-hosted view
  code must stay trusted.
- **tooling residual risk:** `script-src blob:` is broader than no blob
  origin; it is needed to load compiled plugin/view modules without `eval`.
  main-page script injection could also create blob modules; the app has no
  untrusted HTML injection path today.
- registry entries are curated and hash-pinned (ed25519 signature + sha-256),
  and the store asks before installing, but logic plugins still run with the
  capability set the host grants them.

## threat model

a plugin must not be able to, without an explicit capability:

- read or write app files, the tauri/Android bridge, or other plugins' data
- read the library, history, favorites, credentials or downloads metadata
- make network requests outside its declared hosts
- inject markup outside its own view slot
- call `eval`, open windows, or navigate the app

## target

1. **logic plugins run in a worker**, not the page. providers (streaming,
   metadata, lyrics, dashboard, playlists, discovery) talk to the host over a
   typed message channel; results are plain JSON. **done**
2. **view plugins run in a sandboxed iframe** with a strict CSP, no
   `allow-same-origin`, and a postMessage contract for theme tokens and
   playback state. their DOM never touches the app DOM. **open**
3. **capabilities are enforced by the host**, not by the plugin. declared
   permissions become grants: `network:<hosts>`, `library:read`,
   `history:read`, `favorites:read`, `playlists:read`, `downloads:read`,
   `storage`, and per-domain host grants listed in
   `docs/plugin-permissions.md`. default deny (`none`), with the legacy
   empty-list compatibility contract called out above.
4. **signed metadata.** the registry publishes an ed25519 signature over the
   plugin entry and the zip hash. the app pins the registry public key, checks
   the signature before install and before auto-update, and refuses rollback
   to an older version.
5. **malicious fixture** in the test suite proves file, bridge, network and
   view escapes fail. logic worker fixture is in place; view fixture waits for
   the iframe host.

## phases

- phase 1: shadow the page globals, block raw network and dynamic code, add a
  denial test. superseded by phase 2 for logic plugins.
- phase 2: logic plugins moved to a worker with typed RPC, host capability
  checks and a JSON-only boundary; CSP `unsafe-eval` removed and the
  `Function` shadow/`new Function` evaluator deleted; prototype-chain
  lockdown, dynamic-import rewrite, host domain grants and load/hook timeouts
  added. done (containment, not process/origin isolation).
- phase 3: move view plugins to a sandboxed iframe. open.
- phase 4: signed registry. done: `sonarium-plugins` signs `plugins.json`
  into `plugins.json.sig`, and the app verifies the ed25519 signature against a
  pinned key before it trusts any `downloadUrl` or `sha256`. the registry
  refuses a lower version on auto-update. rollback protection for manual
  installs and a security scan in ci are still open.

## rules

- do not claim isolation before a hostile fixture fails to escape.
- no plugin ships with a capability it did not declare.
- the curated registry stays the only install source.
