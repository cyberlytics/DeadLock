import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock PixiJS ----------
function makeGraphics() {
  const g: Record<string, unknown> = {}
  g.clear = vi.fn().mockReturnValue(g)
  g.rect = vi.fn().mockReturnValue(g)
  g.fill = vi.fn().mockReturnValue(g)
  g.stroke = vi.fn().mockReturnValue(g)
  g.destroy = vi.fn()
  g.x = 0; g.y = 0
  return g
}

interface MockContainer {
  addChild: ReturnType<typeof vi.fn>
  removeChild: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  x: number
  y: number
  alpha: number
  eventMode: string
  cursor: string
  hitArea: unknown
  on: ReturnType<typeof vi.fn>
  _children: unknown[]
}

const capturedContainers: MockContainer[] = []
function makeContainer(): MockContainer {
  const children: unknown[] = []
  const c: MockContainer = {
    addChild: vi.fn((child: unknown) => children.push(child)),
    removeChild: vi.fn(),
    destroy: vi.fn(),
    x: 0, y: 0, alpha: 1,
    eventMode: '',
    cursor: '',
    hitArea: null,
    on: vi.fn(),
    _children: children,
  }
  capturedContainers.push(c)
  return c
}

const capturedTexts: { text: string }[] = []
function makeText(opts: { text: string; style?: unknown }) {
  const t = {
    text: opts.text,
    anchor: { set: vi.fn() },
    x: 0, y: 0,
    destroy: vi.fn(),
  }
  capturedTexts.push(t)
  return t
}

vi.mock('pixi.js', () => ({
  Application: vi.fn(),
  Container: vi.fn().mockImplementation(makeContainer),
  Graphics: vi.fn().mockImplementation(makeGraphics),
  Text: vi.fn().mockImplementation(makeText),
  Rectangle: vi.fn().mockImplementation((x: number, y: number, w: number, h: number) => ({ x, y, w, h })),
}))

const { WinScreen } = await import('@/game/ui/WinScreen')

function makeApp() {
  return {
    screen: { width: 800, height: 600 },
    stage: {
      addChild: vi.fn(),
      removeChild: vi.fn(),
    },
  }
}

beforeEach(() => {
  capturedContainers.length = 0
  capturedTexts.length = 0
  vi.clearAllMocks()
})

describe('WinScreen', () => {
  describe('mount() and destroy()', () => {
    it('adds container to stage on mount()', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'attacker', vi.fn(), vi.fn())
      ws.mount()
      expect(app.stage.addChild).toHaveBeenCalled()
    })

    it('removes container from stage on destroy()', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'attacker', vi.fn(), vi.fn())
      ws.mount()
      ws.destroy()
      expect(app.stage.removeChild).toHaveBeenCalled()
    })
  })

  describe('button layout — symmetric for both winners', () => {
    it('shows two buttons for attacker win (NEUSTART + HAUPTMENÜ)', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'attacker', vi.fn(), vi.fn())
      ws.mount()
      const buttonTexts = capturedTexts.filter(t => t.text === 'NEUSTART' || t.text === 'HAUPTMENÜ')
      expect(buttonTexts).toHaveLength(2)
    })

    it('shows two buttons for defender win (NEUSTART + HAUPTMENÜ)', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'defender', vi.fn(), vi.fn())
      ws.mount()
      const buttonTexts = capturedTexts.filter(t => t.text === 'NEUSTART' || t.text === 'HAUPTMENÜ')
      expect(buttonTexts).toHaveLength(2)
    })
  })

  describe('button callbacks', () => {
    it('defender win: clicking NEUSTART calls onRestart callback', () => {
      const app = makeApp()
      const onRestart = vi.fn()
      const ws = new WinScreen(app as never, 'defender', onRestart, vi.fn())
      ws.mount()

      // Find the button container that has NEUSTART text and trigger pointerdown
      const buttonContainers = capturedContainers.filter(c => c.on.mock.calls.length > 0)
      const neustartBtn = buttonContainers.find(c =>
        c._children.some((child: unknown) => (child as { text?: string }).text === 'NEUSTART'),
      )
      expect(neustartBtn).toBeDefined()
      const pointerdownCall = neustartBtn!.on.mock.calls.find(
        (call: unknown[]) => call[0] === 'pointerdown',
      )
      expect(pointerdownCall).toBeDefined()
      ;(pointerdownCall![1] as () => void)()
      expect(onRestart).toHaveBeenCalledOnce()
    })

    it('attacker win: clicking HAUPTMENÜ calls onMainMenu callback', () => {
      const app = makeApp()
      const onMainMenu = vi.fn()
      const ws = new WinScreen(app as never, 'attacker', vi.fn(), onMainMenu)
      ws.mount()

      const buttonContainers = capturedContainers.filter(c => c.on.mock.calls.length > 0)
      const hauptmenueBtn = buttonContainers.find(c =>
        c._children.some((child: unknown) => (child as { text?: string }).text === 'HAUPTMENÜ'),
      )
      expect(hauptmenueBtn).toBeDefined()
      const pointerdownCall = hauptmenueBtn!.on.mock.calls.find(
        (call: unknown[]) => call[0] === 'pointerdown',
      )
      expect(pointerdownCall).toBeDefined()
      ;(pointerdownCall![1] as () => void)()
      expect(onMainMenu).toHaveBeenCalledOnce()
    })
  })

  describe('winner text', () => {
    it('attacker win: winner text is ANGREIFER GEWINNT', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'attacker', vi.fn(), vi.fn())
      ws.mount()
      expect(capturedTexts.some(t => t.text === 'ANGREIFER GEWINNT')).toBe(true)
    })

    it('defender win: winner text names the winner (VERTEIDIGER GEWINNT)', () => {
      const app = makeApp()
      const ws = new WinScreen(app as never, 'defender', vi.fn(), vi.fn())
      ws.mount()
      expect(capturedTexts.some(t => t.text === 'VERTEIDIGER GEWINNT')).toBe(true)
    })
  })
})
