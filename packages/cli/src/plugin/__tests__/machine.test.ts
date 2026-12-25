import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  RULES_BEGIN,
  RULES_BLOCK,
  RULES_END,
  agentsFromFlag,
  applyRulesBlock,
  bundledSkillsDir,
  detectAgents,
  doctorReport,
  installedSkills,
  probeBrowser,
  rulesFileFor,
} from '../machine'
import type { BrowserProbe, DoctorFacts } from '../machine'

function tree(): string {
  return mkdtempSync(join(tmpdir(), 'vos-machine-'))
}

describe('detectAgents reads the directories agents leave behind', () => {
  it('finds project homes in a stable order, and home ones only under --global', () => {
    const root = tree()
    const home = tree()
    mkdirSync(join(root, '.cursor'))
    mkdirSync(join(root, '.claude'))
    mkdirSync(join(root, '.agents'))
    mkdirSync(join(home, '.codex'))
    const project = detectAgents(root, { home })
    expect(project.map((h) => `${h.agent}:${h.scope}`)).toEqual([
      'claude:project',
      'cursor:project',
      'codex:project',
    ])
    const all = detectAgents(root, { home, global: true })
    expect(all.map((h) => `${h.agent}:${h.scope}`)).toEqual([
      'claude:project',
      'cursor:project',
      'codex:project',
      'codex:global',
    ])
  })

  it('counts Copilot by its instructions file when it has no directory', () => {
    const root = tree()
    mkdirSync(join(root, '.github'))
    writeFileSync(join(root, '.github', 'copilot-instructions.md'), '# hi\n')
    const homes = detectAgents(root)
    expect(homes).toHaveLength(1)
    expect(homes[0].agent).toBe('copilot')
    expect(homes[0].dir).toBe(join(root, '.github', 'copilot'))
  })

  it('answers nothing for an empty tree', () => {
    expect(detectAgents(tree())).toEqual([])
  })
})

describe('--agent names homes whether or not they exist yet', () => {
  it('takes a list or all, and refuses a name it does not know', () => {
    const v = agentsFromFlag('claude, cursor', '/p')
    expect('homes' in v && v.homes.map((h) => h.dir)).toEqual([
      '/p/.claude',
      '/p/.cursor',
    ])
    const all = agentsFromFlag('all', '/p')
    expect('homes' in all && all.homes.length).toBe(4)
    const bad = agentsFromFlag('claude,vim', '/p')
    expect('error' in bad && bad.error).toContain('"vim"')
  })
})

describe('the rules block is idempotent', () => {
  it('appends once, then replaces its own text and nothing else', () => {
    const first = applyRulesBlock('# My rules\n\n- keep tests green\n')
    expect(first.changed).toBe(true)
    expect(first.text).toContain('- keep tests green')
    expect(first.text.indexOf(RULES_BEGIN)).toBeGreaterThan(0)
    expect(first.text.endsWith(`${RULES_END}\n`)).toBe(true)

    const again = applyRulesBlock(first.text)
    expect(again.changed).toBe(false)
    expect(again.text).toBe(first.text)

    // An older block (or one a person edited) gives way; the rest stays.
    const stale = first.text.replace(
      RULES_BLOCK,
      `${RULES_BEGIN}\n- an old line\n${RULES_END}`,
    )
    const fixed = applyRulesBlock(`${stale}\n## After\n\nmore\n`)
    expect(fixed.changed).toBe(true)
    expect(fixed.text).not.toContain('- an old line')
    expect(fixed.text).toContain('## After\n\nmore')
    expect(fixed.text.split(RULES_BEGIN)).toHaveLength(2)
  })

  it('a missing or empty file becomes the block alone', () => {
    expect(applyRulesBlock(null).text).toBe(`${RULES_BLOCK}\n`)
    expect(applyRulesBlock('  \n').text).toBe(`${RULES_BLOCK}\n`)
  })

  it('the block says the four things and names the reference', () => {
    for (const s of [
      'product-video (installed by vos setup)',
      // the three things an agent makes, each with its way in
      'A recording of the real product',
      'A film written as code: the skill vos-authoring',
      'A track composed as code: vos music make',
      'vos open take',
      'Local by default',
      'never print one',
      '- Undo: vos setup --remove takes the skills and this block back out',
      'https://vos.so/llms-full.txt',
    ])
      expect(RULES_BLOCK).toContain(s)
    expect(RULES_BLOCK).not.toContain('—')
    // An unpinned catalog install runs whatever is published that minute.
    expect(RULES_BLOCK).not.toContain('skills add')
  })
})

describe('rulesFileFor prefers the file the project already keeps', () => {
  it('AGENTS.md, else CLAUDE.md, else a new AGENTS.md', () => {
    const has = (names: string[]) => (p: string) =>
      names.some((n) => p.endsWith(`/${n}`))
    expect(rulesFileFor('/p', has(['AGENTS.md', 'CLAUDE.md']))).toBe(
      '/p/AGENTS.md',
    )
    expect(rulesFileFor('/p', has(['CLAUDE.md']))).toBe('/p/CLAUDE.md')
    expect(rulesFileFor('/p', has([]))).toBe('/p/AGENTS.md')
  })
})

describe('probeBrowser resolves in the recorder’s order', () => {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const base = {
    platform: 'darwin' as const,
    env: {} as Record<string, string | undefined>,
    exists: (p: string) => p === chrome,
    bundled: () => null,
  }
  it('VOS_BROWSER_PATH first, and says when it points nowhere', () => {
    const ok = probeBrowser({
      ...base,
      env: { VOS_BROWSER_PATH: '/x/chrome' },
      exists: (p) => p === '/x/chrome',
    })
    expect(ok.kind).toBe('env')
    const gone = probeBrowser({ ...base, env: { VOS_BROWSER_PATH: '/nope' } })
    expect(gone.kind).toBe('none')
    expect(gone.line).toContain('/nope')
  })
  it('then the bundled Chromium, then the system Chrome, then none', () => {
    const onlyChrome = probeBrowser(base)
    expect(onlyChrome.kind).toBe('chrome')
    // a Mac can send the person's links to it, so the line says the way out
    expect(onlyChrome.line).toContain('npx playwright install chromium')
    expect(
      probeBrowser({
        ...base,
        platform: 'linux',
        exists: (p) => p === '/usr/bin/google-chrome',
      }).line,
    ).toBe('Chrome (system)')
    // both installed: the person's own Chrome is left alone
    const chromium = probeBrowser({ ...base, bundled: () => '/pw/chromium' })
    expect(chromium).toMatchObject({ kind: 'chromium', path: '/pw/chromium' })
    const none = probeBrowser({ ...base, exists: () => false })
    expect(none.kind).toBe('none')
    expect(none.line).toContain('npx playwright install chromium')
  })
})

describe('installedSkills lists every <name>/SKILL.md', () => {
  it('reads a skills directory and ignores strays', () => {
    const dir = tree()
    mkdirSync(join(dir, 'product-video'))
    writeFileSync(join(dir, 'product-video', 'SKILL.md'), '---\nname: x\n---\n')
    mkdirSync(join(dir, 'half'))
    writeFileSync(join(dir, 'notes.txt'), 'x')
    expect(installedSkills(dir)).toEqual(['product-video'])
    expect(installedSkills(join(dir, 'missing'))).toEqual([])
  })
  it('counts a skill that is linked in: it is there for the agent to read', () => {
    const dir = tree()
    const elsewhere = tree()
    mkdirSync(join(elsewhere, 'product-video'))
    writeFileSync(
      join(elsewhere, 'product-video', 'SKILL.md'),
      '---\nname: product-video\n---\n',
    )
    symlinkSync(join(elsewhere, 'product-video'), join(dir, 'product-video'))
    // A link to nothing is not a skill.
    symlinkSync(join(elsewhere, 'gone'), join(dir, 'vos-cut'))
    expect(installedSkills(dir)).toEqual(['product-video'])
  })
})

describe('the doctor says whether a desktop app can be recorded', () => {
  const base: DoctorFacts = {
    node: '22.4.0',
    browser: { kind: 'chrome', path: '/c', line: 'Chrome (system)' },
    ffmpeg: null,
    skills: [{ agent: 'claude', scope: 'project', names: ['product-video'] }],
    credential: false,
  }
  const line = (desktop: DoctorFacts['desktop']) =>
    doctorReport({ ...base, desktop }).lines.find((l) =>
      l.startsWith('desktop'),
    )

  it('both grants: ready', () => {
    expect(
      line({
        available: true,
        version: '0.1.2',
        screenRecording: true,
        accessibility: true,
      }),
    ).toBe('desktop     vos-driver 0.1.2; Screen Recording ✓; Accessibility ✓')
  })
  it('no Accessibility: it records, and says what a press then lacks', () => {
    const l = line({
      available: true,
      version: '0.1.2',
      screenRecording: true,
      accessibility: false,
    })
    expect(l).toContain('Screen Recording ✓')
    expect(l).toContain('Accessibility not granted')
    expect(l).toContain('zoom cannot fit the control')
  })
  it('no Screen Recording: whose grant it is, and where to switch it on', () => {
    const l = line({
      available: true,
      version: '0.1.2',
      screenRecording: false,
      accessibility: false,
    })
    expect(l).toContain('Screen Recording not granted ✗')
    expect(l).toContain('the app this runs from')
    expect(l).toContain('Privacy & Security')
    // A grant switched on under a running app does nothing until it restarts.
    expect(l).toContain('quit that app and open it again')
    expect(l).toContain('applies when the app next starts')
  })
  it("not a Mac: why, in the driver's words", () => {
    expect(
      line({
        available: false,
        reason: 'Desktop takes are recorded on macOS. This is linux',
      }),
    ).toBe(
      'desktop     not available (Desktop takes are recorded on macOS. This is linux)',
    )
  })
  it('never fails the doctor: a machine that records pages is ready', () => {
    const rep = doctorReport({
      ...base,
      desktop: {
        available: true,
        version: '0.1.2',
        screenRecording: false,
        accessibility: false,
      },
    })
    expect(rep.ok).toBe(true)
  })
  it('a build before the verb says nothing', () => {
    expect(line(undefined)).toBeUndefined()
  })
})

describe('doctorReport says what is ready and what to do next', () => {
  const browser: BrowserProbe = {
    kind: 'chrome',
    path: '/c',
    line: 'Chrome (system)',
  }
  const ready: DoctorFacts = {
    node: '22.4.0',
    browser,
    ffmpeg: null,
    skills: [{ agent: 'claude', scope: 'project', names: ['product-video'] }],
    credential: false,
  }
  it('a ready machine: ok, and the next step is the packaged guide', () => {
    const rep = doctorReport(ready)
    expect(rep.ok).toBe(true)
    expect(rep.lines.join('\n')).toContain('node        22.4.0 ✓')
    expect(rep.lines.join('\n')).toContain('Chrome (system) ✓')
    expect(rep.lines.join('\n')).toContain('absent (optional)')
    expect(rep.lines.join('\n')).toContain('product-video (claude) ✓')
    expect(rep.lines.join('\n')).toContain(
      'absent (vos login when you need hosting)',
    )
    expect(rep.next_step).toBe(
      'Run: npx vos guide (the steps to record this product; the product-video skill carries the loop)',
    )
  })
  it('no browser is the one thing that fails it, and the next step says the fix', () => {
    const rep = doctorReport({
      ...ready,
      browser: { kind: 'none', path: null, line: 'none' },
    })
    expect(rep.ok).toBe(false)
    expect(rep.next_step).toContain('npx playwright install chromium')
  })
  it('no skills points at setup; a dead dev server points at starting it', () => {
    expect(doctorReport({ ...ready, skills: [] }).next_step).toBe(
      'Run: npx vos setup',
    )
    const rep = doctorReport({
      ...ready,
      devServer: {
        url: 'http://localhost:3000',
        ok: false,
        status: null,
        error: 'ECONNREFUSED',
      },
    })
    expect(rep.lines.join('\n')).toContain('does not answer ✗  (ECONNREFUSED)')
    expect(rep.next_step).toContain('Start the dev server')
    expect(rep.ok).toBe(true)
  })
  it('an old node fails it in words', () => {
    const rep = doctorReport({ ...ready, node: '16.20.0' })
    expect(rep.ok).toBe(false)
    expect(rep.next_step).toContain('Node 18')
  })
  it('never carries a credential value', () => {
    const rep = doctorReport({ ...ready, credential: true })
    expect(JSON.stringify(rep)).not.toMatch(/vos_sk_/)
    expect(rep.lines.join('\n')).toContain('credential  present ✓')
  })
})

describe('bundledSkillsDir finds the copy this package ships', () => {
  it('walks up from a module path to packages/cli/skills', () => {
    const dir = bundledSkillsDir(join(__dirname, 'machine.test.ts'))
    expect(dir).toBe(join(__dirname, '..', '..', '..', 'skills'))
    expect(installedSkills(dir!)).toContain('product-video')
  })
  it('answers null outside the package', () => {
    expect(bundledSkillsDir(join(tmpdir(), 'x', 'y.js'))).toBeNull()
  })
})
