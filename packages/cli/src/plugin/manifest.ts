/**
 * The verb manifest of the take pipeline and the vos.so verbs — what
 * `vos help` lists under the engine verbs. It kept the shape a separately
 * installed plugin once handed the host (name + host range), so a script
 * reading it keeps working.
 */
export interface PluginVerb {
  name: string
  summary: string
}

export interface PluginManifest {
  name: string
  /** Host versions this plugin speaks the run(argv) contract with. */
  hostRange: string
  verbs: PluginVerb[]
}

export const manifest: PluginManifest = {
  name: '@vosjs/cli',
  hostRange: '>=0.9.0',
  verbs: [
    {
      name: 'create',
      summary: 'record + auto-plan + render, one command (--strict)',
    },
    {
      name: 'record',
      summary:
        "drive actions.json into a take (screencast + cursor track); --app <name> records a desktop app's window (macOS): performed as you or your agent work it, or scripted with --actions",
    },
    {
      name: 'look',
      summary:
        "see a page before scripting it (signed in, like record): a screenshot + every control in view with one proposed stable selector; --app <name> does the same for a desktop app's window (macOS)",
    },
    {
      name: 'encode',
      summary:
        'finish a take whose recording was never written: encode the frames it still holds into recording.webm (nothing is recorded again)',
    },
    {
      name: 'plan',
      summary:
        'plan zoom/cursor effects into doc.json (wand contract); --reuse re-times a previous cut onto a re-recording',
    },
    {
      name: 'render',
      summary: 'render a take directory (engine configs render in the host)',
    },
    {
      name: 'frames',
      summary:
        'PNG stills at output times / zoom apexes (each checked against its zoom-off twin) / moments / exact sizes',
    },
    {
      name: 'check-video',
      summary:
        'check a rendered file: facts, scene changes, loudness, first and last frames',
    },
    {
      name: 'deliver',
      summary:
        'render a take to release video destinations (YouTube, X, Shorts/LinkedIn, GitHub) + verified kit.json',
    },
    {
      name: 'digest',
      summary:
        'see a recording before cutting it: moments (clicks, typing, scrolls, idle, scenes) + footage frames + crops, in doc units',
    },
    {
      name: 'zoom',
      summary:
        'aim a zoom at a recorded element or a rect: fits the level, writes cx/cy and says where the target lands in the frame',
    },
    { name: 'open', summary: 'serve the take into the vos.so studio' },
    {
      name: 'validate',
      summary:
        "lint actions.json (--app for a desktop app's script that does not name its app), a take dir (doc.json semantics), or re-measure a kit.json against the channel specs",
    },
    {
      name: 'actions',
      summary:
        'from-agent-browser: turn an agent-browser walk (steps.jsonl) into actions.json; what cannot follow is named',
    },
    {
      name: 'ingest',
      summary:
        'a take from a recording someone else made, with its cursor track from a trace beside it (Playwright trace.zip, stamped records, CSV); without one nothing is planned',
    },
    {
      name: 'join',
      summary:
        'several takes and video files as one take: each next input a media, its spans tagged, its layers moved to where it starts; --captions anchors every step caption',
    },
    {
      name: 'score',
      summary:
        "a music track as the film's score, its strongest swell landed on a step or a second (--dry-run prints the loudness envelope and the plan)",
    },
    {
      name: 'audio',
      summary:
        'measure: every audio clip’s loudness (integrated LUFS, sample peak) written beside it, which a clip’s normalize target plays it to',
    },
    {
      name: 'music',
      summary:
        'pick a soundtrack, make a brief and render music. Sync your own pieces with ls --mine, push, pull, versions and diff',
    },
    {
      name: 'backdrops',
      summary:
        'the backdrop library: every design and its colours with their tones (--tone, --collection, --design, --sheet for a contact sheet of posters); <name> --apply <take> keeps one on a take that is already cut',
    },
    {
      name: 'port',
      summary:
        'bring a page, a HyperFrames or a Remotion piece: inventory (its words, colours, faces, media, scenes) then scaffold (a data-first program.mjs to translate the motion into)',
    },
    {
      name: 'build',
      summary:
        'program.mjs (real functions) → config.json, refusing what cannot run on its own (module-scope reads, syntax the page cannot parse, non-JSON data)',
    },
    {
      name: 'compare',
      summary:
        "a program against the source's own render: per-frame SSIM and source | vos | difference sheets; exits 1 when any frame is under the threshold",
    },
    {
      name: 'brand',
      summary:
        "write a product's BRAND.md, witnessed: /design.md, /llms.txt, then the page (palette, faces, marks, the avoid list)",
    },
    {
      name: 'fetch',
      summary: 'download a hosted program: config.json + vos.json tracking',
    },
    {
      name: 'list',
      summary:
        'the videos on your vos.so account: id, title, who sees it, its project, last edit (--folder, --q, --visibility, --all)',
    },
    {
      name: 'push',
      summary: 'push a config.json or take to vos.so (private; versioned)',
    },
    {
      name: 'duplicate',
      summary:
        'a private sibling of your OWN vos (someone else\u2019s is remixed: fetch + push --remix-of)',
    },
    {
      name: 'pull',
      summary:
        'sync what changed on vos.so since your base (--media brings a take’s footage home)',
    },
    {
      name: 'notes',
      summary:
        'the owner’s notes on a hosted video: each one’s moment, spot and words, fenced as the owner’s asks (reading marks them read)',
    },
    {
      name: 'note',
      summary:
        'answer one of the owner’s notes in words (vos note reply <note-id> "<words>"), with --offer to attach changes they can apply',
    },
    {
      name: 'ask',
      summary:
        'ask the owner a question at a moment of the video, with two or three choices they can see on the picture before they press one',
    },
    {
      name: 'folder',
      summary:
        'list/create/pull folders, move voses and assets into them (pull = the context package on disk)',
    },
    {
      name: 'asset',
      summary:
        'your files: push or import one, list them (assets ls), see storage (assets usage) and what uses a file (assets why)',
    },
    {
      name: 'recipe',
      summary:
        'push a recipe .md into a folder, or replace one in place (prior body kept)',
    },
    {
      name: 'login',
      summary: 'sign in via the browser (or --key); stores a content key',
    },
    {
      name: 'setup',
      summary:
        'ready this machine: the vos skills into your agent, a browser, one rules block, then doctor; --plan shows it first and changes nothing, --remove undoes it',
    },
    {
      name: 'doctor',
      summary:
        'what is ready, in words: node, browser, ffmpeg, skills, a credential (never printed), the dev server',
    },
    {
      name: 'guide',
      summary:
        'the steps an agent follows, printed from this package: recording a product (vos guide), writing a film as code (vos guide film), composing a track as code (vos guide compose), hosting a finished video (vos guide host)',
    },
    {
      name: 'whoami',
      summary:
        'the account in use and every other one stored for the origin, never a key',
    },
    {
      name: 'switch',
      summary:
        'use another stored account (vos login once per account stores them all)',
    },
    {
      name: 'logout',
      summary:
        'forget the account in use, a named one (vos logout <handle>), or all (--all)',
    },
    {
      name: 'feedback',
      summary:
        'report a problem to vos.so: prints what it sends before sending (--dry-run sends nothing), and never sends a credential',
    },
  ],
}
