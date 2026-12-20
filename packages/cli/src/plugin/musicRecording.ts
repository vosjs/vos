import { createHash } from 'node:crypto'
import { lstat, mkdir, open } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { UsageError } from './args'
import { MusicFailure, request, root, sha, uuid } from './musicApi'
import { bytes, jsonFile, MiB, text } from './musicFiles'
import { inertLine } from './inert'
import { bearerFor, fetchRead } from './platform'
import { uploadAsset } from './uploadAsset'
import type { MusicFile, Render, Revision, Target, Version } from './musicApi'

function check(ok: unknown): asserts ok {
  if (!ok)
    throw new UsageError(
      'Expected a complete vos music render mix and its matching .provenance.json. Render the full piece again.',
    )
}
/** A text file of a recording: sent as its words, never through the upload door. */
interface TextFile {
  file: MusicFile
  raw: string
}
const textFile = (name: string, kind: string, raw: string): TextFile => ({
  file: { name, kind, bytes: Buffer.byteLength(raw), sha256: sha(raw) },
  raw,
})
export async function recording(
  path: string,
  source: string,
  sidecar = path + '.provenance.json',
  /** what a studio take says of itself, sent beside its sound */
  beside: TextFile[] = [],
) {
  const ext = extname(path).toLowerCase()
  check(ext === '.wav' || ext === '.mp3')
  const raw = (await text(sidecar, 2 * MiB))!
  const p = jsonFile(raw, sidecar)
  check(
    p.engine?.name === '@vosjs/music' &&
      p.code?.sha256 === sha(source) &&
      typeof p.seconds === 'number' &&
      p.seconds > 0 &&
      p.seconds <= 3600 &&
      Number.isSafeInteger(p.sampleRate) &&
      p.sampleRate >= 8000 &&
      p.sampleRate <= 192000 &&
      Number.isSafeInteger(p.seed) &&
      typeof p.engine.version === 'string' &&
      p.engine.version.length &&
      p.engine.version.length <= 80 &&
      (p.sounds?.set === null ||
        (typeof p.sounds?.set === 'string' &&
          p.sounds.set.length &&
          p.sounds.set.length <= 80)) &&
      p.sounds.version &&
      p.browser &&
      p.master &&
      ['files', 'licenses', 'credits', 'packs'].every((k) =>
        Array.isArray(p[k]),
      ) &&
      !Object.keys(p).some(
        (k) =>
          ![
            'engine',
            'sounds',
            'code',
            'browser',
            'seconds',
            'sampleRate',
            'seed',
            'files',
            'licenses',
            'credits',
            'packs',
            'master',
          ].includes(k),
      ),
  )
  const render: Render = {
    seconds: p.seconds,
    seed: p.seed,
    sampleRate: p.sampleRate,
    engine: p.engine.version,
    sounds: p.sounds.set ?? undefined,
  }
  const audio = await bytes(path, 200 * MiB)
  check(
    ext === '.wav'
      ? audio.toString('ascii', 0, 4) === 'RIFF' &&
          audio.toString('ascii', 8, 12) === 'WAVE'
      : audio.toString('ascii', 0, 3) === 'ID3' ||
          (audio[0] === 255 && (audio[1] & 224) === 224),
  )
  const texts = [textFile('provenance.json', 'provenance', raw), ...beside]
  const files: MusicFile[] = [
    { name: 'mix' + ext, kind: 'mix', bytes: audio.length, sha256: sha(audio) },
    ...texts.map((t) => t.file),
  ]
  return {
    audio,
    files,
    texts,
    render,
    contentType: ext === '.wav' ? 'audio/wav' : 'audio/mpeg',
  }
}

// A TAKE, as the music studio keeps one: a folder holding the mix, what
// made it, and the take's own account of itself. `view.json` is the map of
// its parts with every note each plays, and `take.json` the facts two takes
// are told apart by. Sent beside the sound, they are what lets a saved
// version be drawn part by part and compared with the one before.
const TAKE_ID = /^[0-9a-f]{12}$/
/** How far a take's length may stand from its render's (whole bars against seconds asked for). */
const TAKE_LENGTH_SLACK = 0.05
/** The folder a take is in: a path, or its id among the takes the studio keeps beside piece.js. */
export function takeFolder(dir: string, ref: string) {
  return TAKE_ID.test(ref)
    ? join(dir, '.vos-music', 'takes', 'piece.js', ref)
    : resolve(ref)
}
/** The files a take is pushed from, in the order they are read. */
export const takeInputs = (folder: string, mix = 'mix.wav') =>
  [mix, 'provenance.json', 'view.json', 'take.json'].map((name) =>
    join(folder, name),
  )
export async function takeRecording(folder: string, source: string) {
  const refuse = (why: string): never => {
    throw new UsageError(
      inertLine(folder) + ' is not a take this piece can be saved with: ' + why,
    )
  }
  // The studio keeps a WAV; a take handed over as an MP3 is taken too.
  const mix = (await lstat(join(folder, 'mix.wav')).catch(() => null))
    ? 'mix.wav'
    : 'mix.mp3'
  const viewRaw = await text(join(folder, 'view.json'), 4 * MiB, true)
  const factsRaw = await text(join(folder, 'take.json'), 64 * 1024, true)
  if (viewRaw === undefined || factsRaw === undefined)
    return refuse(
      'it needs view.json and take.json beside its mix, as the music studio writes them.',
    )
  const view = jsonFile(viewRaw, 'view.json')
  const facts = jsonFile(factsRaw, 'take.json')
  if (facts.codeSha !== sha(source))
    refuse(
      'it was made from other code than piece.js is now. Let the studio render the piece as saved, then push that take.',
    )
  if (
    !Array.isArray(view.rows) ||
    !view.rows.length ||
    !Array.isArray(view.lanes) ||
    view.lanes.length !== view.rows.length
  )
    refuse('view.json holds no parts.')
  const made = await recording(
    join(folder, mix),
    source,
    join(folder, 'provenance.json'),
    [
      textFile('view.json', 'view', viewRaw),
      textFile('take.json', 'take', factsRaw),
    ],
  )
  for (const [name, said] of [
    ['view.json', view.seconds],
    ['take.json', facts.seconds],
  ] as const)
    if (
      typeof said !== 'number' ||
      Math.abs(said - made.render.seconds!) > TAKE_LENGTH_SLACK
    )
      refuse(name + ' is of a render of another length than the mix.')
  return made
}
export type Recording = Awaited<ReturnType<typeof recording>>
export function sameRecording(doc: Revision, mix: Recording) {
  return mix.files.every((f) =>
    doc.files.some(
      (g) => g.kind === f.kind && g.sha256 === f.sha256 && g.bytes === f.bytes,
    ),
  )
}
interface Stage {
  bundleId: string
  missing: string[]
  sealed: boolean
}
export async function attach(
  t: Target,
  piece: string,
  v: Version,
  mix: Recording,
) {
  const path = '/' + uuid(piece) + '/versions/' + uuid(v.id) + '/bundles'
  // Re-declaring the same manifest returns the authenticated producer's
  // stage, including the remaining files after an interrupted attachment.
  const stage = await request<Stage>(t, path, {
    method: 'POST',
    body: {
      sourceSha256: v.sourceSha256,
      inputHash: v.inputHash,
      files: mix.files,
    },
  })
  const bundle = path + '/' + uuid(stage.bundleId)
  if (stage.sealed === true) return
  const [audio] = mix.files
  for (const part of mix.texts)
    if (stage.missing.includes(part.file.name))
      await request(t, bundle + '/files/' + part.file.name, {
        method: 'PUT',
        body: { text: part.raw },
      })
  if (stage.missing.includes(audio.name)) {
    const asset = await uploadAsset(t, mix.audio, {
      contentType: mix.contentType,
      contentHash: audio.sha256,
      filename: audio.name,
      intent: 'attached',
    })
    for (let attempt = 0; ; attempt++) {
      try {
        await request(t, bundle + '/files/' + audio.name, {
          method: 'PUT',
          body: { assetId: asset.id },
        })
        break
      } catch (e) {
        if (
          !(e instanceof MusicFailure) ||
          e.code !== 'verifying' ||
          attempt >= 5
        )
          throw e
        await pause(Math.min(4000, 500 * 2 ** attempt))
      }
    }
  }
  const sealed = await request<{
    sealed: boolean
    versionId: string
    bundleId: string
  }>(t, bundle + '/seal', { method: 'POST', token: 'seal:' + stage.bundleId })
  if (
    sealed.sealed !== true ||
    sealed.versionId !== v.id ||
    sealed.bundleId !== stage.bundleId
  )
    throw new Error('Music seal not confirmed.')
}

const allowed: Record<string, RegExp> = {
  mix: /^mix\.(mp3|wav)$/,
  master: /^master\.wav$/,
  provenance: /^provenance\.json$/,
  notes: /^notes\.md$/,
  stem: /^stems\/[a-z0-9_-]{1,60}\.wav$/,
  // a take's own account of itself, where its maker sent one
  view: /^view\.json$/,
  take: /^take\.json$/,
}
export async function download(
  t: Target,
  piece: string,
  doc: Revision,
  dir: string,
) {
  const files = doc.files
  const mix = files.find((f) => f.kind === 'mix')
  if (!doc.version.ready || !mix)
    throw new Error(
      'No sealed recording on this version. Omit --media for source alone.',
    )
  if (
    files.length > 49 ||
    files.filter((f) => f.kind === 'mix').length !== 1 ||
    !files.some((f) => f.kind === 'provenance') ||
    new Set(files.map((f) => f.name)).size !== files.length ||
    files.some(
      (f) =>
        !Object.hasOwn(allowed, f.kind) ||
        typeof f.name !== 'string' ||
        !allowed[f.kind].test(f.name) ||
        !Number.isSafeInteger(f.bytes) ||
        f.bytes <= 0 ||
        f.bytes > 200 * MiB ||
        !/^[a-f0-9]{64}$/.test(f.sha256),
    ) ||
    files.reduce((n, f) => n + f.bytes, 0) > 1024 * MiB
  )
    throw new Error('Invalid recording manifest.')
  if (files.some((f) => f.kind === 'stem')) await mkdir(join(dir, 'stems'))
  for (const f of files) {
    const url =
      t.origin +
      root +
      '/' +
      uuid(piece) +
      '/versions/' +
      uuid(doc.version.id) +
      '/files/' +
      encodeURIComponent(f.name)
    const res = await fetchRead(url, {
      headers: bearerFor(t.key, url),
      redirect: 'error',
    })
    if (res.status !== 200 || !res.body)
      throw new Error('Cannot download ' + f.name + ' (' + res.status + ').')
    const dest =
      f.kind === 'provenance' ? mix.name + '.provenance.json' : f.name
    const file = await open(join(dir, dest), 'wx', 0o600)
    const hash = createHash('sha256')
    const reader = res.body.getReader()
    let count = 0
    try {
      for (;;) {
        const part = await reader.read()
        if (part.done) break
        count += part.value.length
        if (count > f.bytes) throw new Error('Unexpected size for ' + f.name)
        hash.update(part.value)
        await file.writeFile(part.value)
      }
      if (count !== f.bytes || hash.digest('hex') !== f.sha256)
        throw new Error('Failed checksum for ' + f.name)
    } finally {
      await file.close()
      await reader.cancel().catch(() => {})
    }
  }
}
