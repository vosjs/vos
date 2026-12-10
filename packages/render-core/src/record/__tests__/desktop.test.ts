import { describe, expect, it } from 'vitest'
import { validateActions } from '../actions'
import {
  DESKTOP_FIND_MS,
  DesktopPlayError,
  desktopChord,
  desktopPlay,
  desktopProblems,
  runDesktopSetup,
  runDesktopSteps,
  textSelector,
} from '../desktop'
import type { ActionsFile } from '../actions'
import type { DesktopAnswer, DesktopCommand, DesktopSession } from '../desktop'

// The desktop step loop, over a session that stands in for the helper: it
// keeps the take's clock, knows a few elements by selector, and says what it
// was asked to do. What is held here is the loop: which commands a step
// becomes, how it waits, what it reports, and what it refuses.

function fakeClock() {
  let t = 1000
  return {
    now: () => t,
    sleep: async (ms: number) => {
      t += ms
    },
    spend: (ms: number) => {
      t += ms
    },
  }
}

interface Element {
  rect: { x: number; y: number; w: number; h: number }
  name?: string
  enabled?: boolean
  /** Appears this many ms into the take. */
  from?: number
  /** Gone from this many ms into the take. */
  until?: number
}

function fakeSession(
  elements: Record<string, Element>,
  o: {
    fail?: Record<string, { code: string; message: string }>
    /** What the keyboard is on, as the session reports it. Default: a text area. */
    focus?: { role: string; name?: string } | null
    /** A helper from before the question existed: it does not know the command. */
    noFocusCommand?: boolean
    /** The window's tree cannot be read between these ms of the take. */
    noTree?: [number, number]
  } = {},
) {
  const clock = fakeClock()
  // The take began 250 ms before this side's clock read 1000.
  const take = () => clock.now() - 750
  const sent: DesktopCommand[] = []
  const COST: Record<string, number> = {
    locate: 4,
    now: 0,
    click: 420,
    hover: 300,
    type: 600,
    press: 60,
    scroll: 300,
    drag: 900,
    move: 250,
  }
  const there = (selector: string) => {
    const e = elements[selector]
    if (!e) return undefined
    if (e.from !== undefined && take() < e.from) return undefined
    if (e.until !== undefined && take() >= e.until) return undefined
    return e
  }
  const session: DesktopSession = {
    send: async (command) => {
      sent.push(command)
      const failure = o.fail?.[command.do]
      if (failure) return { ok: false, ...failure }
      const tStart = take()
      const selector = 'selector' in command ? command.selector : undefined
      const e = selector !== undefined ? there(selector) : undefined
      if (command.do === 'focused') {
        if (o.noFocusCommand)
          return {
            ok: false,
            code: 'bad-request',
            message: '"focused" is not a command.',
          }
        const on = o.focus === undefined ? { role: 'textarea' } : o.focus
        return {
          ok: true,
          tStart,
          tEnd: take(),
          frontmost: true,
          ...(on ? { focused: { ...on, rect: TITLE.rect } } : {}),
        }
      }
      if (command.do === 'locate') {
        clock.spend(COST.locate!)
        if (o.noTree && take() >= o.noTree[0] && take() < o.noTree[1])
          return {
            ok: false,
            code: 'no-tree',
            message:
              'The window offers no accessibility tree to find elements in.',
          }
        return e
          ? {
              ok: true,
              tStart,
              tEnd: take(),
              count: 1,
              enabled: e.enabled ?? true,
              rect: e.rect,
              ...(e.name ? { name: e.name } : {}),
            }
          : { ok: true, tStart, tEnd: take(), count: 0 }
      }
      if (selector !== undefined && !e)
        return {
          ok: false,
          code: 'not-found',
          message: `Nothing in the window matches ${selector}.`,
        }
      clock.spend(COST[command.do] ?? 0)
      const answer: DesktopAnswer = {
        ok: true,
        tStart,
        tEnd: take(),
        ...(e ? { rect: e.rect, count: 1, enabled: e.enabled ?? true } : {}),
        ...(command.do === 'click' ? { pressed: e?.enabled !== false } : {}),
      }
      return answer
    },
  }
  return { session, clock, sent, take }
}

const SAVE = { rect: { x: 15, y: 53, w: 82, h: 30 }, name: 'Save' }
const TITLE = { rect: { x: 15, y: 95, w: 202, h: 26 }, name: 'Title' }

const run = (
  elements: Record<string, Element>,
  actions: ActionsFile,
  opts: Parameters<typeof runDesktopSteps>[3] = {},
  o: Parameters<typeof fakeSession>[1] = {},
) => {
  const fake = fakeSession(elements, o)
  const logs: string[] = []
  return runDesktopSteps(fake.session, actions, (m) => logs.push(m), {
    clock: fake.clock,
    ...opts,
  }).then((result) => ({ ...fake, logs, result }))
}

describe('desktopProblems', () => {
  it('lets a script of desktop steps through', () => {
    const actions: ActionsFile = {
      app: 'TextEdit',
      viewport: { width: 900, height: 600 },
      steps: [
        { do: 'click', selector: "button[name='Save']", id: 'save' },
        { do: 'type', selector: 'textarea', text: 'hello' },
        { do: 'press', keys: ['Mod+S', 'Enter'] },
        { do: 'scroll', dy: 200 },
        { do: 'hover', x: 10, y: 10 },
        { do: 'drag', selector: 'slider', tx: 300, ty: 40 },
        { do: 'expect', text: 'Saved', timeout: 10 },
        { do: 'wait', ms: 500 },
      ],
    }
    expect(validateActions(actions)).toEqual([])
    expect(desktopProblems(actions)).toEqual([])
  })

  it('refuses what only a page has, each in words', () => {
    const actions = {
      url: 'https://example.com',
      mask: [{ selector: '.email' }],
      ready: 'networkidle',
      settle: true,
      steps: [
        { do: 'paste', text: 'x' },
        { do: 'download', selector: 'a' },
        { do: 'await', until: { selector: 'x' } },
        { do: 'expect', js: 'true' },
        { do: 'click', selector: 'x', button: 'middle' },
        { do: 'drag', path: [[0, 0]] },
        { do: 'press', keys: 'Meta++' },
        { do: 'click', selector: 'x', settle: true },
      ],
    } as unknown as ActionsFile
    const problems = desktopProblems(actions)
    expect(problems).toHaveLength(11)
    expect(problems[0]).toMatch(/^url is not part of a desktop script/)
    expect(problems.join('\n')).toMatch(/steps\[2\]: await .* use expect/)
    expect(problems.join('\n')).toMatch(/steps\[3\]: expect js runs in a page/)
  })

  it('refuses a selector that is not one where the script names it, before a step runs', () => {
    // The host hands in the driver's own check; this one knows one mistake.
    const selectorProblem = (selector: string) =>
      selector.includes('^=')
        ? `The selector "${selector}" is not one: = or *= is expected (at character 11).`
        : null
    const actions = {
      app: 'Claude',
      mask: [{ selector: "popup[name^='Account']" }],
      setup: [{ do: 'click', selector: "button[name^='New']" }],
      teardown: [{ do: 'if', selector: "button[name='Stop']" }],
      steps: [
        { do: 'click', selector: "button[name='Artifacts']" },
        { do: 'click', selector: "popup[name^='Folder']" },
        { do: 'expect', gone: "button[name^='Send']" },
        {
          do: 'click',
          selector: "button[name='Run']",
          frame: "group[name^='Result']",
        },
      ],
    } as unknown as ActionsFile
    expect(desktopProblems(actions)).toEqual([])
    const problems = desktopProblems(actions, { selectorProblem })
    expect(problems.map((p) => p.split(':')[0])).toEqual([
      'mask[0]',
      'setup[0]',
      'steps[1]',
      'steps[2] gone',
      'steps[3] frame',
    ])
    expect(problems[2]).toMatch(/= or \*= is expected \(at character 11\)/)
  })

  it('takes a mask, a setup and a teardown, and refuses what in them is a page’s', () => {
    const ok = {
      app: 'Claude',
      mask: [{ selector: "popup[name*='Account']" }],
      setup: [{ do: 'press', key: 'Escape' }],
      teardown: [
        { do: 'if', selector: "button[name='Send']" },
        { do: 'click', selector: "textarea[name='Prompt']" },
        { do: 'press', key: 'Meta+A' },
      ],
      steps: [{ do: 'wait', ms: 100 }],
    } as unknown as ActionsFile
    expect(validateActions(ok)).toEqual([])
    expect(desktopProblems(ok)).toEqual([])
    const no = {
      app: 'Claude',
      mask: [{ selector: 'text', as: 'text', text: 'someone' }],
      setup: [{ do: 'goto', url: 'https://example.com' }],
      steps: [{ do: 'wait', ms: 100 }],
    } as unknown as ActionsFile
    const problems = desktopProblems(no)
    expect(problems).toHaveLength(2)
    expect(problems[0]).toMatch(/^mask\[0\]: as "text" rewrites a page/)
    expect(problems[1]).toMatch(/^setup\[0\]: goto opens a page/)
  })

  it("onSkip and a type with no field are a desktop script's", () => {
    const steps = [{ do: 'type', text: 'x', focus: false }]
    expect(validateActions({ app: 'Code', onSkip: 'continue', steps })).toEqual(
      [],
    )
    expect(validateActions({ steps }, { desktop: true })).toEqual([])
    // A page's refusal says how a desktop script differs: a right script was
    // once refused with three words and no way to tell why.
    expect(validateActions({ steps })[0]).toMatch(
      /^steps\[0\]: type needs a selector \(a desktop app's script may leave it out with focus: false, and says so by naming "app"/,
    )
    expect(validateActions({ steps: [{ do: 'type', text: 'x' }] })).toEqual([
      'steps[0]: type needs a selector',
    ])
    expect(
      validateActions({ app: 'Code', steps: [{ do: 'type', text: 'x' }] }),
    ).toEqual([
      'steps[0]: type needs a selector, or focus: false to type where the keyboard already is',
    ])
    expect(
      validateActions({
        url: 'https://example.com',
        onSkip: 'stop',
        steps: [{ do: 'wait', ms: 1 }],
      })[0],
    ).toMatch(/^onSkip is a desktop script’s/)
    expect(
      validateActions({
        app: 'Code',
        onSkip: 'maybe',
        steps: [{ do: 'wait', ms: 1 }],
      }),
    ).toEqual(['onSkip must be "stop" or "continue"'])
  })

  it('a script names a url or an app, never both', () => {
    expect(
      validateActions({
        url: 'https://example.com',
        app: 'TextEdit',
        steps: [{ do: 'wait', ms: 1 }],
      }),
    ).toContain('a script records a url or an app, not both')
    expect(
      validateActions({ app: '  ', steps: [{ do: 'wait', ms: 1 }] }),
    ).toContain('app must be an app’s name or bundle id')
  })
})

describe('desktopChord and textSelector', () => {
  it('reads Mod as Command', () => {
    expect(desktopChord('Mod+S')).toBe('Meta+S')
    expect(desktopChord('ControlOrMeta+Shift+P')).toBe('Meta+Shift+P')
    expect(desktopChord('Enter')).toBe('Enter')
    expect(desktopChord('Control+A')).toBe('Control+A')
  })
  it('makes words a selector, quotes kept safe', () => {
    expect(textSelector('Saved')).toBe("*[name*='Saved']")
    expect(textSelector("it's \\ done")).toBe("*[name*='it\\'s \\\\ done']")
  })
})

describe('runDesktopSteps', () => {
  it('turns steps into commands and spans on the take clock', async () => {
    const { result, sent } = await run(
      { "button[id='save']": SAVE, "textfield[id='title']": TITLE },
      {
        steps: [
          { do: 'click', selector: "button[id='save']", id: 'save', ms: 600 },
          {
            do: 'type',
            selector: "textfield[id='title']",
            text: 'hello',
            replace: true,
          },
          { do: 'press', keys: ['Mod+S', 'Enter'] },
          { do: 'wait', ms: 300 },
        ],
      },
    )
    expect(sent.map((c) => c.do)).toEqual([
      'now',
      'locate', // the click waits for its target
      'click',
      'locate', // the type waits for its field
      'click', // focus
      'focused', // what the keys would go to, asked before the first one
      'press', // replace: select all
      'type',
      'press',
      'press',
    ])
    expect(sent[6]).toEqual({ do: 'press', keys: ['Meta+A'] })
    expect(sent[7]).toEqual({ do: 'type', text: 'hello', delayMs: 40 })
    expect(sent[8]).toEqual({ do: 'press', keys: 'Meta+S' })

    const [click, type, press, wait] = result.steps
    expect(click).toMatchObject({
      step: 0,
      id: 'save',
      do: 'click',
      selector: "button[id='save']",
      rect: SAVE.rect,
    })
    // The take was 250 ms in when the script began; a click costs a locate,
    // the click and the 600 ms the step asked to hold.
    expect(click!.tStart).toBe(0.25)
    expect(click!.tEnd).toBeCloseTo(0.25 + (4 + 420 + 600) / 1000, 3)
    expect(type!.tStart).toBe(click!.tEnd)
    expect(type!.rect).toEqual(TITLE.rect)
    expect(press!.selector).toBeUndefined()
    expect(wait!.tEnd - wait!.tStart).toBeCloseTo(0.3, 3)
    for (let i = 1; i < result.steps.length; i++)
      expect(result.steps[i]!.tStart).toBeGreaterThanOrEqual(
        result.steps[i - 1]!.tEnd,
      )
    expect(result.skipped).toEqual([])
    expect(result.stopped).toBeNull()
    expect(result.pace.askedMs).toBeGreaterThan(0)
  })

  it('waits for an element that is not there yet', async () => {
    const { result, sent } = await run(
      { 'button.late': { ...SAVE, from: 1500 } },
      { steps: [{ do: 'click', selector: 'button.late' }] },
    )
    expect(result.skipped).toEqual([])
    expect(sent.filter((c) => c.do === 'locate').length).toBeGreaterThan(5)
    expect(result.steps[0]!.tEnd).toBeGreaterThan(1.5)
  })

  it('stops at the first step that misses: nothing after it runs', async () => {
    const { result, sent, logs } = await run(
      { "button[id='save']": SAVE },
      {
        steps: [
          { do: 'click', selector: "button[name='Nope']", id: 'nope' },
          { do: 'click', selector: "button[id='save']" },
          { do: 'press', keys: 'Enter' },
        ],
      },
    )
    expect(result.skipped).toEqual([
      { step: 0, id: 'nope', do: 'click', selector: "button[name='Nope']" },
    ])
    expect(result.steps).toHaveLength(1)
    expect(result.steps[0]).toMatchObject({ skipped: true })
    expect(result.steps[0]!.tEnd - result.steps[0]!.tStart).toBeGreaterThan(
      DESKTOP_FIND_MS / 1000,
    )
    expect(result.stopped).toMatchObject({ step: 0, id: 'nope' })
    expect(result.stopped!.reason).toMatch(
      /missed \(nothing matches button\[name='Nope'\]\), and a desktop take stops at the first miss/,
    )
    // No click and no key after the miss: that is the whole point.
    expect(sent.some((c) => c.do === 'click' || c.do === 'press')).toBe(false)
    expect(logs.join('\n')).toMatch(/nothing matches button\[name='Nope'\]/)
  })

  it('goes on past a miss when the script says onSkip: continue', async () => {
    const { result } = await run(
      { "button[id='save']": SAVE },
      {
        onSkip: 'continue',
        steps: [
          { do: 'click', selector: "button[name='Nope']", id: 'nope' },
          { do: 'click', selector: "button[id='save']" },
        ],
      },
    )
    expect(result.stopped).toBeNull()
    expect(result.steps).toHaveLength(2)
    expect(result.steps[1]!.skipped).toBeUndefined()
  })

  it('refuses to type where keys are commands, before the first key', async () => {
    const { result, sent } = await run(
      {},
      {
        steps: [
          { do: 'type', text: 'await preflight([', focus: false, id: 'write' },
          { do: 'press', keys: 'Enter' },
        ],
      },
      {},
      { focus: { role: 'row', name: 'src' } },
    )
    expect(sent.some((c) => c.do === 'type' || c.do === 'press')).toBe(false)
    expect(result.stopped).toMatchObject({ step: 0, id: 'write' })
    expect(result.stopped!.reason).toMatch(
      /the keyboard is on a row \("src"\), where typed keys are commands, not text: nothing was typed/,
    )
    expect(result.steps).toHaveLength(1)
  })

  it('types where the keyboard is when the step names no field', async () => {
    const { result, sent } = await run(
      {},
      {
        steps: [{ do: 'type', text: 'one\ntwo', focus: false, id: 'write' }],
      },
    )
    expect(sent.map((c) => c.do)).toEqual(['now', 'focused', 'type'])
    expect(sent[2]).toEqual({ do: 'type', text: 'one\ntwo', delayMs: 40 })
    expect(result.stopped).toBeNull()
    // The step's bounds are the focused element's, not the whole window's.
    expect(result.steps[0]!.rect).toEqual(TITLE.rect)

    // A surface the app draws itself names no role a field has: it is typed into.
    const canvas = await run(
      {},
      { steps: [{ do: 'type', text: 'x', focus: false }] },
      {},
      { focus: { role: 'group' } },
    )
    expect(canvas.result.stopped).toBeNull()
    // A helper from before the question existed is taken at its word.
    const old = await run(
      {},
      { steps: [{ do: 'type', text: 'x', focus: false }] },
      {},
      { noFocusCommand: true },
    )
    expect(old.result.stopped).toBeNull()
    expect(old.sent.at(-1)).toMatchObject({ do: 'type' })
  })

  it('with until, stops after that step and says it was reached', async () => {
    const { result, sent } = await run(
      { "button[id='save']": SAVE },
      {
        steps: [
          { do: 'click', selector: "button[id='save']", id: 'open' },
          { do: 'press', keys: 'Enter', id: 'after' },
        ],
      },
      { until: 'open' },
    )
    expect(result.reached).toBe(true)
    expect(result.steps).toHaveLength(1)
    expect(sent.some((c) => c.do === 'press')).toBe(false)
    const never = await run(
      { "button[id='save']": SAVE },
      { steps: [{ do: 'click', selector: "button[id='save']", id: 'open' }] },
      { until: 'nowhere' },
    )
    expect(never.result.reached).toBe(false)
  })

  it('reaches a disabled control and says it was not pressed', async () => {
    const { result } = await run(
      { 'button.off': { ...SAVE, enabled: false } },
      { steps: [{ do: 'click', selector: 'button.off', id: 'off' }] },
    )
    expect(result.disabled).toEqual([
      { step: 0, id: 'off', selector: 'button.off' },
    ])
    expect(result.skipped).toEqual([])
    // A press that did not happen is a miss too: the take stops on it.
    expect(result.stopped!.reason).toMatch(
      /button\.off is disabled, so it was not pressed/,
    )
  })

  it('an expect holds when the words appear, and is a skip with a reason when they do not', async () => {
    const saved = textSelector('Saved')
    const held = await run(
      { [saved]: { rect: SAVE.rect, from: 900 } },
      { steps: [{ do: 'expect', text: 'Saved' }] },
    )
    expect(held.result.skipped).toEqual([])
    expect(held.result.steps[0]).toMatchObject({
      do: 'expect',
      selector: 'Saved',
      rect: SAVE.rect,
    })

    const missed = await run(
      {},
      { steps: [{ do: 'expect', text: 'Saved', timeout: 2 }] },
    )
    expect(missed.result.skipped[0]).toMatchObject({
      step: 0,
      do: 'expect',
      reason: 'text "Saved" did not appear within 2 s',
    })

    const gone = await run(
      { sheet: { rect: SAVE.rect, until: 700 } },
      { steps: [{ do: 'expect', gone: 'sheet' }] },
    )
    expect(gone.result.skipped).toEqual([])

    const off = await run(
      { 'button.off': { ...SAVE, enabled: false } },
      {
        steps: [
          { do: 'expect', selector: 'button.off', enabled: true, timeout: 1 },
        ],
      },
    )
    expect(off.result.skipped[0]!.reason).toBe(
      'button.off was still disabled after 1 s',
    )
  })

  it('reads what an element is called when the step asks', async () => {
    const { result } = await run(
      {
        "button[id='save']": SAVE,
        "text[id='status']": { ...TITLE, name: 'Saved 12:01' },
      },
      {
        steps: [
          {
            do: 'click',
            selector: "button[id='save']",
            read: "text[id='status']",
          },
        ],
      },
    )
    expect(result.steps[0]!.text).toBe('Saved 12:01')
  })

  it('measures what a step asks the camera to frame, after the step, and says when it is not there', async () => {
    const PANE = { rect: { x: 240, y: 60, w: 620, h: 400 }, name: 'Preview' }
    const { result, logs, sent } = await run(
      { "button[id='save']": SAVE, "group[id='preview']": PANE },
      {
        steps: [
          {
            id: 'save',
            do: 'click',
            selector: "button[id='save']",
            frame: "group[id='preview']",
          },
          {
            id: 'again',
            do: 'click',
            selector: "button[id='save']",
            frame: "group[id='gone']",
          },
        ],
      },
    )
    // The step's own element is the button; its subject is the pane.
    expect(result.steps[0]!.rect).toEqual(SAVE.rect)
    expect(result.steps[0]!.frame).toEqual(PANE.rect)
    // Asked once the press was done: the locate follows the click.
    const order = sent.map(
      (c) => `${c.do} ${'selector' in c ? c.selector : ''}`,
    )
    expect(order.indexOf("locate group[id='preview']")).toBeGreaterThan(
      order.indexOf("click button[id='save']"),
    )
    // Nothing there: no subject, the step stands, and the log says so.
    expect(result.steps[1]!.frame).toBeUndefined()
    expect(result.steps[1]!.skipped).toBeUndefined()
    expect(logs.join('\n')).toContain(
      "(frame group[id='gone']: nothing on screen there after the step; its zoom keeps to what was pressed)",
    )
  })

  it('stops the take when the app cannot be acted on', async () => {
    const { result } = await run(
      { "button[id='save']": SAVE },
      {
        steps: [
          { do: 'click', selector: "button[id='save']", id: 'save' },
          { do: 'wait', ms: 100 },
        ],
      },
      {},
      {
        fail: {
          click: {
            code: 'not-frontmost',
            message: 'The app could not be brought to the front.',
          },
        },
      },
    )
    expect(result.stopped).toEqual({
      step: 0,
      id: 'save',
      reason: 'The app could not be brought to the front.',
    })
    expect(result.steps).toHaveLength(1)
    expect(result.skipped).toEqual([])
  })

  it('stops at the cap and says the rest did not run', async () => {
    const { result, logs } = await run(
      {},
      {
        steps: [
          { do: 'wait', ms: 5000 },
          { do: 'wait', ms: 5000 },
          { do: 'wait', ms: 5000 },
        ],
      },
      { maxDurationSeconds: 6 },
    )
    expect(result.capped).toBe(true)
    expect(result.steps).toHaveLength(2)
    // The second wait never sleeps past the cap.
    expect(result.steps[1]!.tEnd).toBeCloseTo(6, 2)
    expect(logs.join('\n')).toMatch(/--max-duration 6/)
  })

  it('marks a guarded step the command confirmed', async () => {
    const { result } = await run(
      { "button[name='Buy']": SAVE },
      {
        steps: [
          {
            do: 'click',
            selector: "button[name='Buy']",
            id: 'buy',
            guard: 'spend',
          },
        ],
      },
      { confirm: ['buy'] },
    )
    expect(result.confirmed).toEqual(['buy'])
    expect(result.steps[0]).toMatchObject({ guard: 'spend', confirmed: true })
  })
})

describe('runDesktopSetup', () => {
  const stage = (
    elements: Record<string, Element>,
    steps: Parameters<typeof runDesktopSetup>[1],
    phase: 'setup' | 'teardown' = 'teardown',
    env: Record<string, string | undefined> = {},
  ) => {
    const fake = fakeSession(elements)
    const logs: string[] = []
    return runDesktopSetup(fake.session, steps, phase, (m) => logs.push(m), {
      clock: fake.clock,
      env,
    }).then((result) => ({ ...fake, logs, result }))
  }

  it('presses the page’s verbs through the session, in order', async () => {
    const { result, sent } = await stage(
      { "textarea[name='Prompt']": TITLE, "button[name='Send']": SAVE },
      [
        { do: 'if', selector: "button[name='Send']" },
        { do: 'click', selector: "textarea[name='Prompt']" },
        { do: 'press', key: 'Mod+A' },
        { do: 'press', key: 'Backspace' },
        { do: 'wait', ms: 200 },
      ],
    )
    expect(result).toMatchObject({ ran: 5 })
    expect(result.failed).toBeUndefined()
    expect(sent.filter((c) => c.do !== 'locate')).toEqual([
      { do: 'click', selector: "textarea[name='Prompt']" },
      { do: 'press', keys: 'Meta+A' },
      { do: 'press', keys: 'Backspace' },
    ])
  })

  it('an if whose selector is not there ends the list quietly: nothing to undo', async () => {
    const { result, sent } = await stage({}, [
      { do: 'if', selector: "button[name='Send']", ms: 300 },
      { do: 'press', key: 'Backspace' },
      { do: 'press', key: 'Enter' },
    ])
    expect(result.failed).toBeUndefined()
    expect(result.skipped).toEqual({
      step: 0,
      selector: "button[name='Send']",
      rest: 2,
    })
    expect(sent.some((c) => c.do === 'press')).toBe(false)
  })

  it('stops at the first step that misses, and no key follows it', async () => {
    const { result, sent } = await stage({}, [
      { do: 'click', selector: "button[name='Delete']" },
      { do: 'press', key: 'Enter' },
    ])
    expect(result.ran).toBe(0)
    expect(result.failed).toMatchObject({
      step: 0,
      do: 'click',
      selector: "button[name='Delete']",
    })
    expect(sent.every((c) => c.do === 'locate')).toBe(true)
  })

  it('does not press a disabled control and call it done', async () => {
    const { result } = await stage(
      { "button[name='Delete']": { ...SAVE, enabled: false } },
      [{ do: 'click', selector: "button[name='Delete']" }],
    )
    expect(result.failed?.error).toMatch(/is disabled/)
  })

  it('types a value read from the environment and never says it', async () => {
    const { result, sent, logs } = await stage(
      { "textfield[id='title']": TITLE },
      [
        {
          do: 'type',
          selector: "textfield[id='title']",
          text: { env: 'TITLE' },
        },
      ],
      'setup',
      { TITLE: 'the secret title' },
    )
    expect(result.ran).toBe(1)
    expect(sent.find((c) => c.do === 'type')).toMatchObject({
      text: 'the secret title',
    })
    expect(logs.join('\n')).not.toMatch(/secret/)
    expect(result.lines.join('\n')).not.toMatch(/secret/)

    const missing = await stage(
      { "textfield[id='title']": TITLE },
      [
        {
          do: 'type',
          selector: "textfield[id='title']",
          text: { env: 'TITLE' },
        },
      ],
      'setup',
    )
    expect(missing.result.failed?.error).toMatch(/TITLE is not set/)
  })
})

describe('desktopPlay: a take driven by a program', () => {
  const start = (
    elements: Record<string, Element> = { "button[name='Save']": SAVE },
    o: Parameters<typeof fakeSession>[1] = {},
  ) => {
    const fake = fakeSession(elements, o)
    const logs: string[] = []
    const made = desktopPlay(fake.session, (m) => logs.push(m), {
      clock: fake.clock,
    })
    return { ...fake, logs, ...made }
  }

  it('names what the program does as steps, in the footage’s seconds, with their marks', async () => {
    const { play, result, clock } = start()
    await play.step('open', async () => {
      await play.click("button[name='Save']")
    })
    const score = await play.step(
      'fly',
      async () => {
        for (let i = 0; i < 3; i++) {
          await play.move(100 + i * 40, 200, 80)
          await play.sleep(100)
        }
        return 11250
      },
      { zoom: false, payoff: true, caption: ' It plays. ' },
    )
    expect(score).toBe(11250)
    const { steps } = result()
    expect(steps.map((x) => [x.step, x.id, x.do])).toEqual([
      [0, 'open', 'play'],
      [1, 'fly', 'play'],
    ])
    // The take's clock, not this side's: it began 750 ms before 1000.
    expect(steps[0]!.tStart).toBeCloseTo(0.25, 3)
    expect(steps[0]!.tEnd).toBeGreaterThan(steps[0]!.tStart)
    expect(steps[1]!.tStart).toBeGreaterThanOrEqual(steps[0]!.tEnd)
    expect(steps[1]!.tEnd - steps[1]!.tStart).toBeCloseTo(1.05, 2)
    expect(steps[0]).not.toHaveProperty('zoom')
    expect(steps[1]).toMatchObject({
      zoom: false,
      payoff: true,
      caption: 'It plays.',
    })
    expect(play.now()).toBeCloseTo((clock.now() - 750) / 1000, 3)
  })

  it('waits for what it presses, and a miss throws with the step it was in', async () => {
    const late = start({ "button[name='Save']": { ...SAVE, from: 900 } })
    await late.play.click("button[name='Save']")
    expect(late.sent.filter((c) => c.do === 'locate').length).toBeGreaterThan(1)
    expect(late.sent.at(-1)).toMatchObject({ do: 'click' })

    const none = start({})
    const miss = none.play.step('save', () =>
      none.play.click("button[name='Save']"),
    )
    await expect(miss).rejects.toBeInstanceOf(DesktopPlayError)
    await expect(miss).rejects.toMatchObject({
      step: 'save',
      message: "nothing matches button[name='Save']",
    })
    // The step is kept up to where it stopped, and nothing was pressed.
    expect(none.result().steps.map((x) => x.id)).toEqual(['save'])
    expect(none.sent.some((c) => c.do === 'click')).toBe(false)
    expect(none.clock.now() - 1000).toBeGreaterThanOrEqual(DESKTOP_FIND_MS)
  })

  it('does not press a disabled control, and says so', async () => {
    const { play } = start({
      "button[name='Save']": { ...SAVE, enabled: false },
    })
    await expect(play.click("button[name='Save']")).rejects.toThrow(
      /is disabled, so it was not pressed/,
    )
  })

  it('types nothing where keys are commands, and clicks a named field first', async () => {
    const row = start({}, { focus: { role: 'row', name: 'notes' } })
    await expect(row.play.type('hello')).rejects.toThrow(
      /the keyboard is on a row \("notes"\), where typed keys are commands, not text: nothing was typed/,
    )
    expect(row.sent.some((c) => c.do === 'type')).toBe(false)

    const field = start({ textfield: TITLE })
    await field.play.type('hello', { selector: 'textfield' })
    expect(field.sent.map((c) => c.do)).toEqual([
      'locate',
      'click',
      'focused',
      'type',
    ])
  })

  it('writes a chord the way a script does, and send is the driver’s own command', async () => {
    const { play, sent } = start()
    await play.press('Mod+S')
    await play.press(['Mod+A', 'Backspace'])
    expect(sent[0]).toEqual({ do: 'press', keys: desktopChord('Mod+S') })
    expect(sent[1]).toEqual({
      do: 'press',
      keys: [desktopChord('Mod+A'), 'Backspace'],
    })
    const answer = await play.send({ do: 'locate', selector: 'nothing' })
    expect(answer).toMatchObject({ ok: true, count: 0 })
  })

  it('waits for something to go: the long task that ends when its Stop button leaves', async () => {
    const stop = { rect: SAVE.rect, name: 'Stop' }
    const done = start({ "button[name='Stop']": { ...stop, until: 60_000 } })
    await done.play.step('wait', () =>
      done.play.gone("button[name='Stop']", 20 * 60_000),
    )
    const [wait] = done.result().steps
    expect(wait!.tEnd).toBeGreaterThanOrEqual(60)
    expect(wait!.tEnd).toBeLessThan(61)

    // The window's tree is unreadable for a moment mid-wait (it moved, it
    // was covered): the wait looks again instead of ending the take.
    const moved = start(
      { "button[name='Stop']": { ...stop, until: 60_000 } },
      { noTree: [8000, 9500] },
    )
    await moved.play.gone("button[name='Stop']", 20 * 60_000)
    expect(moved.take()).toBeGreaterThanOrEqual(60_000)
    // A tree that never comes back is said, at the wait's own deadline.
    const blind = start({}, { noTree: [0, 1e9] })
    await expect(blind.play.find('button', 900)).rejects.toThrow(
      /offers no accessibility tree/,
    )
    expect(blind.take()).toBeGreaterThanOrEqual(900)

    const stuck = start({ "button[name='Stop']": stop })
    await expect(stuck.play.gone("button[name='Stop']", 1500)).rejects.toThrow(
      "button[name='Stop'] is still there after 1.5 s",
    )
  })

  it('a step is not nested, and its id is its own', async () => {
    const { play } = start()
    await expect(
      play.step('a', () => play.step('b', async () => {})),
    ).rejects.toThrow(/step "b" begins inside step "a"/)
    await expect(play.step('a', async () => {})).rejects.toThrow(
      /step "a" is named twice/,
    )
  })
})

describe('a scripted wait and a window that cannot be read for a moment', () => {
  it('an expect waits through it, to its own deadline', async () => {
    const stop = { rect: SAVE.rect, name: 'Stop' }
    const actions: ActionsFile = {
      app: 'TextEdit',
      steps: [
        { do: 'expect', gone: "button[name='Stop']", timeout: 120, id: 'done' },
      ],
    }
    const waited = await run(
      { "button[name='Stop']": { ...stop, until: 30_000 } },
      actions,
      {},
      { noTree: [8000, 9500] },
    )
    expect(waited.result.stopped).toBeNull()
    expect(waited.result.skipped).toEqual([])
    expect(waited.take()).toBeGreaterThanOrEqual(30_000)

    const never = await run({}, actions, {}, { noTree: [0, 1e9] })
    expect(never.result.stopped?.reason).toMatch(/offers no accessibility tree/)
    expect(never.take()).toBeGreaterThanOrEqual(120_000)
  })
})
