import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  apiError,
  clientId,
  modelId,
  parseVosId,
  platformOrigin,
  readSyncState,
  writeSyncState,
} from '../platform'
import { preflightConfig } from '../program'
import { UsageError } from '../args'

describe('apiError', () => {
  it('prints the issues behind a generic error, one per line', () => {
    const line = apiError('push vos', {
      status: 400,
      body: {
        error: 'Invalid input',
        details: [
          { path: ['config'], message: 'elements[0].src names "logo.png"' },
          { path: [], message: 'Missing "version"' },
        ],
      },
    })
    expect(line).toBe(
      'push vos → 400: Invalid input\n  config: elements[0].src names "logo.png"\n  Missing "version"',
    )
  })

  it('keeps a bare error to one line', () => {
    expect(
      apiError('read v-1', { status: 404, body: { error: 'Not found' } }),
    ).toBe('read v-1 → 404: Not found')
  })
})

describe('platformOrigin', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    delete process.env.VOS_ORIGIN
    delete process.env.VOS_API_BASE
  })
  afterEach(() => {
    process.env.VOS_ORIGIN = saved.VOS_ORIGIN
    process.env.VOS_API_BASE = saved.VOS_API_BASE
    if (saved.VOS_ORIGIN === undefined) delete process.env.VOS_ORIGIN
    if (saved.VOS_API_BASE === undefined) delete process.env.VOS_API_BASE
  })

  it('defaults to https://vos.so', () => {
    expect(platformOrigin()).toBe('https://vos.so')
  })

  it('reads VOS_ORIGIN and strips trailing slashes', () => {
    process.env.VOS_ORIGIN = 'http://localhost:6060/'
    expect(platformOrigin()).toBe('http://localhost:6060')
  })

  it('accepts the legacy VOS_API_BASE shape (origin + /api)', () => {
    process.env.VOS_API_BASE = 'http://localhost:6060/api'
    expect(platformOrigin()).toBe('http://localhost:6060')
  })

  it('VOS_ORIGIN wins over the legacy env; flags win over both', () => {
    process.env.VOS_ORIGIN = 'http://a.example'
    process.env.VOS_API_BASE = 'http://b.example/api'
    expect(platformOrigin()).toBe('http://a.example')
    expect(platformOrigin({ origin: 'http://c.example' })).toBe(
      'http://c.example',
    )
    expect(platformOrigin({ api: 'http://d.example/api' })).toBe(
      'http://d.example',
    )
  })
})

describe('clientId', () => {
  // A clean environment and no /opt/.devin: the suite itself may run inside
  // an agent's shell, which would otherwise name that agent.
  const none = () => false

  it('defaults to vos-cli when no agent is present', () => {
    expect(clientId({}, none)).toBe('vos-cli')
  })

  it('honors VOS_CLIENT (the agent names its tool)', () => {
    expect(
      clientId({ VOS_CLIENT: 'claude-code/2.1', CLAUDECODE: '1' }, none),
    ).toBe('claude-code/2.1')
  })

  it('rejects oversize and multi-line overrides, falling to detection', () => {
    expect(clientId({ VOS_CLIENT: 'x'.repeat(61) }, none)).toBe('vos-cli')
    expect(clientId({ VOS_CLIENT: 'bad\nclient' }, none)).toBe('vos-cli')
    expect(clientId({ VOS_CLIENT: '   ', CLAUDECODE: '1' }, none)).toBe(
      'claude-code vos-cli',
    )
  })

  it('names the host agent it was spawned by, with its version when known', () => {
    expect(clientId({ CLAUDECODE: '1' }, none)).toBe('claude-code vos-cli')
    expect(clientId({ AI_AGENT: 'claude-code_2-1-284_agent' }, none)).toBe(
      'claude-code/2.1.284 vos-cli',
    )
    expect(clientId({ AI_AGENT: 'github-copilot' }, none)).toBe(
      'github-copilot vos-cli',
    )
  })

  it('takes a version only from the agent it names', () => {
    // AI_AGENT names one tool, a stronger marker another: no borrowed version.
    expect(
      clientId({ AI_AGENT: 'nonsense!_1-2', CODEX_THREAD_ID: 't' }, none),
    ).toBe('codex vos-cli')
  })

  it('adds the model the agent states in VOS_MODEL', () => {
    expect(
      clientId(
        {
          AI_AGENT: 'claude-code_2-1-346_agent',
          VOS_MODEL: 'claude-opus-5-5',
        },
        none,
      ),
    ).toBe('claude-code/2.1.346 vos-cli (claude-opus-5-5)')
    expect(
      clientId({ CODEX_THREAD_ID: 't', VOS_MODEL: 'gpt-5.1-codex' }, none),
    ).toBe('codex vos-cli (gpt-5.1-codex)')
    expect(clientId({ VOS_MODEL: 'anthropic/claude-sonnet-4.5' }, none)).toBe(
      'vos-cli (anthropic/claude-sonnet-4.5)',
    )
  })

  it("reads Copilot's own COPILOT_MODEL, VOS_MODEL first", () => {
    expect(clientId({ COPILOT_MODEL: 'gpt-5' }, none)).toBe(
      'github-copilot vos-cli (gpt-5)',
    )
    expect(
      clientId({ COPILOT_MODEL: 'gpt-5', VOS_MODEL: 'claude-opus-5-5' }, none),
    ).toBe('github-copilot vos-cli (claude-opus-5-5)')
  })

  it('adds the model to an explicit VOS_CLIENT unless it names one', () => {
    expect(
      clientId({ VOS_CLIENT: 'my-bot/1.0', VOS_MODEL: 'gpt-5' }, none),
    ).toBe('my-bot/1.0 (gpt-5)')
    expect(
      clientId({ VOS_CLIENT: 'my-bot (o3)', VOS_MODEL: 'gpt-5' }, none),
    ).toBe('my-bot (o3)')
  })

  it('ignores a model that is not a plain id', () => {
    for (const VOS_MODEL of ['', '  ', 'two words', 'a)b', 'x'.repeat(41)])
      expect(clientId({ VOS_MODEL, CLAUDECODE: '1' }, none)).toBe(
        'claude-code vos-cli',
      )
  })

  it('stays within 60 characters: the version gives way, then the model', () => {
    // `claude-code vos-cli (…)` with 38 characters of model is exactly 60.
    const model = 'm'.repeat(38)
    expect(
      clientId(
        { AI_AGENT: 'claude-code_2-1-346_agent', VOS_MODEL: model },
        none,
      ),
    ).toBe(`claude-code vos-cli (${model})`)
    expect(
      clientId(
        { AI_AGENT: 'claude-cowork_2-1-346_agent', VOS_MODEL: model },
        none,
      ),
    ).toBe('claude-cowork/2.1.346 vos-cli')
    for (const env of [
      { AI_AGENT: 'claude-cowork_2-1-346_agent', VOS_MODEL: model },
      { VOS_CLIENT: 'x'.repeat(60), VOS_MODEL: 'gpt-5' },
    ])
      expect(clientId(env, none).length).toBeLessThanOrEqual(60)
  })
})

describe('modelId', () => {
  it('is null when nothing states a model', () => {
    expect(modelId({})).toBeNull()
    expect(modelId({ CLAUDECODE: '1' })).toBeNull()
  })

  it('trims, and keeps the id as written', () => {
    expect(modelId({ VOS_MODEL: '  Claude-Opus-5-5 ' })).toBe('Claude-Opus-5-5')
    expect(modelId({ VOS_MODEL: 'claude-opus-4-5[1m]' })).toBe(
      'claude-opus-4-5[1m]',
    )
  })
})

describe('parseVosId', () => {
  it('accepts bare ids, watch, embed and query URLs', () => {
    expect(parseVosId('abc_12-3')).toBe('abc_12-3')
    expect(parseVosId('https://vos.so/vos/xyz')).toBe('xyz')
    expect(parseVosId('https://vos.so/embed/vos/xyz')).toBe('xyz')
    expect(parseVosId('https://vos.so/studio?vos=xyz')).toBe('xyz')
  })

  it('rejects things that are neither', () => {
    expect(() => parseVosId('not an id!')).toThrow(UsageError)
    expect(() => parseVosId('https://vos.so/gallery')).toThrow(UsageError)
  })
})

describe('sync state (vos.json + legacy reads)', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vos-plugin-test-'))
  })
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('round-trips vos.json and merge-writes patches', () => {
    writeSyncState(dir, { vosId: 'v1', versionId: 'ver1', title: 'T' })
    writeSyncState(dir, { vosId: 'v1', versionId: 'ver2' })
    expect(readSyncState(dir)).toMatchObject({
      vosId: 'v1',
      versionId: 'ver2',
      title: 'T',
    })
  })

  it('reads the legacy take push.json', () => {
    writeFileSync(
      join(dir, 'push.json'),
      JSON.stringify({ vosId: 'v2', versionId: 'ver9', pushedAt: 'x' }),
    )
    expect(readSyncState(dir)).toMatchObject({ vosId: 'v2', versionId: 'ver9' })
  })

  it('reads the legacy program meta.json (id + currentVersionId)', () => {
    writeFileSync(
      join(dir, 'meta.json'),
      JSON.stringify({ id: 'v3', currentVersionId: 'ver3', slug: 's' }),
    )
    expect(readSyncState(dir)).toMatchObject({
      vosId: 'v3',
      versionId: 'ver3',
      slug: 's',
    })
  })

  it("never misreads a take's RecordingMeta meta.json as sync state", () => {
    writeFileSync(
      join(dir, 'meta.json'),
      JSON.stringify({
        width: 1280,
        height: 720,
        durationMs: 9000,
        producer: 'cli',
      }),
    )
    expect(readSyncState(dir)).toBeNull()
  })

  it('vos.json wins over both legacy files', () => {
    writeFileSync(
      join(dir, 'push.json'),
      JSON.stringify({ vosId: 'old', versionId: 'o' }),
    )
    writeSyncState(dir, { vosId: 'new', versionId: 'n' })
    expect(readSyncState(dir)?.vosId).toBe('new')
  })
})

describe('preflightConfig', () => {
  it('rejects non-objects', () => {
    const r = preflightConfig('nope')
    expect(r.ok).toBe(false)
    expect(r.issues[0]).toContain('not a JSON object')
  })

  it('reports schema issues instead of throwing', () => {
    const r = preflightConfig({ version: 2, createTimeline: 42 })
    expect(r.ok).toBe(false)
    expect(r.config).toBeNull()
    expect(r.issues.length).toBeGreaterThan(0)
  })

  it("sends the program's declared size", () => {
    const r = preflightConfig({
      version: 2,
      duration: 5,
      size: { width: 1080, height: 1350 },
      camera: { preset: 'fullscreen' },
      createContent: '() => ({})',
      createTimeline: '() => gsap.timeline()',
    })
    expect(r.ok).toBe(true)
    expect(r.config).toHaveProperty('size', { width: 1080, height: 1350 })
  })

  it('refuses a malformed size before it travels', () => {
    const r = preflightConfig({
      version: 2,
      duration: 5,
      size: { width: 1080, height: 0 },
      camera: { preset: 'fullscreen' },
      createContent: '() => ({})',
      createTimeline: '() => gsap.timeline()',
    })
    expect(r.ok).toBe(false)
  })

  it('refuses to push a config that declares no version', () => {
    // Migrating an absent version would stamp a GUESS about when the file was
    // authored, and a config.json outlives the era it was written in.
    const r = preflightConfig({
      duration: 5,
      camera: { preset: 'fullscreen' },
      createContent: '() => ({})',
      createTimeline: '() => gsap.timeline()',
    })
    expect(r.ok).toBe(false)
    expect(r.config).toBeNull()
    expect(r.issues[0]).toContain('"version"')
  })
})
