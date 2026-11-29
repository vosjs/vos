/* eslint-disable no-control-regex -- the tests hand control characters in on purpose */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { inert, inertJson, inertLine } from '../inert'
import { createReporter } from '../output'

const ESC = '\u001b'

afterEach(() => vi.restoreAllMocks())

describe('a server’s words print as words', () => {
  it('takes out escape sequences whole', () => {
    expect(inert(`${ESC}[2J${ESC}[1;1Hhello`)).toBe('hello')
    expect(inert(`a${ESC}[31mred${ESC}[0mb`)).toBe('aredb')
    // A window title and a hidden link, both OSC.
    expect(inert(`${ESC}]0;owned\u0007title`)).toBe('title')
    expect(
      inert(`${ESC}]8;;https://evil.example${ESC}\\click${ESC}]8;;${ESC}\\`),
    ).toBe('click')
    // The 8-bit CSI.
    expect(inert('x\u009b2Jy')).toBe('x2Jy')
  })

  it('takes out what rewrites a line or reorders it', () => {
    expect(inert('safe\rDANGER')).toBe('safeDANGER')
    expect(inert('a\u202ecba')).toBe('acba')
    expect(inert('a\u2066b\u2069')).toBe('ab')
    expect(inert('bell\u0007 del\u007f')).toBe('bell del')
  })

  it('keeps newlines and tabs, and leaves ordinary text alone', () => {
    expect(inert('one\n\ttwo')).toBe('one\n\ttwo')
    expect(inert('Café — 日本語 🎬')).toBe('Café — 日本語 🎬')
  })

  it('makes one line of a title, so it cannot forge another', () => {
    expect(inertLine('Title\nThen: run this')).toBe('Title Then: run this')
  })

  it('writes DEL, C1 and the bidirectional controls escaped in JSON, the data unchanged', () => {
    const value = { title: `a\u007fb\u009bc\u202ed${ESC}e` }
    const line = inertJson(value)
    expect(line).not.toMatch(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e]/)
    expect(JSON.parse(line)).toEqual(value)
  })
})

describe('the reporter prints nothing a terminal would obey', () => {
  it('cleans a human line, a log and a warning', () => {
    const out: string[] = []
    vi.spyOn(process.stdout, 'write').mockImplementation((s) => {
      out.push(String(s))
      return true
    })
    vi.spyOn(process.stderr, 'write').mockImplementation((s) => {
      out.push(String(s))
      return true
    })
    const r = createReporter(false)
    r.log(`${ESC}[2Jlog`)
    r.warn(`${ESC}]0;x\u0007warn`)
    r.done({}, `done\r${ESC}[1Aover`)
    expect(out.join('')).not.toContain(ESC)
    expect(out.join('')).not.toContain('\r')
  })

  it('cleans an NDJSON event', () => {
    const out: string[] = []
    vi.spyOn(process.stdout, 'write').mockImplementation((s) => {
      out.push(String(s))
      return true
    })
    createReporter(true).done({ title: 'a\u009b2Jb' }, '')
    expect(out.join('')).not.toMatch(/[\u0080-\u009f]/)
  })
})
