import { tweenRuntimeCode } from '@vosjs/tween/bundle'
import { engineModules } from '../addons/cdn'
import { VOS_BRIDGE_PROTOCOL } from './bridge'
import { MEDIA_FOLLOWER_SRC } from './mediaFollower'
import { MEDIA_GOVERNOR_SRC } from './mediaGovernor'
import { ELEMENT_PICK_JS } from './elementPick'
import { transformModuleCode } from './transformModuleCode'
import { inlineScriptSafe } from './inlineScript'

export interface RenderTemplateOptions {
  mode: 'playback' | 'capture-video' | 'capture-thumbnail'
  /**
   * Enable the editor-mode bridge extension (playback mode only): element
   * hit-testing (`HIT_TEST`), bounds queries (`GET_ELEMENT_RECTS`) and ephemeral
   * property overrides (`SET_ELEMENT_PROPS`). Off by default so the production
   * player carries none of it. See `runtime/bridge.ts` for the protocol.
   */
  editor?: boolean
  /** IIFE string for Elements System (from @vosjs/elements/bundle) */
  elementsBundleCode?: string
  /** Three.js CDN version (default '0.183.0') */
  threeVersion?: string
  /** GSAP CDN version (default '3.12.5') */
  gsapVersion?: string
  /**
   * Where the page loads the engine's dependencies from (three, its
   * addons, gsap, the external packages, mediabunny, mp4box). Unset, from
   * esm.sh. Set, from a MIRROR the host publishes at this absolute base,
   * laid out `<base>/<name>@<version>/<file>` as `engineMirrorLayout` in
   * `@vosjs/core/addons` says, so the page names no third party. The
   * page tells the program where it loaded from (`window.__vos__.modules`)
   * for the modules runtime code imports on its own.
   */
  moduleMirror?: string | null
  /**
   * The playback document may take a playing video's PICTURE from a
   * WebCodecs decoder where it serves better than the element: above 1×,
   * and over a hand-back (`./mediaFollower.ts`). Off unless the host says
   * so, and a host that sets it can turn it off again without a release
   * of anything stored. A program that never asks (`picture: true`) is
   * untouched either way.
   */
  mediaDecoder?: boolean
  /** Required for capture-* modes */
  capture?: {
    width: number
    height: number
    duration: number
    fps: number
    /** Seek time for thumbnail capture (default 0.5s) */
    thumbnailTime?: number
    /**
     * How the captured frame is encoded (capture-thumbnail mode). `'webp'`
     * (the default) is a small lossy file, what a poster wants; `'png'` is
     * the canvas's pixels exactly, for a frame that is the work itself.
     */
    thumbnailFormat?: 'webp' | 'png'
    /** Output format for capture-video mode (default 'webm') */
    format?: 'webm' | 'mp4'
    /**
     * Capture only frames `[startFrame, endFrame)` of the composition
     * (capture-video mode). The output file is an independent segment: it
     * starts on a keyframe and its timestamps begin at 0, so a host can
     * render disjoint ranges (distributed or resumable rendering) and
     * concatenate the segments externally. Defaults to the full
     * `[0, ceil(duration * fps))`. Frames are still *evaluated* at their
     * global composition time — only the output timestamps are local.
     */
    range?: { startFrame: number; endFrame: number }
    /**
     * Explicit encoder settings (capture-video mode). When omitted, the
     * format defaults apply (`avc` for mp4, `vp9` for webm, QUALITY_HIGH
     * bitrate). Range-based workflows should pin these so every segment of
     * one render shares a single encoder configuration.
     */
    encoder?: {
      codec?: 'avc' | 'hevc' | 'vp8' | 'vp9' | 'av1'
      /** Bits per second (default: mediabunny's QUALITY_HIGH). */
      bitrate?: number
      /**
       * The WebCodecs encoder's content hint (`'text'` for screen content,
       * `'motion'`, `'detail'`), passed through to `VideoEncoder.configure`.
       * Software encoders use it to pick screen-content tools such as
       * static-block skipping; hardware encoders mostly read it as a quality
       * preference. Omitted by default.
       */
      contentHint?: string
    }
    /**
     * PUT the finished capture bytes to this URL instead of embedding them
     * as base64 in `__renderComplete.data` (capture-video mode). On success
     * `__renderComplete` is `{ success: true, uploaded: true, size }`; if
     * the upload fails the bytes are embedded as usual with an `uploadError`
     * field, so the render is never lost. Avoids marshalling large outputs
     * through strings.
     */
    uploadUrl?: string
    /**
     * Run the program's frame-prep hooks (capture-video mode; default true).
     * A program may register `window.__vos__.framePrep` (a Map of hooks by
     * id) so that, once the timeline is seeked and before the frame is
     * painted, it can request the decodes the frame needs and put them on
     * `pendingDecodes`. The loop awaits them and paints ONCE; without hooks
     * (older programs, or `false` here) it keeps the two-phase settle,
     * where the first paint issues the request and a second paint draws
     * the result. `false` exists for A/B measurement.
     */
    prepareFrame?: boolean
    /**
     * Block on `gl.finish()` before every captured frame (capture-video
     * mode; default true). `false` is a measurement seam: the capture reads
     * the canvas through `new VideoFrame(canvas)`, ordered after the frame's
     * GL commands on the same context, and a harness may want to know what
     * the explicit sync costs on its GPU before deciding.
     */
    drainGpu?: boolean
    /**
     * Passed to `initVos(container, deps)` as `deps.data` (JSON-serialized
     * into the page). Compositions that read `ctx.data` at runtime — the
     * interpreter pattern, where the program is constant and inputs travel
     * as data — need this to render correctly in capture modes; without it
     * they fall back to the config's baked `data` (often empty).
     */
    data?: Record<string, unknown>
    /**
     * Passed to `initVos(container, deps)` as `deps.stack`: each stack
     * entry's data by entry id, the same shape the bridge's LOAD carries. A
     * host that resolves the main data's media URLs for a capture page (an
     * absolute origin, a render token) has to resolve the entries' too, or
     * a program's own layers keep the keys baked into the module and a
     * relative one never loads on the page's origin. Omitted, the entries
     * run on their baked data.
     */
    stack?: Record<string, Record<string, unknown>>
    /**
     * Passed to `initVos(container, deps)` as `deps.assets`: the URL (or
     * URLs) of each file the program declared in `config.assets`, by name,
     * resolved by the host for THIS page. A capture page lives on its own
     * origin, so the default baked into the module (a path that works
     * where the program normally plays) is not reachable from it, and a
     * private file needs whatever credential the host puts in the URL.
     * Omitted, the program runs on its baked defaults.
     */
    assets?: Record<string, string | string[]>
    /**
     * Host-supplied audio producer (capture-video mode): JavaScript source
     * evaluated in the page that must define
     * `window.__vosAudioProducer__ = async ({ data, duration, sampleRate })
     * => AudioBuffer | null`. When set, the template calls it and muxes the
     * returned buffer as the output's audio track (AAC for mp4 with an
     * Opus fallback — AAC encode is unavailable on some platforms — and
     * Opus for webm). Returning null (or omitting the option) captures
     * video-only. The engine imposes no audio schema — how the producer
     * interprets `data` is entirely the host's concern.
     */
    audioProducerCode?: string
  }
  /** URLs to generate <link rel="modulepreload"> hints for */
  preloadModuleUrls?: string[]
  /** Additional importmap entries (e.g. for external packages) */
  additionalImportmapEntries?: Record<string, string>
  /**
   * Which tween backend supplies `deps.gsap` (default 'vos').
   *
   * - `'vos'`: the deterministic @vosjs/tween recorder/sampler, inlined from
   *   `tweenBundleCode` (which defaults to the runtime this package already
   *   depends on). No GSAP is imported by the template, and nothing is
   *   fetched for it. The `gsap` importmap entry is still emitted so legacy
   *   compiled artifacts that `import gsap from 'gsap'` keep resolving
   *   (their `ctx.gsap` still comes from deps, so they run on the vos
   *   backend regardless).
   * - `'gsap'`: real GSAP via the CDN importmap. The legacy backend: it
   *   cannot retime a running timeline (`READY.canRetimeTweens` is false).
   */
  tweenEngine?: 'gsap' | 'vos'
  /**
   * IIFE string for the vos tween runtime. Defaults to `tweenRuntimeCode`
   * from `@vosjs/tween/bundle`; pass your own only to pin a different build.
   */
  tweenBundleCode?: string
}

/**
 * Generate a unified HTML template for vos animation rendering.
 *
 * - `playback`: Browser iframe player. Code loaded via blob URL.
 * - `capture-video`: Server-side deterministic video capture via mediabunny (WebCodecs).
 * - `capture-thumbnail`: Server-side single-frame capture to WebP, or to PNG
 *   when `capture.thumbnailFormat` asks for the pixels exactly.
 */
export function generateRenderTemplate(
  animationCode: string,
  options: RenderTemplateOptions,
): string {
  const {
    mode,
    editor = false,
    elementsBundleCode,
    threeVersion,
    gsapVersion,
    moduleMirror = null,
    mediaDecoder = false,
    capture,
    preloadModuleUrls = [],
    additionalImportmapEntries = {},
    tweenEngine = 'vos',
    tweenBundleCode = tweenRuntimeCode,
  } = options

  if (tweenEngine === 'vos' && !tweenBundleCode) {
    throw new Error(
      "tweenEngine 'vos' requires tweenBundleCode (import { tweenRuntimeCode } from '@vosjs/tween/bundle')",
    )
  }

  const isCapture = mode === 'capture-video' || mode === 'capture-thumbnail'

  // Build importmap entries: three, its addons, gsap and every registered
  // external package (an unused entry costs nothing, no HTTP request until
  // it is imported), from the module source the host chose.
  const modules = engineModules(moduleMirror, { threeVersion, gsapVersion })
  const gsapModuleUrl = modules.gsap
  const importmapEntries: Record<string, string> = { ...modules.imports }

  // Merge any caller-provided entries (overrides registry defaults)
  Object.assign(importmapEntries, additionalImportmapEntries)

  if (mode === 'capture-video') {
    importmapEntries['mediabunny'] = modules.mediabunny
  }

  const importmap = JSON.stringify({ imports: importmapEntries }, null, 6)

  // Styles differ slightly between playback (viewport-filling) and capture (fixed size)
  const styles = isCapture
    ? `* { margin: 0; padding: 0; box-sizing: border-box; }
        body { width: ${capture!.width}px; height: ${capture!.height}px; overflow: hidden; background: #000; }
        canvas { display: block; }`
    : `body { margin: 0; overflow: hidden; background: #000; }
        canvas { display: block; width: 100vw; height: 100vh; }`

  // Elements System injection
  const elementsBlock = elementsBundleCode
    ? `
        // Vos Element System (bundled IIFE)
        ${elementsBundleCode}
        window.__vos__ = window.__vos__ || {};
        window.__vos__.elements = __vosElementsFactory.createVosElements(THREE);`
    : `window.__vos__ = window.__vos__ || {};`

  // Mode-specific module body
  let moduleBody: string
  if (mode === 'playback') {
    moduleBody = generatePlaybackBody(elementsBlock, editor)
  } else if (mode === 'capture-video') {
    moduleBody = generateCaptureVideoBody(
      animationCode,
      capture!,
      elementsBlock,
    )
  } else {
    moduleBody = generateCaptureThumbnailBody(
      animationCode,
      capture!,
      elementsBlock,
    )
  }

  // For capture modes, add a global error handler so __renderComplete is
  // always set — even if CDN imports fail or the module script throws at
  // the top level (outside the per-mode try/catch).
  const globalErrorHandler = isCapture
    ? `
    <script>
        window.addEventListener('error', function(e) {
            if (!window.__renderComplete) {
                window.__renderComplete = { success: false, error: 'Global error: ' + (e.message || String(e)) };
            }
        });
        window.addEventListener('unhandledrejection', function(e) {
            if (!window.__renderComplete) {
                window.__renderComplete = { success: false, error: 'Unhandled rejection: ' + (e.reason?.message || String(e.reason)) };
            }
        });
    </script>`
    : ''

  // Preload hints: preconnect + modulepreload for critical paths. The gsap
  // preload is skipped on the vos backend (the importmap entry stays for
  // legacy artifacts, but nothing fetches it up front).
  // modulepreload MUST come after the importmap script: a modulepreload seen
  // first counts as module activity and makes Chromium <133 reject the map
  // ("Failed to resolve module specifier" on every bare import). Only the
  // preconnect may precede the map.
  const preconnectHint = `    <link rel="preconnect" href="${modules.origin}" crossorigin="anonymous">`
  const preloadHints = [
    ...modules.preload.map((url) => `<link rel="modulepreload" href="${url}">`),
    ...(tweenEngine === 'gsap'
      ? [`<link rel="modulepreload" href="${gsapModuleUrl}">`]
      : []),
    ...preloadModuleUrls.map(
      (url) => `<link rel="modulepreload" href="${url}">`,
    ),
  ]
    .map((h) => `    ${h}`)
    .join('\n')

  const dracoPath = modules.draco
  // The modules runtime code imports by itself (a studio entry's
  // mediabunny, the elements' mp4box) read their URL here, so they follow
  // the page's source; each falls back to esm.sh when the page says nothing.
  const runtimeModules = JSON.stringify({
    source: modules.source,
    mediabunny: modules.mediabunny,
    mp4box: modules.mp4box,
    draco: dracoPath,
  })

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        ${styles}
    </style>
${preconnectHint}
    <script type="importmap">
      ${importmap}
    </script>
${preloadHints}
    <script>
        window.__THREE_DRACO_PATH__ = '${dracoPath}';
        window.__vos__ = window.__vos__ || {};
        window.__vos__.modules = ${runtimeModules};${
          mediaDecoder && mode === 'playback'
            ? '\n        window.__vos__.mediaDecoder = true;'
            : ''
        }
    </script>${globalErrorHandler}
</head>
<body>
    <script type="module">
        import * as THREE from 'three';
${
  tweenEngine === 'gsap'
    ? `        import gsap from 'gsap';
        const __gsapDep = () => gsap;`
    : `        // vos tween backend: deps.gsap is a deterministic recorder facade
        // (@vosjs/tween) — no GSAP import. Fresh recorder per LOAD.
        ${tweenBundleCode}
        const __gsapDep = () => globalThis.__vosTween.createTweenRecorder();
        const gsap = __gsapDep();`
}

${moduleBody}
    </script>
</body>
</html>`
}

// ---------------------------------------------------------------------------
// Mode: playback
// ---------------------------------------------------------------------------

// The consolidated playback bridge: the single host<->iframe protocol, owned by the
// engine (previously a host-side script that could drift from the engine). The document
// boots EMPTY and waits for a LOAD message carrying the user program (+ data). This lets
// the host edit without reloading the document. Typed contract: see ./bridge.ts
// (VosBridgeCommand / VosBridgeEvent, protocol v${VOS_BRIDGE_PROTOCOL}).
//   - LOAD     { code | url, data?, stack?, autoplay? } -> warm program swap, preserving transport
//   - SET_DATA { data, target? }                -> live ctx.data swap (no re-init); target = a stack entry
//   - GET_STACK_STATE { requestId }             -> STACK_STATE; STACK_ERROR is pushed when an entry throws
//   - SET_MUTED { muted }                       -> mute every media element (survives LOAD)
//   - SET_TWEEN_EDITS { edits }                 -> retime the recorded tweens live (vos backend; survives LOAD)
//   - editor mode: OBJECT_BOUNDS { id }        -> OBJECT_RECT (a prop's screen rect)
//   - PLAY / PAUSE / SEEK { value } / SEEK_TIME { value } / PLAY_SPEED { value }
//                                               a seek moves the playhead only: playing stays playing
//   - window.__vos__.transport { playing, speed, epoch } is what a program reads; isPaused mirrors it
//   - window.__vos__.media.follow(el, target) keeps a playing media element on the clock (./mediaFollower.ts)
//   - SET_DURATION { value }                    -> retime (only if program supports it)
//   - editor mode: GET_ELEMENT_RECTS / HIT_TEST / SET_ELEMENT_PROPS (ephemeral)
// Backward compatible: if window.USER_CODE_BLOB_URL is baked (legacy), it auto-loads.
function generatePlaybackBody(elementsBlock: string, editor: boolean): string {
  return `${elementsBlock}

        window.$fx_controlled = true;

        const __post = (msg) => { try { window.parent.postMessage(msg, '*'); } catch (e) {} };

        const __deps = () => {
            const width = window.innerWidth;
            const height = window.innerHeight;
            // Quality override allows lower resolution for performance
            const pixelRatio = window.__vos__?.qualityOverride ?? Math.min(window.devicePixelRatio ?? 1, 2);
            return {
                THREE,
                gsap: __gsapDep(),
                resolution: {
                    width, height, pixelRatio,
                    drawingBufferWidth: Math.floor(width * pixelRatio),
                    drawingBufferHeight: Math.floor(height * pixelRatio),
                },
            };
        };

        const __finiteDuration = (tl) => {
            if (!tl) return 0;
            let d = tl.duration();
            if (!isFinite(d) || d <= 0) d = tl.totalDuration();
            if (!isFinite(d) || d <= 0) d = 0;
            return d;
        };

        // Accept a module given as code string, blob: URL, http(s) URL, or data: URL.
        const __importModule = async (codeOrUrl) => {
            let url = codeOrUrl;
            let revoke = false;
            if (typeof codeOrUrl === 'string' &&
                codeOrUrl.indexOf('blob:') !== 0 &&
                codeOrUrl.indexOf('http') !== 0 &&
                codeOrUrl.indexOf('data:') !== 0) {
                url = URL.createObjectURL(new Blob([codeOrUrl], { type: 'text/javascript' }));
                revoke = true;
            }
            try {
                const mod = await import(url);
                if (!mod.initVos) throw new Error("User module must export 'initVos' function.");
                return mod.initVos;
            } finally {
                if (revoke) setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 0);
            }
        };

        let __epoch = 0;        // guards against stale async work after a newer LOAD
        let __current = null;   // current VosResult
        let __data = null;      // last applied ctx.data
        let __stackData = null; // last applied per-entry data, by id
        let __tweenEdits = null;
        let __stackUnsub = null;
        let __assets = null;    // the manifest as the host resolved it, by name (deps.assets)
        // A blob: URL is bound to the origin that made it, so a host on
        // another origin hands the Blob itself (a structured clone shares
        // the bytes) under the key its data names, and the key is rewritten
        // to an object URL of this document's own before the program sees it.
        const __blobUrls = {};
        const __takeBlobs = (blobs) => {
            if (!blobs || typeof blobs !== 'object') return;
            for (const key of Object.keys(blobs)) {
                const blob = blobs[key];
                if (!(blob instanceof Blob)) continue;
                if (__blobUrls[key]) { try { URL.revokeObjectURL(__blobUrls[key]); } catch (e) {} }
                __blobUrls[key] = URL.createObjectURL(blob);
            }
        };
        const __rewriteBlobs = (value) => {
            if (typeof value === 'string') return __blobUrls[value] || value;
            if (Array.isArray(value)) return value.map(__rewriteBlobs);
            if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
                const out = {};
                for (const k of Object.keys(value)) out[k] = __rewriteBlobs(value[k]);
                return out;
            }
            return value;
        };
        const __withBlobs = (value) => (value != null && Object.keys(__blobUrls).length ? __rewriteBlobs(value) : value);

        // THE TRANSPORT: what a program asks, in place of a flag it interprets.
        //   playing  the clock is advancing
        //   speed    output seconds per wall second
        //   epoch    a counter that ticks whenever the clock JUMPS: a seek, a
        //            loop's wrap, a load
        //   time     the clock itself, in output seconds, as of the last update
        // It is READ off the live timeline after every command, never set from
        // what the command meant, so it cannot disagree with the clock: an
        // autoplay load plays, a warm load of a playing timeline is playing,
        // and a seek leaves a playing timeline playing. isPaused is its mirror
        // (!playing), so a program stored before this reads the same truth.
        // With no timeline there is no clock to read, and the last PLAY or
        // PAUSE stands.
        window.__vos__ = window.__vos__ || {};
        const __transport = { playing: false, speed: 1, epoch: 0, time: 0 };
        window.__vos__.transport = __transport;
        let __wantsPlay = false;
        let __jumping = false;
        let __lastTime = null;
        const __syncTransport = () => {
            const tl = __current && __current.timeline;
            const playing = tl ? !tl.paused() : __wantsPlay;
            const rate = tl ? Number(tl.timeScale()) : 1;
            __transport.playing = playing;
            __transport.speed = isFinite(rate) && rate > 0 ? rate : 1;
            const ns = window.__vos__;
            if (ns.isPaused !== !playing) {
                if (ns.setGlobalPaused) ns.setGlobalPaused(!playing);
                else ns.isPaused = !playing;
            }
        };
        // A command that moves the clock: one tick, however many updates it fires.
        const __jump = (fn) => {
            __transport.epoch++;
            __jumping = true;
            try { fn(); } finally { __jumping = false; }
        };
        // Every update: a clock that went BACK with no command behind it
        // wrapped. A timeline that does not loop pauses itself at its end,
        // after the update that reaches it, so that one is read again.
        const __noteTime = (tl) => {
            const t = tl.time();
            if (!__jumping && __lastTime !== null && t < __lastTime - 1e-6) __transport.epoch++;
            __lastTime = t;
            __transport.time = t;
            if (__transport.playing && t >= __finiteDuration(tl) - 1e-6) Promise.resolve().then(__syncTransport);
        };

        // THE MEDIA FOLLOWER (window.__vos__.media): how a playing video or
        // sound is kept on this clock. A program that finds it calls it;
        // one that does not keeps the rule it was compiled with.
        ${MEDIA_FOLLOWER_SRC}

        // THE MEDIA GOVERNOR: the same rule for a take stored before there
        // was a follower, which will never call it. Of that program's
        // currentTime assignments to a PLAYING element, the document
        // decides which become seeks (./mediaGovernor.ts).
        ${MEDIA_GOVERNOR_SRC}

        // The transport reports the LIVE timeline. A data swap can rebuild the
        // content and its timeline in place (a bound split text, a program
        // without onFrame), and the rebuild carries this callback over to the
        // new timeline: read through the closure, it reported the killed one,
        // frozen where it stopped, while every seek moved the new one.
        const __liveTimeline = (fallback) => (__current && __current.timeline) || fallback;
        const __postUpdate = (tl) => {
            // Seconds are the transport currency; progress kept for legacy hosts.
            __post({ type: 'UPDATE', progress: tl.progress(), time: tl.time(), duration: __finiteDuration(tl) });
        };
        const __attachProgress = (tl, myEpoch) => {
            if (!tl) return;
            const existing = tl.eventCallback('onUpdate');
            tl.eventCallback('onUpdate', () => {
                if (existing) existing();
                if (myEpoch !== __epoch) return;
                const live = __liveTimeline(tl);
                __noteTime(live);
                __postUpdate(live);
            });
        };

        // After a data swap: a rebuilt timeline is a fresh recording, so the
        // host's tween edits are applied to it again (as a warm load does), and
        // the host hears where it is and how long it now runs.
        const __afterDataSwap = (before) => {
            const tl = __current && __current.timeline;
            if (!tl || tl === before) return;
            if (__tweenEdits && __tweenEdits.length && typeof tl.applyEdits === 'function') {
                try { tl.applyEdits(__tweenEdits); } catch (e) {}
                const dur = __finiteDuration(tl);
                tl.seek(Math.max(0, Math.min(tl.time(), dur)), false);
            }
            __postUpdate(tl);
        };

        // Warm load / swap. Preserves transport (playhead, playing, rate) across swaps so
        // editing the program does not flash or replay from 0.
        const __load = async (payload) => {
            const myEpoch = ++__epoch;

            // snapshot transport from the outgoing instance
            let prev = null;
            if (__current && __current.timeline) {
                const tl = __current.timeline;
                prev = { time: tl.time(), paused: tl.paused(), rate: tl.timeScale() };
            }
            if (__current && __current.cleanup) { try { __current.cleanup(); } catch (e) {} }
            __current = null;

            __takeBlobs(payload && payload.blobs);
            const data = (payload && payload.data != null) ? __withBlobs(payload.data) : __data;
            __data = data;
            const stackData = (payload && payload.stack != null) ? __withBlobs(payload.stack) : __stackData;
            __stackData = stackData;
            if (payload && payload.assets != null) __assets = payload.assets;
            if (payload && payload.tweenEdits != null) __tweenEdits = payload.tweenEdits;
            if (__stackUnsub) { try { __stackUnsub(); } catch (e) {} __stackUnsub = null; }

            let initVos;
            try {
                initVos = await __importModule(payload.code != null ? payload.code : payload.url);
            } catch (e) { __post({ type: 'ERROR', error: String((e && e.message) || e) }); return; }
            if (myEpoch !== __epoch) return;

            const deps = __deps();
            if (data != null) deps.data = data;
            if (stackData != null) deps.stack = stackData;
            if (__assets != null) deps.assets = __assets;

            let result;
            try {
                result = await initVos(document.body, deps);
            } catch (e) { __post({ type: 'ERROR', error: String((e && e.message) || e) }); return; }
            if (myEpoch !== __epoch) { try { result.cleanup && result.cleanup(); } catch (e) {} return; }

            __current = result;
            window.$fx = result;

            if (result.assetsReady && typeof result.assetsReady.then === 'function') {
                try { await result.assetsReady; } catch (e) {}
                if (myEpoch !== __epoch) return;
            }

            const tl = result.timeline;
            if (tl) tl.pause();
            // Protocol 8: the overlay a host handed us survives the warm swap
            // the way data does — applied to the fresh recording.
            if (tl && __tweenEdits && typeof tl.applyEdits === 'function') { try { tl.applyEdits(__tweenEdits); } catch (e) {} }
            __attachProgress(tl, myEpoch);
            if (result.stack && result.stack.onError) {
                __stackUnsub = result.stack.onError((e) => { if (myEpoch === __epoch) __post({ type: 'STACK_ERROR', id: e.id, error: e.error }); });
            }
            __post({ type: 'READY', duration: __finiteDuration(tl), canSetDuration: !!result.setDuration, stack: result.stack ? result.stack.ids : [], retime: !!result.retime, canRetimeTweens: !!(tl && typeof tl.applyEdits === 'function') });

            // A load is a jump of the clock, whatever it restores.
            __jump(() => {
                if (!tl) return;
                if (prev) {
                    // warm swap: restore where the user was
                    tl.timeScale(prev.rate);
                    const dur = __finiteDuration(tl);
                    tl.seek(dur > 0 ? Math.min(prev.time, dur) : 0, false);
                    if (!prev.paused) tl.play();
                } else if (payload && payload.autoplay) {
                    tl.play();
                }
            });
            __lastTime = tl ? tl.time() : null;
            __transport.time = tl ? tl.time() : 0;
            // The program's own setup may have reset isPaused; the clock decides.
            __syncTransport();
        };

        window.addEventListener('message', (e) => {
            // Commands come from the host that framed this document (or from
            // a script of its own): a window that merely holds a reference
            // to this one drives nothing.
            if (e.source !== window.parent && e.source !== window) return;
            const msg = e.data || {};
            switch (msg.type) {
                case 'LOAD': __load(msg); break;
                case 'SET_DATA': {
                    const before = __current && __current.timeline;
                    __takeBlobs(msg.blobs);
                    const data = __withBlobs(msg.data);
                    if (msg.target != null) {
                        __stackData = Object.assign({}, __stackData || {}, { [msg.target]: data });
                        if (__current && __current.setData) __current.setData(data, msg.target);
                    } else {
                        __data = data;
                        if (__current && __current.setData) __current.setData(data);
                    }
                    __afterDataSwap(before);
                    break;
                }
                case 'CAPTURE_FRAME': {
                    // The frame as drawn, handed back as a Blob (a structured
                    // clone shares it): a host on another origin cannot read
                    // this document's canvas itself.
                    const canvas = document.querySelector('canvas');
                    const done = (blob) => __post({ type: 'FRAME', requestId: msg.requestId, blob: blob || null });
                    if (!canvas) { done(null); break; }
                    try { canvas.toBlob((b) => done(b), msg.format || 'image/png'); } catch (e) { done(null); }
                    break;
                }
                case 'GET_STACK_STATE':
                    __post({ type: 'STACK_STATE', requestId: msg.requestId, entries: (__current && __current.stack) ? __current.stack.state() : [] });
                    break;
                case 'SET_MUTED':
                    if (window.__vos__?.setGlobalMuted) window.__vos__.setGlobalMuted(!!msg.muted);
                    else { window.__vos__ = window.__vos__ || {}; window.__vos__.isMuted = !!msg.muted; }
                    break;
                case 'SET_TWEEN_EDITS': {
                    __tweenEdits = Array.isArray(msg.edits) ? msg.edits : [];
                    const tl = __current && __current.timeline;
                    if (tl && typeof tl.applyEdits === 'function') {
                        try { tl.applyEdits(__tweenEdits); } catch (e) { __post({ type: 'ERROR', error: String((e && e.message) || e) }); break; }
                        // Repaint the frame under the playhead (clamped to the new length)
                        // and tell the host what the timeline is now.
                        const dur = __finiteDuration(tl);
                        tl.seek(Math.max(0, Math.min(tl.time(), dur)), false);
                        __post({ type: 'UPDATE', progress: tl.progress(), time: tl.time(), duration: dur });
                    }
                    break;
                }
                case 'PLAY':
                    __wantsPlay = true;
                    if (__current && __current.timeline) __current.timeline.play();
                    __syncTransport();
                    break;
                case 'PAUSE':
                    __wantsPlay = false;
                    if (__current && __current.timeline) __current.timeline.pause();
                    __syncTransport();
                    break;
                // A seek moves the playhead and nothing else: a playing
                // timeline plays on from the new moment, a paused one stays
                // paused, as an HTMLMediaElement does.
                case 'SEEK': {
                    const tl = __current && __current.timeline;
                    __jump(() => { if (tl) tl.progress(msg.value); });
                    __syncTransport();
                    break;
                }
                case 'SEEK_TIME': {
                    const tl = __current && __current.timeline;
                    __jump(() => {
                        if (!tl) return;
                        const dur = __finiteDuration(tl);
                        tl.seek(Math.max(0, Math.min(Number(msg.value) || 0, dur)), false);
                    });
                    __syncTransport();
                    break;
                }
                case 'PLAY_SPEED':
                    if (__current && __current.timeline) __current.timeline.timeScale(msg.value);
                    __syncTransport();
                    break;
                case 'SET_DURATION': {
                    if (__current && __current.setDuration) {
                        __current.setDuration(msg.value);
                        const tl = __current.timeline;
                        if (tl) __post({ type: 'UPDATE', progress: tl.progress(), time: tl.time(), duration: __finiteDuration(tl) });
                    }
                    break;
                }${editorMessageCases(editor)}
            }
        });
${editorExtension(editor)}
        // Legacy boot: code baked via window.USER_CODE_BLOB_URL auto-loads (+autoplays,
        // matching the previous standalone behavior). New hosts send a LOAD message.
        if (window.USER_CODE_BLOB_URL) {
            __load({ url: window.USER_CODE_BLOB_URL, autoplay: true });
        }
        __post({ type: 'BRIDGE_READY', protocol: ${VOS_BRIDGE_PROTOCOL}, editor: ${editor} });`
}

// ---------------------------------------------------------------------------
// Editor-mode bridge extension (playback + { editor: true } only)
//
// Element picking and ephemeral property overrides for host-side editors:
// selection chrome lives in the HOST's DOM (crisper, easier to style); the
// player only answers geometry questions and previews prop gestures. Durable
// element edits are config/document patches committed by the host (T3).
// ---------------------------------------------------------------------------

function editorMessageCases(editor: boolean): string {
  if (!editor) return ''
  return `
                case 'GET_ELEMENT_RECTS':
                    __post({ type: 'ELEMENT_RECTS', requestId: msg.requestId ?? null, rects: __editorApi.getRects() });
                    break;
                case 'HIT_TEST':
                    __post({ type: 'HIT_RESULT', requestId: msg.requestId ?? null, id: __editorApi.hitTest(msg.x, msg.y) });
                    break;
                case 'SET_ELEMENT_PROPS':
                    __editorApi.setProps(msg.id, msg.props);
                    break;
                case 'REGISTER_FONTS':
                    __editorApi.registerFonts(msg.fonts);
                    break;
                case 'SET_OBJECT_PROPS':
                    __editorApi.setObjectProps(msg.id, msg.props);
                    break;
                case 'OBJECT_HIT_TEST':
                    __post({ type: 'OBJECT_HIT_RESULT', requestId: msg.requestId ?? null, id: __editorApi.objectHitTest(msg.x, msg.y) });
                    break;
                case 'OBJECT_BOUNDS':
                    __post({ type: 'OBJECT_RECT', requestId: msg.requestId ?? null, id: msg.id, rect: __editorApi.objectRect(msg.id) });
                    break;`
}

/** @internal Exported for the picking tests; not part of the package API. */
export function editorExtension(editor: boolean): string {
  if (!editor) return ''
  return `
        const __editorApi = (() => {${ELEMENT_PICK_JS}
            const raycaster = new THREE.Raycaster();
            const ndc = new THREE.Vector2();
            const v3 = new THREE.Vector3();

            const canvasRect = () => {
                const canvas = document.querySelector('canvas');
                return canvas ? canvas.getBoundingClientRect()
                    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
            };

            // Element instances of the running program: [{ id, inst, order }] in
            // config order (Map preserves insertion order).
            const instances = () => {
                const out = [];
                if (__current && __current.elements) {
                    let order = 0;
                    __current.elements.forEach((inst, id) => {
                        if (inst && inst.mesh) out.push({ id, inst, order: order++ });
                    });
                }
                return out;
            };

            // Project a mesh's local bounding box through the overlay camera into
            // viewport CSS px. Corner projection is robust to animated transforms
            // (scale/rotation via the props proxy) — no pixel-space assumptions.
            const meshRect = (mesh, cam, rect) => {
                if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
                const bb = mesh.geometry.boundingBox;
                mesh.updateWorldMatrix(true, false);
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                for (let ci = 0; ci < 8; ci++) {
                    v3.set(ci & 1 ? bb.max.x : bb.min.x, ci & 2 ? bb.max.y : bb.min.y, ci & 4 ? bb.max.z : bb.min.z);
                    v3.applyMatrix4(mesh.matrixWorld).project(cam);
                    const px = rect.left + ((v3.x + 1) / 2) * rect.width;
                    const py = rect.top + ((1 - v3.y) / 2) * rect.height;
                    if (px < minX) minX = px; if (px > maxX) maxX = px;
                    if (py < minY) minY = py; if (py > maxY) maxY = py;
                }
                return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
            };

            // One plane's corners on screen, top-left first and clockwise:
            // where the element really is when it is rotated or scaled (the
            // box only bounds it).
            const meshQuad = (mesh, cam, rect) => {
                if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
                const bb = mesh.geometry.boundingBox;
                mesh.updateWorldMatrix(true, false);
                const at = (x, y) => {
                    v3.set(x, y, 0).applyMatrix4(mesh.matrixWorld).project(cam);
                    return [rect.left + ((v3.x + 1) / 2) * rect.width, rect.top + ((1 - v3.y) / 2) * rect.height];
                };
                return [at(bb.min.x, bb.max.y), at(bb.max.x, bb.max.y), at(bb.max.x, bb.min.y), at(bb.min.x, bb.min.y)];
            };

            const getRects = () => {
                const cam = __current && __current.overlayCamera;
                if (!cam) return [];
                cam.updateMatrixWorld();
                const rect = canvasRect();
                // The box spans EVERY mesh of the element (a split word's
                // units, seen or not yet, so a typewriter's box is the word);
                // visible says whether any of them shows right now.
                return instances().map(({ id, inst }) => {
                    const meshes = __elementMeshes(inst);
                    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                    for (const m of meshes) {
                        const r = meshRect(m, cam, rect);
                        if (r.x < minX) minX = r.x;
                        if (r.y < minY) minY = r.y;
                        if (r.x + r.width > maxX) maxX = r.x + r.width;
                        if (r.y + r.height > maxY) maxY = r.y + r.height;
                    }
                    const out = {
                        id,
                        x: minX, y: minY, width: maxX - minX, height: maxY - minY,
                        visible: meshes.some(__meshSeen),
                    };
                    // An element drawn as ONE plane also says where its
                    // corners are; a split word is many planes and has none.
                    if (meshes.length === 1) out.quad = meshQuad(meshes[0], cam, rect);
                    return out;
                });
            };

            const hitTest = (x, y) => {
                const cam = __current && __current.overlayCamera;
                if (!cam) return null;
                cam.updateMatrixWorld();
                const rect = canvasRect();
                ndc.set(((x - rect.left) / rect.width) * 2 - 1, -(((y - rect.top) / rect.height) * 2 - 1));
                raycaster.setFromCamera(ndc, cam);
                const byMesh = new Map();
                const meshes = [];
                // Only what shows is under the pointer: a press goes through
                // an element that is hidden or faded out at this moment.
                for (const { id, inst, order } of instances()) {
                    const z = (inst.config && inst.config.zIndex) ?? 100;
                    for (const m of __elementMeshes(inst)) {
                        if (!__meshSeen(m)) continue;
                        byMesh.set(m, { id, z, order });
                        meshes.push(m);
                    }
                }
                // Topmost wins: overlay groups render in ascending zIndex with depth
                // cleared between groups, so pick by (zIndex, config order) — ray
                // distance is meaningless across cleared depth.
                let best = null;
                for (const hit of raycaster.intersectObjects(meshes, false)) {
                    const m = byMesh.get(hit.object);
                    if (m && (!best || m.z > best.z || (m.z === best.z && m.order > best.order))) best = m;
                }
                return best ? best.id : null;
            };

            // Ephemeral gesture preview via the element props proxy. Does NOT
            // survive a LOAD — the durable edit is the host's config patch.
            const setProps = (id, props) => {
                const inst = __current && __current.elements && __current.elements.get(id);
                if (inst && inst.props && props) Object.assign(inst.props, props);
            };

            // Faces a host needs on the page BEFORE the program declares them
            // (protocol 10): a weight previewed in an edit that is not yet
            // committed would be faked from the regular face until the
            // commit's reload. Each is registered once, like the program's
            // own, and every text element is drawn again when one lands,
            // since a face that arrives after a paint replaces a fallback.
            const fontsSeen = new Set();
            const redrawText = () => {
                if (!__current || !__current.elements) return;
                __current.elements.forEach((inst) => {
                    if (inst && inst.refreshRaster) inst.refreshRaster();
                });
            };
            const registerFonts = (list) => {
                const Face = window.FontFace;
                if (!Face || !document.fonts || !Array.isArray(list)) return;
                for (const f of list) {
                    if (!f || typeof f.family !== 'string' || !f.family || typeof f.url !== 'string' || !f.url) continue;
                    const key = f.family + '|' + (f.weight != null ? f.weight : 'normal') + '|' + (f.style || 'normal') + '|' + f.url;
                    if (fontsSeen.has(key)) continue;
                    fontsSeen.add(key);
                    try {
                        const face = new Face(f.family, 'url(' + f.url + ')', {
                            weight: f.weight != null ? String(f.weight) : 'normal',
                            style: f.style || 'normal',
                        });
                        document.fonts.add(face);
                        face.load().then(redrawText).catch(() => {});
                    } catch (e) {}
                }
            };

            // World-space objects (protocol 3): raycast against the MAIN camera
            // — objects live in the 3D scene with real depth, so nearest hit
            // wins (unlike overlay elements, whose depth is cleared per group).
            const objectHitTest = (x, y) => {
                const cam = __current && __current.camera;
                const objs = __current && __current.objects;
                if (!cam || !objs || objs.size === 0) return null;
                cam.updateMatrixWorld();
                const rect = canvasRect();
                ndc.set(((x - rect.left) / rect.width) * 2 - 1, -(((y - rect.top) / rect.height) * 2 - 1));
                raycaster.setFromCamera(ndc, cam);
                const roots = [];
                const byRoot = new Map();
                objs.forEach((inst, id) => {
                    if (inst && inst.root && inst.root.visible !== false) {
                        roots.push(inst.root);
                        byRoot.set(inst.root, id);
                    }
                });
                const hits = raycaster.intersectObjects(roots, true);
                for (const hit of hits) {
                    // Walk up to the registered root (GLB hits land on child meshes).
                    let node = hit.object;
                    while (node && !byRoot.has(node)) node = node.parent;
                    if (node) return byRoot.get(node);
                }
                return null;
            };

            // A declarative object's screen rect: its WORLD bounding box (the
            // whole subtree — a GLB is a group of meshes) projected through the
            // main camera, corner by corner, like meshRect does for an element.
            const box3 = new THREE.Box3();
            const objectRect = (id) => {
                const cam = __current && __current.camera;
                const inst = __current && __current.objects && __current.objects.get(id);
                if (!cam || !inst || !inst.root || inst.root.visible === false) return null;
                cam.updateMatrixWorld();
                inst.root.updateWorldMatrix(true, true);
                box3.setFromObject(inst.root);
                if (box3.isEmpty()) return null;
                const rect = canvasRect();
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                for (let ci = 0; ci < 8; ci++) {
                    v3.set(ci & 1 ? box3.max.x : box3.min.x, ci & 2 ? box3.max.y : box3.min.y, ci & 4 ? box3.max.z : box3.min.z);
                    v3.project(cam);
                    const px = rect.left + ((v3.x + 1) / 2) * rect.width;
                    const py = rect.top + ((1 - v3.y) / 2) * rect.height;
                    if (px < minX) minX = px; if (px > maxX) maxX = px;
                    if (py < minY) minY = py; if (py > maxY) maxY = py;
                }
                return { id, x: minX, y: minY, width: maxX - minX, height: maxY - minY, visible: true };
            };

            // Ephemeral object prop override — mirrored onto the mesh by the
            // render loop's __syncObjects pass. Cleared by LOAD like element props.
            const setObjectProps = (id, props) => {
                const inst = __current && __current.objects && __current.objects.get(id);
                if (inst && inst.props && props) {
                    Object.assign(inst.props, props);
                    if (__current.__syncObjects) __current.__syncObjects();
                }
            };

            window.addEventListener('resize', () => {
                __post({ type: 'ELEMENT_RECTS', requestId: null, rects: getRects() });
            });

            return { getRects, hitTest, setProps, registerFonts, objectHitTest, objectRect, setObjectProps };
        })();`
}

// ---------------------------------------------------------------------------
// Mode: capture-video (deterministic via mediabunny)
// Uses mediabunny's CanvasSource for frame-by-frame WebCodecs encoding,
// matching the same pattern as the client-side videoExport.ts.
// Requires secure context (https:// origin) for WebCodecs APIs.
// The server achieves this via page.route() + page.goto('https://...').
// ---------------------------------------------------------------------------

function generateCaptureVideoBody(
  animationCode: string,
  capture: NonNullable<RenderTemplateOptions['capture']>,
  elementsBlock: string,
): string {
  const { width, height, duration, fps, format = 'webm' } = capture
  const transformedCode = transformModuleCode(animationCode, 'server')

  const totalFrames = Math.ceil(duration * fps)
  const startFrame = capture.range?.startFrame ?? 0
  const endFrame = capture.range?.endFrame ?? totalFrames
  if (capture.range) {
    if (
      !Number.isInteger(startFrame) ||
      !Number.isInteger(endFrame) ||
      startFrame < 0 ||
      endFrame <= startFrame ||
      endFrame > totalFrames
    ) {
      throw new Error(
        `capture.range must satisfy 0 <= startFrame < endFrame <= ${totalFrames} ` +
          `(ceil(duration * fps)); got [${startFrame}, ${endFrame})`,
      )
    }
  }

  // Format-specific configuration. Encoder settings may be pinned explicitly
  // so multi-segment renders share one configuration.
  const isMp4 = format === 'mp4'
  const codec = capture.encoder?.codec ?? (isMp4 ? 'avc' : 'vp9')
  const bitrate =
    capture.encoder?.bitrate !== undefined
      ? String(capture.encoder.bitrate)
      : 'QUALITY_HIGH'
  const formatSetup = `const { Output, CanvasSource, BufferTarget, ${isMp4 ? 'Mp4OutputFormat' : 'WebMOutputFormat'}, QUALITY_HIGH } = await import('mediabunny');
            const output = new Output({
              format: new ${isMp4 ? 'Mp4OutputFormat' : 'WebMOutputFormat'}(),
              target: new BufferTarget(),
            });
            const videoSource = new CanvasSource(canvas, {
              codec: ${JSON.stringify(codec)},
              bitrate: ${bitrate},${
                capture.encoder?.contentHint
                  ? `
              contentHint: ${JSON.stringify(capture.encoder.contentHint)},`
                  : ''
              }
            });`
  const mimeType = isMp4 ? 'video/mp4' : 'video/webm'

  const dataJson = capture.data ? JSON.stringify(capture.data) : 'null'
  const stackJson = capture.stack ? JSON.stringify(capture.stack) : 'null'
  const assetsJson = capture.assets ? JSON.stringify(capture.assets) : 'null'
  const audioProducerBlock = capture.audioProducerCode
    ? `
        // Host-supplied audio producer (defines window.__vosAudioProducer__)
        ${capture.audioProducerCode}`
    : ''

  // Audio plumbing is emitted only when a producer is supplied — pages
  // without one carry zero audio code.
  const audioSetup = capture.audioProducerCode
    ? `
            // Host audio (before the frame loop so a producer failure aborts
            // early instead of wasting the render). Null buffer = video-only.
            const audioBuffer = window.__vosAudioProducer__
              ? await window.__vosAudioProducer__({
                  data: __captureData,
                  duration: ${duration},
                  sampleRate: 48000,
                })
              : null;
            let audioSource = null;
            if (audioBuffer) {
              const { AudioBufferSource, canEncodeAudio } = await import('mediabunny');
              // AAC first for mp4 (compatibility), Opus fallback — AAC
              // encode is unavailable on some platforms (e.g. Linux).
              const preferred = ${JSON.stringify(isMp4 ? 'aac' : 'opus')};
              const audioCodec =
                preferred === 'aac' && !(await canEncodeAudio('aac')) ? 'opus' : preferred;
              audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH });
              output.addAudioTrack(audioSource);
            }
`
    : ''
  const audioFeed = capture.audioProducerCode
    ? `
            if (audioSource && audioBuffer) {
              await audioSource.add(audioBuffer);
              audioSource.close();
            }
`
    : ''

  return `
        // Make THREE and gsap available globally for animation code
        window.THREE = THREE;
        window.gsap = gsap;

${elementsBlock}
${audioProducerBlock}

        // Deterministic capture: compositions must SEEK their videos, never
        // play them (same contract as the client-side exporter).
        window.__vos__.isPaused = true;

        // Runtime inputs for data-dependent compositions (ctx.data).
        const __captureData = ${dataJson};
        const __captureStack = ${stackJson};
        const __captureAssets = ${assetsJson};

        // Override window dimensions
        Object.defineProperty(window, 'innerWidth', { value: ${width}, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: ${height}, configurable: true });

        // Animation code (transformed) — await the async IIFE so initVos is ready
        try {
          await ${inlineScriptSafe(transformedCode)}
        } catch (codeError) {
          console.error('Animation code error:', codeError);
          window.__renderComplete = { success: false, error: 'Animation code error: ' + codeError.message };
        }

        // Main capture function
        async function main() {
          try {
            const deps = {
              THREE,
              gsap,
              resolution: {
                width: ${width},
                height: ${height},
                pixelRatio: 1,
                drawingBufferWidth: ${width},
                drawingBufferHeight: ${height}
              }
            };
            if (__captureData != null) deps.data = __captureData;
            if (__captureStack != null) deps.stack = __captureStack;
            if (__captureAssets != null) deps.assets = __captureAssets;

            // Initialize animation
            const initFn = window.initVos || window.initAnimation;
            if (!initFn) {
              throw new Error('Animation must export initVos or initAnimation');
            }

            const result = await initFn(document.body, deps);
            if (result.assetsReady) await result.assetsReady;
            const { timeline, cleanup } = result;

            // Pause initially
            timeline.pause();
            timeline.seek(0, false);

            // Find canvas
            const canvas = document.querySelector('canvas');
            if (!canvas) {
              throw new Error('No canvas found');
            }

            // Set exact dimensions
            canvas.width = ${width};
            canvas.height = ${height};
            canvas.style.width = '${width}px';
            canvas.style.height = '${height}px';

            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

            // Setup mediabunny output
            ${formatSetup}

            output.addVideoTrack(videoSource, { frameRate: ${fps} });
${audioSetup}
            await output.start();
${audioFeed}

            // Frames [startFrame, endFrame) — evaluated at global composition
            // time, captured with segment-local timestamps (the file starts
            // at t=0 regardless of where the range sits on the timeline).
            const startFrame = ${startFrame};
            const endFrame = ${endFrame};
            const wvr = () => (window.__vos__.waitForVideosReady ? window.__vos__.waitForVideosReady() : null);
            const pendingDecodes = () => (window.__vos__.pendingDecodes ? window.__vos__.pendingDecodes.size : 0);
            // Fast path (engine >=0.11): drive the engine tick directly
            // instead of waiting for the compositor's vsync-locked rAF —
            // removes a 1-2 frame-interval floor per captured frame. Older
            // compiled artifacts (no renderFrame) keep the rAF path.
            if (result.renderFrame && result.stopRenderLoop) {
              // Driving frames directly — stop the internal rAF loop or
              // every captured frame renders twice.
              result.stopRenderLoop();
            }
            const runFrame = result.renderFrame
              ? () => { result.renderFrame(); return Promise.resolve(); }
              : () => new Promise(r => requestAnimationFrame(r));
            // Frame prep: programs that know which source moment a frame
            // needs (a screen recording's card) register the decode BEFORE
            // the paint, so the first paint draws the right frame. Read
            // once after init — the program registered its hooks in setup.
            const framePrep = ${capture.prepareFrame === false ? 'null' : '(window.__vos__ && window.__vos__.framePrep) || null'};

            // Where the loop's wall clock goes, per phase, in ms — reported
            // beside progress so a host can tell a decode-bound render from
            // a paint-bound one from an encode-bound one (the main thread's
            // sampler cannot: every one of these is a wait on another
            // thread). seek = timeline + frame prep; settle = decodes;
            // paint = the engine tick(s); drain = gl.finish; encode =
            // readback + encoder backpressure.
            const loop = { seek: 0, settle: 0, paint: 0, drain: 0, encode: 0, frames: 0 };
            for (let frame = startFrame; frame < endFrame; frame++) {
              const time = frame / ${fps};
              let tp = performance.now();
              timeline.seek(time, false);
              if (framePrep) for (const prep of framePrep.values()) prep(time);
              let tn = performance.now(); loop.seek += tn - tp; tp = tn;
              // Two-phase video settle (same as the client exporter): wait for
              // seeked decodes, render, then re-check decodes the render
              // itself triggered (none, when frame prep met them).
              await wvr();
              tn = performance.now(); loop.settle += tn - tp; tp = tn;
              await runFrame();
              tn = performance.now(); loop.paint += tn - tp; tp = tn;
              if (pendingDecodes() > 0) {
                await wvr();
                tn = performance.now(); loop.settle += tn - tp; tp = tn;
                await runFrame();
                tn = performance.now(); loop.paint += tn - tp; tp = tn;
              }
              if (gl && ${capture.drainGpu === false ? 'false' : 'true'}) gl.finish();
              tn = performance.now(); loop.drain += tn - tp; tp = tn;

              await videoSource.add((frame - startFrame) / ${fps}, 1 / ${fps});
              tn = performance.now(); loop.encode += tn - tp;
              loop.frames = frame - startFrame + 1;
              window.__renderProgress = { framesDone: frame - startFrame + 1, totalFrames: endFrame - startFrame, loop };
            }

            await output.finalize();

            const buffer = output.target.buffer;
            if (!buffer) {
              throw new Error('Export failed: output buffer is null');
            }

            // Cleanup before the (potentially slow) result handoff
            if (cleanup) cleanup();

            const uploadUrl = ${JSON.stringify(capture.uploadUrl ?? null)};
            let uploadError = null;
            if (uploadUrl) {
              try {
                const res = await fetch(uploadUrl, {
                  method: 'PUT',
                  headers: { 'Content-Type': '${mimeType}' },
                  body: buffer,
                });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                window.__renderComplete = { success: true, uploaded: true, size: buffer.byteLength };
                return;
              } catch (e) {
                // Fall back to embedding so the render is never lost; the
                // host reads uploadError and decides.
                uploadError = String((e && e.message) || e);
              }
            }

            // Convert to base64 in 32K slices — per-byte string concat is
            // quadratic-ish and made large fallbacks slower than the render.
            const bytes = new Uint8Array(buffer);
            let binary = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
              binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            }
            const base64Data = 'data:${mimeType};base64,' + btoa(binary);

            // Signal completion (built fully before assignment — hosts poll
            // __renderComplete and must never observe a half-written result)
            const complete = {
              success: true,
              data: base64Data,
              size: bytes.length
            };
            if (uploadError) complete.uploadError = uploadError;
            window.__renderComplete = complete;

          } catch (error) {
            console.error('Render error:', error);
            window.__renderComplete = {
              success: false,
              error: error.message
            };
          }
        }

        // Only run main if animation code loaded successfully
        if (!window.__renderComplete) main();`
}

// ---------------------------------------------------------------------------
// Mode: capture-thumbnail (single frame to WebP or PNG)
// ---------------------------------------------------------------------------

function generateCaptureThumbnailBody(
  animationCode: string,
  capture: NonNullable<RenderTemplateOptions['capture']>,
  elementsBlock: string,
): string {
  const { width, height } = capture
  const thumbnailTime = capture.thumbnailTime ?? 0.5
  // PNG takes no quality: it is the drawing buffer as painted.
  const encodeCall =
    capture.thumbnailFormat === 'png'
      ? "canvas.toDataURL('image/png')"
      : "canvas.toDataURL('image/webp', 0.85)"
  const dataJson = capture.data ? JSON.stringify(capture.data) : 'null'
  const stackJson = capture.stack ? JSON.stringify(capture.stack) : 'null'
  const assetsJson = capture.assets ? JSON.stringify(capture.assets) : 'null'
  const transformedCode = transformModuleCode(animationCode, 'server')

  return `
        // Make THREE and gsap available globally for animation code
        window.THREE = THREE;
        window.gsap = gsap;

${elementsBlock}

        // Override window dimensions
        Object.defineProperty(window, 'innerWidth', { value: ${width}, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: ${height}, configurable: true });

        // Animation code (transformed) — await the async IIFE so initVos is ready
        try {
          await ${inlineScriptSafe(transformedCode)}
        } catch (codeError) {
          console.error('Animation code error:', codeError);
          window.__renderComplete = { success: false, error: 'Animation code error: ' + codeError.message };
        }

        // Main thumbnail capture function
        async function main() {
          try {
            const deps = {
              THREE,
              gsap,
              resolution: {
                width: ${width},
                height: ${height},
                pixelRatio: 1,
                drawingBufferWidth: ${width},
                drawingBufferHeight: ${height}
              }
            };
            const __captureData = ${dataJson};
            const __captureStack = ${stackJson};
            const __captureAssets = ${assetsJson};
            if (__captureData != null) deps.data = __captureData;
            if (__captureStack != null) deps.stack = __captureStack;
            if (__captureAssets != null) deps.assets = __captureAssets;

            // Initialize animation
            const initFn = window.initVos || window.initAnimation;
            if (!initFn) {
              throw new Error('Animation must export initVos or initAnimation');
            }

            const result = await initFn(document.body, deps);
            if (result.assetsReady) await result.assetsReady;
            const { timeline, cleanup } = result;

            // Seek to thumbnail time
            timeline.pause();
            timeline.seek(${thumbnailTime}, false);

            // The capture-video loop's shape, for one frame: a program that
            // knows which source moment the frame needs registers its
            // decodes BEFORE the paint (frame prep), the decodes are
            // awaited, the frame is painted, and if the paint itself asked
            // for more (a program without the hook), wait and paint once
            // more. One rAF after a cold seek used to capture whatever the
            // element had decoded, the first frame of a video seeked for
            // the first time.
            const wvr = () => (window.__vos__ && window.__vos__.waitForVideosReady ? window.__vos__.waitForVideosReady() : null);
            const pendingDecodes = () => (window.__vos__ && window.__vos__.pendingDecodes ? window.__vos__.pendingDecodes.size : 0);
            const framePrep = ${capture.prepareFrame === false ? 'null' : '(window.__vos__ && window.__vos__.framePrep) || null'};
            if (framePrep) for (const prep of framePrep.values()) prep(${thumbnailTime});
            await wvr();
            if (result.renderFrame && result.stopRenderLoop) result.stopRenderLoop();
            const runFrame = result.renderFrame
              ? () => { result.renderFrame(); return Promise.resolve(); }
              : () => new Promise(r => requestAnimationFrame(r));
            await runFrame();
            if (pendingDecodes() > 0) {
              await wvr();
              await runFrame();
            }

            // Find canvas and ensure GPU is done
            const canvas = document.querySelector('canvas');
            if (!canvas) {
              throw new Error('No canvas found');
            }

            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
            if (gl) gl.finish();

            // Capture the frame
            const dataUrl = ${encodeCall};

            // Cleanup
            if (cleanup) cleanup();

            // Signal completion
            window.__renderComplete = {
              success: true,
              data: dataUrl
            };

          } catch (error) {
            console.error('Thumbnail error:', error);
            window.__renderComplete = {
              success: false,
              error: error.message
            };
          }
        }

        // Only run main if animation code loaded successfully
        if (!window.__renderComplete) main();`
}
