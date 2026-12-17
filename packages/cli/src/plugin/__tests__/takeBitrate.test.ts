import { describe, expect, it } from 'vitest'
import { takeBitrate } from '../args'

describe('recording render bitrate', () => {
  it('preserves the default when absent', () => {
    expect(takeBitrate({})).toBeUndefined()
  })
  it('passes bits per second to the encoder', () => {
    expect(takeBitrate({ bitrate: '4000000' })).toBe(4_000_000)
  })
  it.each(['', '0', '-10', '4.4', '3Mbps', 'Infinity', '1e21', true] as const)(
    'rejects %s',
    (bitrate) => {
      expect(() => takeBitrate({ bitrate })).toThrow(/--bitrate/)
    },
  )
})
