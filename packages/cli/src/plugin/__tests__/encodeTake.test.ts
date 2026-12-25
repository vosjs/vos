import { afterAll, describe, expect, it } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ENCODE_MIN_MS,
  dropStaleParts,
  encodeFailedLine,
  encodeRefusal,
  encodeState,
  encodeTimeoutMs,
  noRecordingLine,
} from '../encode'
import { startTakeServer } from '../server'

/**
 * A take is on disk before it is encoded, so an encode that fails costs no
 * footage: these hold what the CLI reads of such a directory, what it says,
 * and that the door the recording comes home through never leaves half of
 * one under the recording's name.
 */
const made: string[] = []
const takeDir = (o: {
  frames?: number
  recording?: number
  meta?: unknown
}): string => {
  const dir = mkdtempSync(join(tmpdir(), 'vos-encode-'))
  made.push(dir)
  if (o.meta !== undefined)
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(o.meta))
  if (o.frames) {
    mkdirSync(join(dir, 'frames'))
    const index = []
    for (let i = 0; i < o.frames; i++) {
      const name = `${String(i).padStart(6, '0')}.jpg`
      writeFileSync(join(dir, 'frames', name), Buffer.alloc(8, 1))
      index.push({ file: name, tMs: i * 40 })
    }
    writeFileSync(join(dir, 'frames.json'), JSON.stringify(index))
  }
  if (o.recording !== undefined)
    writeFileSync(join(dir, 'recording.webm'), Buffer.alloc(o.recording, 3))
  return dir
}
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true })
})

describe('how long an encode may take', () => {
  it('is never under ten minutes', () => {
    expect(ENCODE_MIN_MS).toBe(600_000)
    expect(encodeTimeoutMs(30_000)).toBe(ENCODE_MIN_MS)
    expect(encodeTimeoutMs(undefined)).toBe(ENCODE_MIN_MS)
    expect(encodeTimeoutMs(Number.NaN)).toBe(ENCODE_MIN_MS)
    expect(encodeTimeoutMs(-5)).toBe(ENCODE_MIN_MS)
  })

  it('grows with the take, so a long one is not cut off while encoding well', () => {
    // Eighteen minutes of a session at work: six times its own length.
    expect(encodeTimeoutMs(18 * 60_000)).toBe(108 * 60_000)
    expect(encodeTimeoutMs(229_000)).toBe(1_374_000)
  })
})

describe('what a take directory holds of its footage', () => {
  it('reads the frames, the recording and the length', () => {
    const dir = takeDir({ frames: 3, meta: { durationMs: 1200 } })
    expect(encodeState(dir)).toEqual({
      frames: 3,
      recordingBytes: 0,
      durationMs: 1200,
    })
  })

  it('counts no frames when the index or the directory is gone', () => {
    const dir = takeDir({ recording: 64, meta: { durationMs: 900 } })
    expect(encodeState(dir).frames).toBe(0)
    expect(encodeState(dir).recordingBytes).toBe(64)
    const indexOnly = takeDir({ meta: { durationMs: 900 } })
    writeFileSync(join(indexOnly, 'frames.json'), '[{"file":"a.jpg","t":0}]')
    expect(encodeState(indexOnly).frames).toBe(0)
    const broken = takeDir({ frames: 2, meta: { durationMs: 900 } })
    writeFileSync(join(broken, 'frames.json'), '{not json')
    expect(encodeState(broken).frames).toBe(0)
  })

  it('reads a directory with no meta as no take', () => {
    const dir = takeDir({ frames: 2 })
    expect(encodeState(dir).durationMs).toBeNull()
  })
})

describe('when vos encode runs, and what it says when it will not', () => {
  it('runs on a take that holds its frames and no recording', () => {
    const state = { frames: 40, recordingBytes: 0, durationMs: 1600 }
    expect(encodeRefusal('take', state, false)).toBeNull()
  })

  it('treats an empty recording file as no recording', () => {
    const dir = takeDir({ frames: 2, recording: 0, meta: { durationMs: 80 } })
    expect(encodeRefusal(dir, encodeState(dir), false)).toBeNull()
  })

  it('asks for --force before encoding over a recording', () => {
    const state = { frames: 40, recordingBytes: 9000, durationMs: 1600 }
    expect(encodeRefusal('take', state, false)).toContain('--force')
    expect(encodeRefusal('take', state, true)).toBeNull()
  })

  it('says a finished take has nothing left to encode, force or not', () => {
    const state = { frames: 0, recordingBytes: 9000, durationMs: 1600 }
    for (const force of [false, true]) {
      const said = encodeRefusal('take', state, force)
      expect(said).toContain('already has its recording')
      expect(said).toContain('--keep-frames')
    }
  })

  it('says so when there is nothing to encode from, or no take at all', () => {
    expect(
      encodeRefusal(
        'take',
        { frames: 0, recordingBytes: 0, durationMs: 1 },
        false,
      ),
    ).toContain('Record it again')
    expect(
      encodeRefusal(
        'dir',
        { frames: 5, recordingBytes: 0, durationMs: null },
        false,
      ),
    ).toContain('not a recorded take')
  })
})

describe('what is said of a take with no recording', () => {
  it('names the command that writes it while the frames are still there', () => {
    const dir = takeDir({ frames: 2, meta: { durationMs: 80 } })
    expect(noRecordingLine(dir, 'record it')).toBe(
      `${dir} has no recording yet, but it holds the frames of one: vos encode ${dir} writes it`,
    )
  })

  it("keeps the verb's own advice when there are no frames", () => {
    const dir = takeDir({ meta: { durationMs: 80 } })
    expect(noRecordingLine(dir, 'record it')).toBe('record it')
  })

  it('says a failed encode lost nothing and how to finish', () => {
    const said = encodeFailedLine('demo', 'encode timed out')
    expect(said.startsWith('encode timed out\n')).toBe(true)
    expect(said).toContain('Nothing recorded was lost')
    expect(said).toContain('vos encode demo')
    expect(said).toContain('vos plan demo')
  })
})

describe('the door a recording comes home through', () => {
  const post = (
    base: string,
    name: string,
    send: (req: ReturnType<typeof request>) => void,
  ): Promise<number> =>
    new Promise((resolve, reject) => {
      const u = new URL(base)
      const req = request(
        {
          host: u.hostname,
          port: u.port,
          path: `/save?name=${name}`,
          method: 'POST',
          headers: {
            'sec-fetch-site': 'same-origin',
            'transfer-encoding': 'chunked',
          },
        },
        (res) => {
          res.resume()
          res.on('end', () => resolve(res.statusCode ?? 0))
        },
      )
      req.on('error', reject)
      send(req)
    })

  it('writes a large body to the file, whole', async () => {
    const dir = takeDir({ meta: { durationMs: 80 } })
    const server = await startTakeServer(dir, {})
    try {
      // The door has no rule about size: four megabytes cross a stream's
      // buffer as many times over as a recording's hundreds do.
      const part = Buffer.alloc(1024 * 1024, 7)
      const status = await post(server.base, 'recording.webm', (req) => {
        for (let i = 0; i < 4; i++) req.write(part)
        req.end()
      })
      expect(status).toBe(200)
      const saved = readFileSync(join(dir, 'recording.webm'))
      expect(saved.length).toBe(4 * 1024 * 1024)
      expect(saved.equals(Buffer.alloc(4 * 1024 * 1024, 7))).toBe(true)
      expect(readdirSync(dir).filter((n) => n.endsWith('.part'))).toEqual([])
    } finally {
      server.close()
    }
  })

  it('leaves the recording a take already has when an upload is cut short', async () => {
    const dir = takeDir({ recording: 32, meta: { durationMs: 80 } })
    const server = await startTakeServer(dir, {})
    try {
      await post(server.base, 'recording.webm', (req) => {
        req.write(Buffer.alloc(64 * 1024, 9))
        // The page dies mid-upload: the socket goes without the body's end.
        setTimeout(() => req.destroy(), 50)
      }).catch(() => 0)
      for (let i = 0; i < 100; i++) {
        if (!readdirSync(dir).some((n) => n.endsWith('.part'))) break
        await new Promise((r) => setTimeout(r, 20))
      }
      const kept = readFileSync(join(dir, 'recording.webm'))
      expect(kept.length).toBe(32)
      expect(kept.every((b) => b === 3)).toBe(true)
      expect(readdirSync(dir).filter((n) => n.endsWith('.part'))).toEqual([])
    } finally {
      server.close()
    }
  })

  it('clears what an encode killed mid-save left, and nothing else', () => {
    const dir = takeDir({ recording: 32, meta: { durationMs: 80 } })
    writeFileSync(join(dir, '.recording.webm.0123456789ab.part'), 'half')
    writeFileSync(join(dir, '.recording.webm.part'), 'not ours')
    writeFileSync(join(dir, 'notes.part'), 'a file of the person')
    expect(dropStaleParts(dir)).toBe(1)
    expect(readdirSync(dir).sort()).toEqual(
      [
        '.recording.webm.part',
        'meta.json',
        'notes.part',
        'recording.webm',
      ].sort(),
    )
    expect(dropStaleParts(join(dir, 'missing'))).toBe(0)
  })

  it('still writes nothing a page may not name', async () => {
    const dir = takeDir({ meta: { durationMs: 80 } })
    const server = await startTakeServer(dir, {})
    try {
      const status = await post(server.base, 'doc.json', (req) => {
        req.end('{}')
      })
      expect(status).toBe(404)
      expect(existsSync(join(dir, 'doc.json'))).toBe(false)
    } finally {
      server.close()
    }
  })
})
