#!/usr/bin/env node
/* global process, console */
// Copies the public skills catalog (github.com/vosjs/skills, a checkout beside
// this repo's main checkout, found from a worktree too) into packages/cli/skills, the fallback `vos setup` installs when
// skills.sh does not answer. The copy is COMMITTED: the release runs on a
// clone with no sibling, so nothing at publish time can fetch it. Run this
// after every catalog release, before the CLI's own:
//
//   pnpm --filter @vosjs/cli sync-skills        # SKILLS_REPO overrides the sibling
//
// It also copies the skills that belong to the music engine (the composing
// skill, scripts/engineSkills.mjs) out of a checkout of github.com/vosjs/music
// beside this repo (MUSIC_REPO overrides it), at the tag of the engine version
// this package depends on. Run it again after moving that dependency.
//
// bundledSkills.test.ts holds both copies to their sources byte for byte.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ENGINE_SKILLS,
  engineSkillAt,
  engineTagFor,
  hasTag,
} from './engineSkills.mjs'
import { resolveMusicRepo, resolveSkillsRepo } from './skillsRepo.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = resolve(here, '..')
const repoRoot = resolve(pkg, '..', '..')
const source = resolveSkillsRepo(repoRoot)
const src = join(source, 'skills')
const dest = join(pkg, 'skills')

if (!existsSync(src)) {
  console.error(
    `no skills catalog at ${src} (clone github.com/vosjs/skills beside this repo's main checkout, or set SKILLS_REPO)`,
  )
  process.exit(1)
}

// The engine's skills are read before anything is removed: a run that cannot
// find them must leave the committed copy as it was.
const music = resolveMusicRepo(repoRoot)
const engineRange = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'))
  .dependencies['@vosjs/music']
const engineTag = engineTagFor(engineRange)
if (!engineTag || !existsSync(music) || !hasTag(music, engineTag)) {
  console.error(
    engineTag
      ? `no tag ${engineTag} in ${music} (clone github.com/vosjs/music beside this repo's main checkout and fetch its tags, or set MUSIC_REPO)`
      : `the @vosjs/music range "${engineRange}" names no released version to copy the engine's skills from`,
  )
  process.exit(1)
}
const engineSkills = ENGINE_SKILLS.map((name) => ({
  name,
  files: engineSkillAt(music, engineTag, name),
}))
for (const { name, files } of engineSkills) {
  if (!files.some((f) => f.rel === 'SKILL.md')) {
    console.error(`${engineTag} holds no skills/${name}/SKILL.md in ${music}`)
    process.exit(1)
  }
  if (existsSync(join(src, name))) {
    console.error(
      `${name} is in the catalog at ${src} and in the engine's repository: it can only come from one`,
    )
    process.exit(1)
  }
}

rmSync(dest, { recursive: true, force: true })
mkdirSync(dest, { recursive: true })
cpSync(src, dest, {
  recursive: true,
  filter: (p) => !p.endsWith('.DS_Store'),
})
const version = readFileSync(join(source, 'version.txt'), 'utf8').trim()
writeFileSync(join(dest, 'VERSION'), `${version}\n`)
console.log(`synced skills ${version} from ${src} into ${dest}`)
for (const { name, files } of engineSkills) {
  for (const { rel, bytes } of files) {
    const to = join(dest, name, rel)
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, bytes)
  }
  console.log(`synced ${name} from ${music} at ${engineTag} into ${dest}`)
}
