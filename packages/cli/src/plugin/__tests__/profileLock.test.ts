/**
 * A session is a profile directory, and one browser at a time can hold one.
 * `vos session open` keeps a Chrome on it for as long as the person takes to
 * sign in, so a check, a take, a look or an exec run meanwhile used to end
 * in Chrome's own line about a "ProcessSingleton". These hold the guard:
 * who counts as a holder (alive, and its command line names this directory,
 * so neither a dead Chrome's leftover link nor a reused PID refuses a
 * profile nobody holds), what is said, and, on the real system Chrome, that
 * a second opener is refused in words while the first still has the profile
 * and lets go of nothing. The last is skipped, and said, where there is no
 * system Chrome or no lock link to read (Windows).
 */
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ProfileInUseError,
  assertProfileFree,
  commandNamesProfile,
  holdOf,
  inUseLine,
  isProfileLockFailure,
  parseSingletonLock,
  profileHolder,
} from '../profileLock'
import type { ProfileLockDeps } from '../profileLock'
import { systemChromePath, withProfile } from '../session'

const DIR = '/Users/ada/.config/vos/sessions/acme'
const WINDOW = `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --user-data-dir=${DIR} --no-first-run --no-default-browser-check --window-size=1100,800 https://app.acme.com`
const DRIVEN = `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --disable-field-trial-config --headless --user-data-dir=${DIR} --remote-debugging-pipe about:blank`

const machine = (over: Partial<ProfileLockDeps> = {}): ProfileLockDeps => ({
  readLock: () => 'studio.local-4242',
  hostname: () => 'studio.local',
  alive: () => true,
  commandOf: async () => WINDOW,
  ...over,
})

describe("Chrome's lock link", () => {
  it('reads the machine and the process, from the right', () => {
    expect(parseSingletonLock('studio.local-4242')).toEqual({
      host: 'studio.local',
      pid: 4242,
    })
    // a hostname holds dashes
    expect(parseSingletonLock('ada-mac-mini-2.lan-77')).toEqual({
      host: 'ada-mac-mini-2.lan',
      pid: 77,
    })
  })

  it('is nothing when it is not that shape', () => {
    for (const bad of ['', 'studio', '-12', 'studio-', 'studio-12a', 'a-0'])
      expect(parseSingletonLock(bad)).toBeNull()
  })
})

describe('a command line names a profile by its whole path', () => {
  it('finds the directory wherever the flag stands', () => {
    expect(commandNamesProfile(WINDOW, DIR)).toBe(true)
    expect(commandNamesProfile(DRIVEN, DIR)).toBe(true)
    expect(commandNamesProfile(`chrome --user-data-dir=${DIR}`, DIR)).toBe(true)
  })

  it('is not fooled by a longer path that starts the same, or by no flag', () => {
    expect(
      commandNamesProfile(`chrome --user-data-dir=${DIR}-old x`, DIR),
    ).toBe(false)
    expect(commandNamesProfile(`chrome --user-data-dir=${DIR}/sub`, DIR)).toBe(
      false,
    )
    expect(commandNamesProfile(`node ${DIR}/script.mjs`, DIR)).toBe(false)
    // the right one after a wrong one still counts
    expect(
      commandNamesProfile(
        `x --user-data-dir=${DIR}-old --user-data-dir=${DIR}`,
        DIR,
      ),
    ).toBe(true)
  })

  it("tells the person's window from a browser a command drives", () => {
    expect(holdOf(WINDOW)).toBe('window')
    expect(holdOf(DRIVEN)).toBe('command')
    expect(holdOf(`chrome --user-data-dir=${DIR} --headless=new`)).toBe(
      'command',
    )
    expect(
      holdOf(`chrome --user-data-dir=${DIR} --remote-debugging-port=0`),
    ).toBe('command')
  })
})

describe('who holds a profile', () => {
  it('is the live Chrome its lock names, on this machine, opened on this directory', async () => {
    expect(await profileHolder(DIR, machine())).toEqual({
      pid: 4242,
      hold: 'window',
    })
    expect(
      await profileHolder(DIR, machine({ commandOf: async () => DRIVEN })),
    ).toEqual({ pid: 4242, hold: 'command' })
  })

  it('is nobody without a lock, or with one that is not a lock', async () => {
    expect(
      await profileHolder(DIR, machine({ readLock: () => null })),
    ).toBeNull()
    expect(
      await profileHolder(DIR, machine({ readLock: () => 'not a lock' })),
    ).toBeNull()
  })

  it('is nobody when the Chrome that left the lock is gone', async () => {
    let asked = 0
    const holder = await profileHolder(
      DIR,
      machine({
        alive: () => false,
        commandOf: async () => {
          asked++
          return WINDOW
        },
      }),
    )
    expect(holder).toBeNull()
    expect(asked).toBe(0)
  })

  it('is nobody when the PID now belongs to something else', async () => {
    expect(
      await profileHolder(
        DIR,
        machine({ commandOf: async () => '/usr/sbin/cupsd -l' }),
      ),
    ).toBeNull()
    // another Chrome, on another profile
    expect(
      await profileHolder(
        DIR,
        machine({
          commandOf: async () =>
            'Google Chrome --user-data-dir=/Users/ada/.config/vos/sessions/other',
        }),
      ),
    ).toBeNull()
  })

  it('is nobody whenever it cannot be told', async () => {
    // a lock made on another machine (a shared home directory)
    expect(
      await profileHolder(DIR, machine({ hostname: () => 'laptop.local' })),
    ).toBeNull()
    // no ps, or a process whose command cannot be read
    expect(
      await profileHolder(DIR, machine({ commandOf: async () => null })),
    ).toBeNull()
  })

  it('reads a real link, and does not take a leftover one for a holder', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vos-lock-'))
    try {
      expect(await profileHolder(dir)).toBeNull()
      // This process is alive and is no Chrome on this directory: the
      // shape of a lock whose PID was handed to another program.
      symlinkSync(`${hostname()}-${process.pid}`, join(dir, 'SingletonLock'))
      if (process.platform !== 'win32') {
        expect(await profileHolder(dir)).toBeNull()
        await expect(
          assertProfileFree(dir, 'session "acme"'),
        ).resolves.toBeUndefined()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('what is said', () => {
  it('names the open window and how to finish there', () => {
    const line = inUseLine('session "acme"', { pid: 4242, hold: 'window' })
    expect(line).toContain('session "acme" is open in a Chrome window')
    expect(line).toContain('vos session open is still running')
    expect(line).toContain('closing that window or pressing Enter')
    expect(line).toContain('then run this again')
  })

  it('names another command and says to wait for it', () => {
    const line = inUseLine('session "acme"', { pid: 4242, hold: 'command' })
    expect(line).toContain('in use by another vos command')
    expect(line).toContain('Wait for that command to finish')
  })

  it('says both ways out when the holder could not be seen', () => {
    const line = inUseLine('session "acme"', null)
    expect(line).toContain('in use by another browser')
    expect(line).toContain('vos session open')
    expect(line).toContain('wait for that one')
    expect(line).not.toMatch(/ProcessSingleton|SingletonLock/)
  })

  it('refuses with the sentence, as its own kind of error', async () => {
    const refusal = assertProfileFree(DIR, 'session "acme"', machine())
    await expect(refusal).rejects.toBeInstanceOf(ProfileInUseError)
    await expect(refusal).rejects.toThrow(
      inUseLine('session "acme"', { pid: 4242, hold: 'window' }),
    )
  })
})

describe("a launch that failed on the profile's lock", () => {
  it("is known by Chrome's own words", () => {
    for (const said of [
      // what the launcher says today, read off a real second launch
      'browserType.launchPersistentContext: Failed to create a ProcessSingleton for your profile directory. This usually means that the profile is already in use by another instance of Chromium.',
      'browserType.launchPersistentContext: Target page, context or browser has been closed\nBrowser logs:\n[pid=1][err] Failed to create a ProcessSingleton for your profile directory. This means that running multiple instances would start multiple browser processes rather than opening a new window in the existing process. Aborting now to avoid profile corruption.',
      '[err] Failed to create /tmp/x/SingletonLock: File exists (17)',
      '[out] Opening in existing browser session.',
      'The profile appears to be in use by another Google Chrome process (4242) on another computer (laptop.local).',
      'user data directory is already in use, please specify a unique value for --user-data-dir',
    ])
      expect(isProfileLockFailure(said)).toBe(true)
  })

  it('is not every launch failure', () => {
    for (const said of [
      "browserType.launchPersistentContext: Chromium distribution 'chrome' is not found",
      'net::ERR_CONNECTION_REFUSED at http://127.0.0.1:9',
      'Timeout 30000ms exceeded',
    ])
      expect(isProfileLockFailure(said)).toBe(false)
  })
})

describe('on the system Chrome', () => {
  let skip = ''
  try {
    systemChromePath()
  } catch (e) {
    skip = e instanceof Error ? e.message.split(':')[0] : String(e)
  }
  if (!skip && process.platform === 'win32')
    skip = 'the lock names nobody on Windows'

  it.skipIf(skip)(
    'refuses a second opener in words while the first holds the profile, and the first goes on',
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'vos-held-'))
      try {
        const inside = await withProfile(
          dir,
          async (ctx) => {
            const holder = await profileHolder(dir)
            const second = await withProfile(dir, async () => 'opened', {
              label: 'session "held"',
            }).then(
              (v) => ({ opened: v }),
              (e: unknown) => ({ refused: e }),
            )
            // The first still has its browser: it can open a page.
            const page = await ctx.newPage()
            await page.setContent('<title>still here</title>')
            return { holder, second, title: await page.title() }
          },
          { label: 'session "held"' },
        )
        expect(inside.holder?.hold).toBe('command')
        expect(inside.second).toHaveProperty('refused')
        const refused = (inside.second as { refused: unknown }).refused
        expect(refused).toBeInstanceOf(ProfileInUseError)
        expect((refused as Error).message).toBe(
          inUseLine('session "held"', inside.holder),
        )
        expect(inside.title).toBe('still here')
        // Closed, the profile is free again, and opens.
        expect(await profileHolder(dir)).toBeNull()
        expect(await withProfile(dir, async () => 'opened')).toBe('opened')
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    },
    120_000,
  )
})
