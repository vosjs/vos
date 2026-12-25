import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  ENGINE_SKILLS as SYNCED_ENGINE_SKILLS,
  engineSkillAt,
  engineTagFor,
  hasTag,
  shippedFromSkill,
} from '../../../scripts/engineSkills.mjs'
import {
  musicRepoFrom,
  resolveMusicRepo,
  resolveSkillsRepo,
  skillsRepoFrom,
} from '../../../scripts/skillsRepo.mjs'
import { ENGINE_SKILLS } from '../machine'

/**
 * The skills this package ships (`packages/cli/skills`, the fallback
 * `vos setup` copies when skills.sh does not answer) are a COPY of the
 * public catalog, synced by `scripts/sync-skills.mjs` from the sibling
 * `vosjs/skills` checkout (beside the MAIN checkout, so a git worktree finds
 * it too; `scripts/skillsRepo.mjs` is the one rule, SKILLS_REPO overrides). Two things must hold: the copy is well formed
 * (every skill a directory with a SKILL.md whose frontmatter names it),
 * and, wherever the sibling checkout exists, byte for byte the same as it,
 * so a release never ships an older catalog than the one it names.
 *
 * The skills that belong to the music engine (`ENGINE_SKILLS`: the composing
 * skill) are not in the catalog. They are copied from the engine's repository
 * (`vosjs/music`, found the same way, MUSIC_REPO overrides) at the tag of the
 * engine version this package depends on, and held to that tag byte for byte
 * wherever that checkout exists: a skill from the engine's main branch could
 * teach a control the installed engine does not have.
 */
const BUNDLED = resolve(__dirname, '..', '..', '..', 'skills')
const REPO_ROOT = resolve(__dirname, '..', '..', '..', '..', '..')
const SIBLING = resolveSkillsRepo(REPO_ROOT)
const ENGINE_REPO = resolveMusicRepo(REPO_ROOT)
const ENGINE_RANGE: string = JSON.parse(
  readFileSync(resolve(__dirname, '..', '..', '..', 'package.json'), 'utf8'),
).dependencies['@vosjs/music']
const ENGINE_TAG = engineTagFor(ENGINE_RANGE)
const ENGINE_AT_TAG =
  ENGINE_TAG !== null &&
  existsSync(ENGINE_REPO) &&
  hasTag(ENGINE_REPO, ENGINE_TAG)
const fromEngine = (rel: string): boolean =>
  ENGINE_SKILLS.some((name) => rel.startsWith(`${name}/`))

function walk(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === '.DS_Store') continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out.sort()
}

describe('the bundled skills', () => {
  it('exist, and each is a directory carrying its own SKILL.md', () => {
    expect(
      existsSync(BUNDLED),
      `${BUNDLED} is missing: run pnpm sync-skills`,
    ).toBe(true)
    const names = readdirSync(BUNDLED).filter((n) =>
      statSync(join(BUNDLED, n)).isDirectory(),
    )
    expect(names.length).toBeGreaterThanOrEqual(6)
    expect(names).toContain('product-video')
    for (const name of ENGINE_SKILLS) expect(names).toContain(name)
    for (const name of names) {
      const skill = readFileSync(join(BUNDLED, name, 'SKILL.md'), 'utf8')
      expect(skill, name).toMatch(new RegExp(`^name:\\s*${name}\\s*$`, 'm'))
    }
    expect(existsSync(join(BUNDLED, 'VERSION'))).toBe(true)
  })

  // A clone without the sibling (CI) can only check the shape above: there
  // this is skipped, and the run says so.
  it.skipIf(!existsSync(join(SIBLING, 'skills')))(
    'match the sibling vosjs/skills checkout byte for byte, where it exists',
    () => {
      const src = join(SIBLING, 'skills')
      const ours = walk(BUNDLED)
        .filter((p) => !p.endsWith('/VERSION'))
        .map((p) => relative(BUNDLED, p))
        .filter((rel) => !fromEngine(rel))
      const theirs = walk(src).map((p) => relative(src, p))
      expect(ours, 'run: pnpm sync-skills').toEqual(theirs)
      for (const rel of ours) {
        expect(
          readFileSync(join(BUNDLED, rel)),
          `${rel} differs: run pnpm sync-skills`,
        ).toEqual(readFileSync(join(src, rel)))
      }
      expect(readFileSync(join(BUNDLED, 'VERSION'), 'utf8').trim()).toBe(
        readFileSync(join(SIBLING, 'version.txt'), 'utf8').trim(),
      )
    },
  )
})

describe("the music engine's skills", () => {
  it('are one list, in the sync script and in setup', () => {
    expect([...SYNCED_ENGINE_SKILLS]).toEqual([...ENGINE_SKILLS])
  })

  it('ship a SKILL.md and references, and nothing that runs', () => {
    for (const name of ENGINE_SKILLS) {
      const files = walk(join(BUNDLED, name)).map((p) =>
        relative(join(BUNDLED, name), p),
      )
      expect(files).toContain('SKILL.md')
      for (const rel of files) expect(shippedFromSkill(rel), rel).toBe(true)
    }
  })

  it('read the engine tag off the dependency range', () => {
    expect(engineTagFor('^0.22.0')).toBe('@vosjs/music@0.22.0')
    expect(engineTagFor('~1.2.3')).toBe('@vosjs/music@1.2.3')
    expect(engineTagFor('0.22.1')).toBe('@vosjs/music@0.22.1')
    expect(engineTagFor('link:../../../music/packages/music')).toBeNull()
    expect(engineTagFor('workspace:*')).toBeNull()
    expect(engineTagFor(undefined)).toBeNull()
  })

  it('depend on an engine version that names a tag', () => {
    expect(ENGINE_TAG, `@vosjs/music is "${ENGINE_RANGE}"`).not.toBeNull()
  })

  // A clone without the engine's checkout at that tag (CI) can only check
  // the shape: there this is skipped, and the run says so.
  it.skipIf(!ENGINE_AT_TAG)(
    'match the engine repository at the version this package depends on, where it exists',
    () => {
      const tag = ENGINE_TAG!
      for (const name of ENGINE_SKILLS) {
        const theirs = engineSkillAt(ENGINE_REPO, tag, name)
        const ours = walk(join(BUNDLED, name)).map((p) =>
          relative(join(BUNDLED, name), p),
        )
        expect(ours, 'run: pnpm sync-skills').toEqual(theirs.map((f) => f.rel))
        for (const { rel, bytes } of theirs) {
          expect(
            readFileSync(join(BUNDLED, name, rel)).equals(bytes),
            `${name}/${rel} differs from ${tag}: run pnpm sync-skills`,
          ).toBe(true)
        }
      }
    },
  )

  it('look for the engine checkout beside the main checkout, or at MUSIC_REPO', () => {
    expect(
      musicRepoFrom({
        override: '/elsewhere/music',
        gitCommonDir: '/code/vos/.git',
        repoRoot: '/code/vos',
      }),
    ).toBe('/elsewhere/music')
    for (const repoRoot of ['/code/vos', '/code/vos/.claude/worktrees/x']) {
      expect(musicRepoFrom({ gitCommonDir: '/code/vos/.git', repoRoot })).toBe(
        '/code/music',
      )
    }
  })
})

describe('where the sibling skills checkout is looked for', () => {
  it('is SKILLS_REPO when it is set', () => {
    expect(
      skillsRepoFrom({
        override: '/elsewhere/skills',
        gitCommonDir: '/code/vos/.git',
        repoRoot: '/code/vos',
      }),
    ).toBe('/elsewhere/skills')
  })

  it('is beside the main checkout, from the main checkout or a worktree', () => {
    for (const repoRoot of ['/code/vos', '/code/vos/.claude/worktrees/x']) {
      expect(skillsRepoFrom({ gitCommonDir: '/code/vos/.git', repoRoot })).toBe(
        '/code/skills',
      )
    }
  })

  it('falls back to beside this checkout when git cannot say', () => {
    expect(skillsRepoFrom({ gitCommonDir: null, repoRoot: '/code/vos' })).toBe(
      '/code/skills',
    )
    expect(
      skillsRepoFrom({ gitCommonDir: '/srv/vos.git', repoRoot: '/code/vos' }),
    ).toBe('/code/skills')
  })

  it('agrees with git for this checkout', () => {
    const common = execFileSync(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    ).trim()
    expect(resolveSkillsRepo(REPO_ROOT, {})).toBe(
      join(dirname(common), '..', 'skills'),
    )
  })
})
