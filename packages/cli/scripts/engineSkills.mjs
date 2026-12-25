// The skills this package ships that the catalog does not hold: they belong
// to the music engine (github.com/vosjs/music, `skills/` at its root) and
// teach its notation and controls release by release, so the copy here is
// taken from the engine's repository AT THE TAG of the engine version this
// package depends on (the floor of its `@vosjs/music` range). A copy from the
// engine's main branch could teach a control the installed engine does not
// have yet.
//
// Read by scripts/sync-skills.mjs and src/plugin/__tests__/bundledSkills.test.ts.
import { execFileSync } from 'node:child_process'

/** Their names. `ENGINE_SKILLS` in src/plugin/machine.ts is the same list. */
export const ENGINE_SKILLS = ['vos-compose']

/**
 * The engine tag a dependency range starts at: `^0.22.0` is
 * `@vosjs/music@0.22.0`. Null for a range with no plain floor (a link, a
 * workspace protocol), which has no released skill to copy.
 */
export function engineTagFor(range) {
  const m = /^[\^~]?(\d+\.\d+\.\d+)$/.exec(String(range ?? '').trim())
  return m ? `@vosjs/music@${m[1]}` : null
}

/**
 * What of a skill is shipped: its SKILL.md and its references. The engine
 * repository's own maintenance scripts import that repository's source and
 * run nowhere else.
 */
export function shippedFromSkill(rel) {
  return rel === 'SKILL.md' || rel.startsWith('references/')
}

function git(repo, args, encoding) {
  return execFileSync('git', ['-C', repo, ...args], {
    encoding,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

/** Whether `repo` is a checkout that holds `tag`. */
export function hasTag(repo, tag) {
  try {
    git(repo, ['rev-parse', '--verify', '--quiet', `${tag}^{commit}`], 'utf8')
    return true
  } catch {
    return false
  }
}

/**
 * One engine skill as the engine's repository holds it at `tag`: every
 * shipped file, as `{ rel, bytes }` with `rel` relative to the skill's own
 * directory, sorted.
 */
export function engineSkillAt(repo, tag, name) {
  const base = `skills/${name}/`
  return git(repo, ['ls-tree', '-r', '--name-only', '-z', tag, base], 'utf8')
    .split('\0')
    .filter(Boolean)
    .map((path) => path.slice(base.length))
    .filter(shippedFromSkill)
    .sort()
    .map((rel) => ({
      rel,
      bytes: git(repo, ['show', `${tag}:${base}${rel}`], 'buffer'),
    }))
}
