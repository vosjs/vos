import { describe, expect, it } from 'vitest'
import { DEFAULT_CAM_STYLE, DEFAULT_CURSOR_STYLE } from '@vosjs/studio-core'
import {
  clickTimes,
  destinationMechanics,
  endCardInk,
  pickTrack,
  proposeMotion,
  templateWords,
} from '../motionPlan'
import { applyDocOverrides } from '../docOverride'
import { lintDoc } from '../validateDoc'
import { proposeTransitions } from '../motionPlan'
import type { MusicCatalog } from '../motionPlan'
import type { ProjectDoc } from '@vosjs/studio-core'

function doc(): ProjectDoc {
  return {
    source: {
      videoKey: 'blob:recording',
      cursor: [
        { t: 0, x: 10, y: 10, type: 'move' },
        { t: 4000, x: 100, y: 100, type: 'down', button: 0 },
        { t: 4050, x: 100, y: 100, type: 'up', button: 0 },
        { t: 9000, x: 300, y: 100, type: 'down', button: 0 },
        { t: 9060, x: 300, y: 100, type: 'up', button: 0 },
      ],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 34000,
        width: 1920,
        height: 1080,
        fps: 30,
        steps: [
          { step: 0, id: 'settle', do: 'wait', tStart: 0, tEnd: 0.9 },
          { step: 1, id: 'hover', do: 'hover', tStart: 0.9, tEnd: 3.5 },
          { step: 2, id: 'open', do: 'click', tStart: 3.5, tEnd: 4.2 },
          { step: 3, id: 'loads', do: 'wait', tStart: 4.2, tEnd: 7 },
        ],
      },
    },
    segments: [{ in: 0, out: 34 }],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: {
      background: '#111',
      padding: 48,
      radius: 12,
      shadow: 0.4,
      border: 0,
      aspectRatio: 'native',
      browserBar: {
        kind: 'none',
        url: '',
        showUrl: true,
        showControls: true,
        height: 44,
      },
    },
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
  }
}

const catalog: MusicCatalog = {
  tracks: [
    {
      slug: 'fresh-focus',
      title: 'Fresh Focus',
      mood: 'upbeat',
      duration: 124,
      url: 'https://x/fresh.mp3',
    },
    {
      slug: 'slow-tide',
      title: 'Slow Tide',
      mood: 'calm',
      duration: 40,
      url: 'https://x/tide.mp3',
    },
  ],
  sfx: [
    {
      slug: 'sfx-click',
      title: 'Click',
      duration: 0.07,
      url: 'https://x/click.wav',
    },
  ],
}

const feed = {
  id: 'x-feed-cut',
  px: { w: 1920, h: 1080 },
  text: 'allowed' as const,
}
const loop = {
  id: 'github-readme-loop',
  px: { w: 1920, h: 1080 },
  text: 'none' as const,
}
const silent = {
  id: 'linkedin-feed-cut',
  px: { w: 1920, h: 1080 },
  text: 'allowed' as const,
}
const vertical = {
  id: 'shorts-linkedin-vertical-cut',
  px: { w: 1080, h: 1920 },
  text: 'expected' as const,
}

describe('proposeTransitions (a page change is a cut that moves)', () => {
  it('splits the clip at a navigated wait: the outgoing ends before the load, the incoming starts after it', () => {
    const d = doc()
    d.source.meta.steps![3].navigated = true
    const p = proposeMotion(d, {
      words: {},
      launch: {
        music: 'none',
        endCard: 'none',
        captions: 'none',
        clicks: 'none',
        entrance: 'none',
      },
      captions: [],
      catalog: null,
    })
    expect(p.doc.segments.map((s) => [s.in, s.out, s.anim])).toEqual([
      [0, 4.2, { exit: 'slide' }],
      [7, 34, { enter: 'slide' }],
    ])
    expect(p.notes).toEqual(['1 transition(s) slide'])
    expect(lintDoc(p.doc).problems).toEqual([])
    // A second pass leaves the cut as it is.
    const again = proposeMotion(p.doc, {
      words: {},
      launch: {
        music: 'none',
        endCard: 'none',
        captions: 'none',
        clicks: 'none',
        entrance: 'none',
      },
      captions: [],
      catalog: null,
    })
    expect(again.doc.segments.length).toBe(2)
    expect(again.notes).toEqual([])
  })

  it('a click that navigated with no wait settles by the house beat; the role picks the kind or switches it off', () => {
    const d = doc()
    d.source.meta.steps![2].navigated = true
    const fade = proposeTransitions(d, 'fade')
    expect(fade.doc.segments.map((s) => [s.in, s.out])).toEqual([
      [0, 4.2],
      [4.6, 34],
    ])
    expect(fade.doc.segments[1].anim).toEqual({ enter: 'fade' })
    const off = proposeMotion(d, {
      words: {},
      launch: {
        transitions: 'none',
        music: 'none',
        endCard: 'none',
        captions: 'none',
        clicks: 'none',
        entrance: 'none',
      },
      captions: [],
      catalog: null,
    })
    expect(off.doc.segments.length).toBe(1)
  })

  it('a change too close to a clip edge is named and skipped', () => {
    const d = doc()
    d.source.meta.steps![0].navigated = true
    const p = proposeTransitions(d, 'slide')
    expect(p.count).toBe(0)
    expect(p.skipped[0]).toMatch(/step settle/)
  })
})

describe('proposeMotion (the cut’s motion as data on the document)', () => {
  it('writes the entrance, the end card, a caption per beat, a bed and clicks onto the document', () => {
    const p = proposeMotion(doc(), {
      words: { headline: 'Ship it', brand: 'vosso', release: '1.7' },
      launch: { music: 'upbeat' },
      captions: [{ step: 1, id: 'hover', caption: 'Every program is a video' }],
      catalog,
    })
    // The card enters and, as its footage ends, recedes under the end
    // card: the one vocabulary, no field of its own for either.
    expect(p.doc.frame.anim).toEqual({
      enter: 'tilt-in',
      exit: { kind: 'recede', seconds: 2.5 },
    })
    expect(p.doc.endCard).toBeUndefined()
    expect(p.doc.frame.entrance).toBeUndefined()
    // The end card is clips after the footage, stamped where they came from.
    expect(p.doc.overlays?.map((o) => o.id)).toEqual([
      'endcard-title',
      'endcard-sub',
      'endcard-mark',
      'caption-1',
    ])
    const title = p.doc.overlays!.find((o) => o.id === 'endcard-title')!
    expect(title).toMatchObject({
      kind: 'text',
      text: 'Ship it',
      from: 'endcard',
      anim: { enter: 'rise', exit: 'none' },
    })
    expect(title.start).toBeCloseTo(34.35, 3)
    const sub = p.doc.overlays!.find((o) => o.id === 'endcard-sub')!
    expect((sub as { text: string }).text).toBe('vosso 1.7')
    const caption = p.doc.overlays!.find((o) => o.id === 'caption-1')!
    expect(caption).toMatchObject({
      text: 'Every program is a video',
      anim: { enter: 'rise', exit: 'fade' },
    })
    // It lands as its step (the hover, 0.9 to 3.5 s) begins.
    expect(caption.start).toBeCloseTo(0.9, 3)
    expect(p.doc.audio[0]).toMatchObject({
      id: 'bed',
      key: 'https://x/fresh.mp3',
      start: 0,
    })
    expect(
      p.doc.audio.filter((a) => a.id.startsWith('click-')).map((a) => a.start),
    ).toEqual([4, 9])
    expect(p.notes).toEqual([
      'enter tilt-in',
      'end card',
      '1 caption(s)',
      'bed fresh-focus',
      '2 click sound(s)',
    ])
    // The drawn cursor is off from where the footage ends to the end of
    // the film, so it never sits under the card's words.
    expect(p.doc.cursor.off).toEqual([{ in: 34, from: 'endcard' }])
    // The bed fills the whole output, the end card included.
    expect(p.doc.audio[0].out).toBeCloseTo(36.5, 3)
    // The document it writes is a document the lint accepts.
    expect(lintDoc(p.doc).problems).toEqual([])
    // Pure: the input is untouched.
    expect(doc().endCard).toBeUndefined()
  })

  it('replaces only its own proposals on a second pass and keeps the maker’s clips', () => {
    const first = proposeMotion(doc(), {
      words: { brand: 'vosso' },
      launch: { music: 'calm' },
      captions: [{ step: 1, caption: 'one' }],
      catalog,
    }).doc
    first.overlays = [
      ...(first.overlays ?? []),
      {
        id: 'mine',
        kind: 'text',
        text: 'my title',
        preset: 'title',
        start: 0,
        duration: 2,
        transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
      },
    ]
    first.audio.push({
      id: 'voice',
      key: 'https://x/voice.mp3',
      name: 'voice',
      start: 1,
      in: 0,
      out: 3,
      duration: 3,
      gain: 1,
      fadeIn: 0,
      fadeOut: 0,
    })
    const again = proposeMotion(first, {
      words: { brand: 'vosso' },
      launch: { music: 'upbeat', captions: 'none' },
      captions: [{ step: 1, caption: 'one' }],
      catalog,
    }).doc
    // The maker's clip stays; the end card's clips are re-laid after it.
    expect(again.overlays?.map((o) => o.id)).toEqual([
      'mine',
      'endcard-sub',
      'endcard-mark',
    ])
    expect(again.audio.map((a) => a.id)).toEqual([
      'voice',
      'bed',
      'click-0',
      'click-1',
    ])
    expect(again.audio.find((a) => a.id === 'bed')?.key).toBe(
      'https://x/fresh.mp3',
    )
  })

  it("a re-plan replaces the end card's cursor-off range and never a person's", () => {
    const first = proposeMotion(doc(), {
      words: { headline: 'Ship it' },
      launch: {},
      captions: [],
      catalog,
    }).doc
    first.cursor = {
      ...first.cursor,
      off: [...(first.cursor.off ?? []), { in: 5, out: 6 }],
    }
    // a longer cut: the card moves, and its range with it
    first.segments = [{ in: 0, out: 30 }]
    const again = proposeMotion(first, {
      words: { headline: 'Ship it' },
      launch: {},
      captions: [],
      catalog,
    }).doc
    expect(again.cursor.off).toEqual([
      { in: 5, out: 6 },
      { in: 30, from: 'endcard' },
    ])
    // a plan with no end card takes its range away and leaves the person's
    const none = proposeMotion(again, {
      words: { headline: 'Ship it' },
      launch: { endCard: 'none' },
      captions: [],
      catalog,
    }).doc
    expect(none.cursor.off).toEqual([{ in: 5, out: 6 }])
    expect(lintDoc(none).problems).toEqual([])
    // and with nothing left the field goes
    const bare = proposeMotion(
      proposeMotion(doc(), {
        words: { headline: 'Ship it' },
        launch: {},
        captions: [],
        catalog,
      }).doc,
      { words: {}, launch: { endCard: 'none' }, captions: [], catalog },
    ).doc
    expect(bare.cursor).not.toHaveProperty('off')
  })

  it('roles switch things off and say what could not be proposed', () => {
    const p = proposeMotion(doc(), {
      words: {},
      launch: {
        entrance: 'none',
        endCard: 'none',
        music: 'jazz-that-is-not-there',
        clicks: 'none',
      },
      captions: [],
      catalog,
    })
    expect(p.doc.frame.anim).toBeUndefined()
    expect(p.doc.overlays).toBeUndefined()
    expect(p.doc.audio).toEqual([])
    expect(p.skipped[0]).toMatch(
      /music "jazz-that-is-not-there" is not a catalog track or mood/,
    )
  })

  it('a bed loops to fill a longer cut and a mic ducks it; no clicks under a mic', () => {
    const d = doc()
    d.source.micKey = 'blob:mic'
    d.segments = [{ in: 0, out: 60 }]
    d.source.meta.durationMs = 60000
    const p = proposeMotion(d, {
      words: { brand: 'vosso' },
      launch: { music: 'slow-tide' },
      captions: [],
      catalog,
    })
    // 60 s of footage plus the 2.5 s end card the wordmark earns.
    expect(p.doc.audio[0]).toMatchObject({
      id: 'bed',
      loop: true,
      loopLen: 62.5,
      duck: true,
      gain: 0.35,
    })
    expect(p.doc.audio.filter((a) => a.id.startsWith('click-'))).toHaveLength(0)
  })

  it('a bed ducks under what the page played, and under a voice clip, with no mic', () => {
    const bed = (audio: ProjectDoc['audio']) => {
      const d = doc()
      d.audio = audio
      return proposeMotion(d, {
        words: { brand: 'vosso' },
        launch: { music: 'slow-tide' },
        captions: [],
        catalog,
      }).doc.audio.find((a) => a.id === 'bed')
    }
    const sound = {
      key: 'page-sound/voice.mp3',
      name: 'voice.mp3',
      start: 1,
      in: 0,
      out: 2,
      duration: 2,
      gain: 1,
      fadeIn: 0,
      fadeOut: 0,
    }
    expect(bed([])?.duck).toBe(false)
    expect(bed([{ ...sound, id: 'page-1-1', source: 'page' }])?.duck).toBe(true)
    expect(bed([{ ...sound, id: 'vo', kind: 'voice' }])?.duck).toBe(true)
    // A page's sound that says it is music is not a voice.
    expect(
      bed([{ ...sound, id: 'page-1-1', source: 'page', kind: 'music' }])?.duck,
    ).toBe(false)
  })

  it('a template the recipe names is laid at its anchor and takes the release words', () => {
    const template: ProjectDoc = {
      ...doc(),
      segments: [{ in: 0, out: 4 }],
      frame: {
        ...doc().frame,
        anim: { exit: { kind: 'fade', seconds: 0.5 } },
      },
      overlays: [
        {
          id: 'endcard-title',
          kind: 'text',
          text: 'placeholder',
          preset: 'title',
          start: 4.2,
          duration: 2.3,
          transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
        },
      ],
    }
    const p = proposeMotion(doc(), {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: { endCard: 'vos-t', entrance: 'none' },
      captions: [],
      catalog: null,
      templates: [{ from: 'vos-t', doc: template, at: 'end' }],
    })
    // The named template stands in for the house end card.
    expect(p.doc.overlays?.map((o) => o.id)).toEqual(['endcard-title'])
    expect(p.doc.overlays?.[0]).toMatchObject({
      from: 'vos-t',
      text: 'Ship it',
    })
    expect(p.doc.overlays?.[0].start).toBeCloseTo(34.2, 3)
    expect(p.doc.frame.anim).toEqual({ exit: { kind: 'fade', seconds: 0.5 } })
    expect(p.notes).toEqual(['vos-t at the end'])
    // A step anchor lands at the step's settle; an unknown step is said.
    const atStep = proposeMotion(doc(), {
      words: {},
      launch: { endCard: 'none', entrance: 'none' },
      captions: [],
      catalog: null,
      templates: [
        { from: 'vos-t', doc: template, at: { step: 'open' } },
        { from: 'vos-u', doc: template, at: { step: 'nope' } },
      ],
    })
    expect(atStep.doc.overlays?.[0].start).toBeCloseTo(4.4 + 4.2, 3)
    expect(atStep.skipped).toEqual(['vos-u: step nope was not recorded'])
    expect(
      templateWords({ headline: 'A', kicker: 'K', brand: 'B', release: '2' }),
    ).toEqual({
      'stage-title': 'A',
      'endcard-title': 'A',
      'stage-kicker': 'K',
      'stage-brand': 'B',
      'endcard-mark': 'B',
      'endcard-sub': 'B 2',
    })
    // A film with no brand and no release: the kicker is the line under
    // the title. It used to be said and laid nowhere.
    expect(templateWords({ headline: 'A', kicker: 'K' })).toEqual({
      'stage-title': 'A',
      'endcard-title': 'A',
      'stage-kicker': 'K',
      'endcard-sub': 'K',
    })
  })

  it('never puts two beat captions on screen at once: one the next follows too soon begins earlier, is read, and is said', () => {
    // Steps 1 (0.9 to 3.5), 2 (3.5 to 4.2) and 3 (4.2 to 7). Step 2's click
    // is over in 0.7 s and step 3's caption follows it then: too soon to
    // read "Open it" (2 s), so it begins 1.4 s ahead of its step, and step
    // 1's caption gives way to it by beginning sooner in turn.
    const p = proposeMotion(doc(), {
      words: { brand: 'vosso' },
      launch: { music: 'none' },
      captions: [
        { step: 1, caption: 'Hover the card' },
        { step: 2, caption: 'Open it' },
        { step: 3, caption: 'It loads' },
      ],
      catalog,
    })
    const caps = (p.doc.overlays ?? []).filter((o) =>
      o.id.startsWith('caption-'),
    )
    expect(caps.map((c) => c.id)).toEqual([
      'caption-1',
      'caption-2',
      'caption-3',
    ])
    expect(caps.map((c) => [c.start, c.duration])).toEqual([
      [0, 2],
      [2.1, 2],
      [4.2, 2.8],
    ])
    // Nothing dropped; the two that begin early are named with the fix.
    expect(p.skipped.filter((s) => s.startsWith('caption for'))).toEqual([])
    expect(p.led).toHaveLength(2)
    expect(p.led).toContainEqual(
      expect.stringMatching(
        /^the caption for step 2 begins 1\.40s before its step so it can be read \(2\.00s\) before the next caption; to let it begin with the step, give the step more time \(its ms, then record again\)/,
      ),
    )
    const lint = lintDoc(p.doc)
    expect(lint.problems).toEqual([])
    expect(lint.warnings.filter((w) => /to be read|same time/.test(w))).toEqual(
      [],
    )
  })

  it('says why, for every caption it cannot place: no step, a skipped step, a step the cut leaves out', () => {
    const d = doc()
    // Step 1 was skipped by the recorder, and the cut takes out 4.15 to 8 s,
    // which is where step 3 begins (4.2 s).
    d.source.meta.steps![1] = { ...d.source.meta.steps![1], skipped: true }
    d.segments = [
      { in: 0, out: 4.15 },
      { in: 8, out: 34 },
    ]
    const p = proposeMotion(d, {
      words: { brand: 'vosso' },
      launch: { music: 'none', endCard: 'none' },
      captions: [
        { step: 1, caption: 'Hover the card' },
        { step: 2, caption: 'Open it' },
        { step: 3, id: 'loads', caption: 'It loads' },
        { step: 9, caption: 'A step the take never had' },
        { step: 12, id: 'renamed', caption: 'A step renamed since' },
      ],
      catalog,
    })
    const caps = (p.doc.overlays ?? []).filter((o) =>
      o.id.startsWith('caption-'),
    )
    expect(caps.map((c) => c.id)).toEqual(['caption-2'])
    // Four captions asked for and not placed: four reasons, none silent.
    expect(p.skipped.filter((s) => s.startsWith('caption for step'))).toEqual([
      'caption for step 1: the recorder skipped it',
      'caption for step "loads": the cut leaves it out',
      'caption for step 9: the take records no such step (the script changed since it was recorded?)',
      'caption for step "renamed": the take records no such step (the script changed since it was recorded?)',
    ])
  })

  it('a caption leaves when its step ends, never lingering over the steps after it', () => {
    // Captions on steps 1 and 3 only: step 2 (an uncaptioned click) plays
    // between them. Step 1's caption leaves at 3.5 s, where its step ends,
    // not at 4.1 s where step 3's caption arrives.
    const p = proposeMotion(doc(), {
      words: { brand: 'vosso' },
      launch: { music: 'none' },
      captions: [
        { step: 1, caption: 'Hover the card' },
        { step: 3, caption: 'It loads' },
      ],
      catalog,
    })
    const one = p.doc.overlays!.find((o) => o.id === 'caption-1')!
    expect((one.start ?? 0) + one.duration).toBeCloseTo(3.5, 3)
    // A step shorter than its words keeps the caption up until they are read.
    const d = doc()
    d.source.meta.steps![2] = { ...d.source.meta.steps![2], tEnd: 3.8 }
    const short = proposeMotion(d, {
      words: { brand: 'vosso' },
      launch: { music: 'none' },
      captions: [{ step: 2, caption: 'Open the panel that lists every key' }],
      catalog,
    }).doc.overlays!.find((o) => o.id === 'caption-2')!
    // 0.3 s of step, seven words: 0.6 + 7 x 0.3 = 2.7 s.
    expect(short.duration).toBeCloseTo(2.7, 3)
  })

  it('a beat caption late in the footage leaves before the end card arrives', () => {
    const d = doc()
    d.source.meta.steps!.push(
      { step: 4, id: 'late', do: 'click', tStart: 31.5, tEnd: 32 },
      { step: 5, id: 'last', do: 'click', tStart: 33.1, tEnd: 33.4 },
    )
    const p = proposeMotion(d, {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: { music: 'none' },
      captions: [
        { step: 4, caption: 'Almost there' },
        { step: 5, caption: 'Almost too late' },
      ],
      catalog,
    })
    const late = p.doc.overlays!.find((o) => o.id === 'caption-4')!
    const last = p.doc.overlays!.find((o) => o.id === 'caption-5')!
    // Step 5 begins 0.9 s before the footage ends (34 s): its caption
    // begins 1.1 s sooner so it is read by then, never over the end card's
    // words (34.35 s), and step 4's gives way to it.
    expect(last.start).toBeCloseTo(32, 3)
    expect((last.start ?? 0) + last.duration).toBeCloseTo(34, 3)
    expect(late.start).toBeCloseTo(29.9, 3)
    expect((late.start ?? 0) + late.duration).toBeCloseTo(31.9, 3)
    expect(p.led).toContainEqual(
      expect.stringMatching(
        /^the caption for step 5 begins 1\.10s before its step so it can be read \(2\.00s\) before its clip ends/,
      ),
    )
    expect(lintDoc(p.doc).problems).toEqual([])
    // A caption that would be gone as its step begins is still dropped,
    // with the time it needs and the time it has.
    const tight = doc()
    tight.source.meta.steps!.push({
      step: 4,
      id: 'last',
      do: 'click',
      tStart: 33.9,
      tEnd: 34,
    })
    const dropped = proposeMotion(tight, {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: { music: 'none' },
      captions: [{ step: 4, caption: 'Too late to read' }],
      catalog,
    })
    expect(dropped.doc.overlays!.some((o) => o.id === 'caption-4')).toBe(false)
    expect(dropped.skipped).toContainEqual(
      expect.stringMatching(
        /^caption for step 4: it needs 2\.00s to be read \(4 words\) and has 0\.10s before its clip ends, so it would be gone as its step begins; 1\.90s more after its step \(a wait step\), then a new recording, gives it room$/,
      ),
    )
  })

  it('pickTrack and clickTimes', () => {
    expect(pickTrack(catalog, 'calm')!.slug).toBe('slow-tide')
    expect(pickTrack(catalog, 'none')).toBeNull()
    expect(pickTrack(null, 'upbeat')).toBeNull()
    expect(clickTimes(doc(), [3, 34])).toEqual([1, 6])
  })

  it('the end card’s ink follows the ground', () => {
    expect(endCardInk(null, null)).toBeNull()
    expect(
      endCardInk({ kind: 'dark', ground: '#07080b' } as never, {
        ink: '#123456',
      }),
    ).toBe('#ffffff')
    expect(
      endCardInk({ kind: 'plate', ground: '#f0f2f4' } as never, {
        ink: '#123456',
      }),
    ).toBe('#123456')
    expect(
      endCardInk({ kind: 'plate', ground: '#f0f2f4' } as never, null),
    ).toBe('#111111')
  })
})

describe('destinationMechanics (what the spec does at render time)', () => {
  const proposed = proposeMotion(doc(), {
    words: { headline: 'Ship it', brand: 'vosso' },
    launch: { music: 'upbeat' },
    captions: [{ step: 1, caption: 'x' }],
    catalog,
  }).doc

  it('a feed cut that plays sound keeps the document as it is', () => {
    const m = destinationMechanics(feed, proposed)
    expect(m.set).toEqual([])
    expect(m.unset).toEqual([])
  })

  it("a loop drops the card's motion, every template clip, the captions and the sound, and the result lints", () => {
    const m = destinationMechanics(loop, proposed)
    const d = structuredClone(proposed)
    applyDocOverrides(d, { set: m.set, unset: m.unset })
    expect(d.frame.anim).toBeUndefined()
    expect(d.audio).toEqual([])
    expect(d.overlays).toEqual([])
    // the end card's cursor-off range goes with it (a blink at the wrap)
    expect(d.cursor.off).toEqual([])
    expect(lintDoc(d).problems).toEqual([])
    expect(m.notes).toEqual([
      'loop: no card motion',
      'no template clips, no captions',
    ])
  })

  it('a silent channel mutes the bed and keeps the words', () => {
    const m = destinationMechanics(silent, proposed)
    expect(m.set).toEqual(['audio=[]'])
    expect(m.unset).toEqual([])
  })

  it('the vertical cut reframes and follows the camera', () => {
    const m = destinationMechanics(vertical, proposed)
    expect(m.set).toContain('frame.fit=cover')
    expect(m.set).toContain('frame.focusFollow=camera')
    expect(m.set.some((s) => s.startsWith('frame.inset='))).toBe(true)
  })
})

describe('a template stamped from: endcard is the end card', () => {
  const endCardTemplate = (): ProjectDoc => ({
    ...doc(),
    segments: [{ in: 0, out: 4 }],
    freeze: [{ id: 'f0', at: 4, seconds: 2.5 }],
    frame: { ...doc().frame, anim: { exit: { kind: 'recede', seconds: 2.5 } } },
    overlays: [
      {
        id: 'endcard-title',
        kind: 'text',
        text: 'Placeholder',
        preset: 'title',
        start: 4.5,
        duration: 2,
        transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
        anim: { enter: 'fade', exit: 'none' },
      },
    ],
    audio: [],
  })

  it('takes the place of the house clips and carries its freeze', () => {
    const p = proposeMotion(doc(), {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: {},
      captions: [],
      catalog,
      templates: [{ from: 'endcard', doc: endCardTemplate(), at: 'end' }],
    })
    const titles = (p.doc.overlays ?? []).filter(
      (o) => o.id === 'endcard-title',
    )
    expect(titles).toHaveLength(1)
    expect(titles[0].from).toBe('endcard')
    expect(titles[0].kind === 'text' && titles[0].text).toBe('Ship it')
    // The template's freeze, not the house one: 2.5 s at the footage end.
    expect(p.doc.freeze?.map((f) => [f.seconds, f.from])).toEqual([
      [2.5, 'endcard'],
    ])
    // No house sub line beside it.
    expect((p.doc.overlays ?? []).some((o) => o.id === 'endcard-sub')).toBe(
      false,
    )
    // The cursor leaves where the footage ends, its words coming later.
    expect(p.doc.cursor.off).toEqual([{ in: 34, from: 'endcard' }])
  })

  it('endCard: none drops it with the house clips', () => {
    const p = proposeMotion(doc(), {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: { endCard: 'none' },
      captions: [],
      catalog,
      templates: [{ from: 'endcard', doc: endCardTemplate(), at: 'end' }],
    })
    expect((p.doc.overlays ?? []).some((o) => o.from === 'endcard')).toBe(false)
    expect((p.doc.freeze ?? []).some((f) => f.from === 'endcard')).toBe(false)
    expect(p.doc.cursor.off).toBeUndefined()
  })
})

describe('the end card on a take of many media', () => {
  it('freezes the last clip on its own media', () => {
    const base = doc()
    const d: ProjectDoc = {
      ...base,
      media: [{ ...base.source, id: 'm1', videoKey: 'blob:b' }],
      segments: [
        { in: 0, out: 10 },
        { in: 1, out: 5, media: 'm1' },
      ],
    }
    const p = proposeMotion(d, {
      words: { headline: 'Ship it', brand: 'vosso', release: '1.7' },
      launch: {},
      captions: [],
      catalog,
    })
    const fz = p.doc.freeze!.find((f) => f.from)
    expect(fz).toMatchObject({ at: 5, media: 'm1' })
  })
})

describe('the end card keeps a freeze the take owns at its end', () => {
  it('grows it to the card’s seconds and lays no second one', () => {
    const base = doc()
    const last = base.segments.at(-1)!
    const d: ProjectDoc = {
      ...base,
      freeze: [{ id: 'rest', at: last.out, seconds: 1 }],
    }
    const p = proposeMotion(d, {
      words: { headline: 'Ship it', brand: 'vosso', release: '1.7' },
      launch: {},
      captions: [],
      catalog,
    })
    const atEnd = p.doc.freeze!.filter((f) => Math.abs(f.at - last.out) < 1e-9)
    expect(atEnd).toHaveLength(1)
    expect(atEnd[0]).toMatchObject({ id: 'rest' })
    expect(atEnd[0].from).toBeUndefined()
    expect(atEnd[0].seconds).toBeGreaterThanOrEqual(1)
  })
})
