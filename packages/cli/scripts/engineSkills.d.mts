export const ENGINE_SKILLS: string[]

export function engineTagFor(range: string | undefined | null): string | null

export function shippedFromSkill(rel: string): boolean

export function hasTag(repo: string, tag: string): boolean

export function engineSkillAt(
  repo: string,
  tag: string,
  name: string,
): { rel: string; bytes: Buffer }[]
