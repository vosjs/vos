/**
 * A directory knows whose it is, and someone else's is a visitor's: its
 * hosted files are read without this account's key.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  isForeign,
  keyForDirectory,
  ownerFromRead,
  readSyncState,
  writeSyncState,
} from '../platform'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'vos-foreign-'))
  dirs.push(d)
  return d
}

const me = { id: 'me', handle: 'me' }
const them = { id: 'them', handle: 'them' }

describe('whose a directory is', () => {
  it('is mine when I own what I fetched or pushed', () => {
    expect(
      isForeign({ vosId: 'v', versionId: null, account: me, owner: me }),
    ).toBe(false)
  })

  it('is someone else’s when its owner is not my account', () => {
    expect(
      isForeign({ vosId: 'v', versionId: null, account: me, owner: them }),
    ).toBe(true)
  })

  it('is someone else’s when it was fetched with no account', () => {
    expect(isForeign({ vosId: 'v', versionId: null, owner: them })).toBe(true)
  })

  it('is not judged when written before the stamp, or not a vos directory', () => {
    expect(isForeign({ vosId: 'v', versionId: null, account: me })).toBe(false)
    expect(isForeign(null)).toBe(false)
  })

  it('reads the owner off the server’s vos read', () => {
    expect(ownerFromRead({ ownerId: 'them', ownerUsername: 'them' })).toEqual({
      owner: them,
    })
    expect(ownerFromRead({ ownerId: 'them' })).toEqual({
      owner: { id: 'them', handle: null },
    })
    expect(ownerFromRead({})).toEqual({})
  })

  it('keeps the owner through vos.json', () => {
    const dir = tmp()
    writeSyncState(dir, {
      vosId: 'v',
      versionId: null,
      account: me,
      owner: them,
    })
    expect(readSyncState(dir)?.owner).toEqual(them)
    expect(isForeign(readSyncState(dir))).toBe(true)
  })
})

describe('the key a directory’s files are read with', () => {
  it('is the key in my own directory', () => {
    const dir = tmp()
    writeSyncState(dir, { vosId: 'v', versionId: null, account: me, owner: me })
    expect(keyForDirectory(dir, 'vos_sk_x')).toBe('vos_sk_x')
  })

  it('is none in someone else’s directory', () => {
    const dir = tmp()
    writeSyncState(dir, {
      vosId: 'v',
      versionId: null,
      account: me,
      owner: them,
    })
    expect(keyForDirectory(dir, 'vos_sk_x')).toBeNull()
  })

  it('is none for a config with no directory (one loaded from a URL)', () => {
    expect(keyForDirectory(null, 'vos_sk_x')).toBeNull()
  })

  it('is the key in a plain directory of mine with no vos.json', () => {
    expect(keyForDirectory(tmp(), 'vos_sk_x')).toBe('vos_sk_x')
  })
})
