import { describe, it, expect } from 'vitest'
import {
  TOOLBAR_TOOLS,
  toolFromKey,
  createToolbarState,
  selectTool,
} from '@/game/editor/editor-toolbar'

describe('TOOLBAR_TOOLS', () => {
  it('contains a solid/platform tool', () => {
    expect(TOOLBAR_TOOLS.some(t => t.id === 'solid')).toBe(true)
  })

  it('contains a start tool', () => {
    expect(TOOLBAR_TOOLS.some(t => t.id === 'start')).toBe(true)
  })

  it('contains a goal tool', () => {
    expect(TOOLBAR_TOOLS.some(t => t.id === 'goal')).toBe(true)
  })

  it('contains an eraser tool', () => {
    expect(TOOLBAR_TOOLS.some(t => t.id === 'eraser')).toBe(true)
  })

  it('every tool has a non-empty label', () => {
    for (const tool of TOOLBAR_TOOLS) {
      expect(tool.label.length).toBeGreaterThan(0)
    }
  })

  it('every tool has a unique keyboard shortcut key', () => {
    const keys = TOOLBAR_TOOLS.map(t => t.key)
    const uniqueKeys = new Set(keys)
    expect(uniqueKeys.size).toBe(keys.length)
  })

  it('every tool has a unique id', () => {
    const ids = TOOLBAR_TOOLS.map(t => t.id)
    const uniqueIds = new Set(ids)
    expect(uniqueIds.size).toBe(ids.length)
  })

  it('eraser has tileType null', () => {
    const eraser = TOOLBAR_TOOLS.find(t => t.id === 'eraser')!
    expect(eraser.tileType).toBeNull()
  })

  it('non-eraser tools have a defined tileType', () => {
    const paintTools = TOOLBAR_TOOLS.filter(t => t.id !== 'eraser')
    for (const tool of paintTools) {
      expect(tool.tileType).not.toBeNull()
    }
  })
})

describe('toolFromKey', () => {
  it('returns "solid" for key "1"', () => {
    expect(toolFromKey('1')).toBe('solid')
  })

  it('returns "start" for key "2"', () => {
    expect(toolFromKey('2')).toBe('start')
  })

  it('returns "goal" for key "3"', () => {
    expect(toolFromKey('3')).toBe('goal')
  })

  it('returns "eraser" for key "0"', () => {
    expect(toolFromKey('0')).toBe('eraser')
  })

  it('returns null for an unknown key', () => {
    expect(toolFromKey('z')).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(toolFromKey('')).toBeNull()
  })
})

describe('createToolbarState', () => {
  it('sets the given tool as active', () => {
    const state = createToolbarState('solid')
    expect(state.activeTool).toBe('solid')
  })

  it('can default to eraser', () => {
    const state = createToolbarState('eraser')
    expect(state.activeTool).toBe('eraser')
  })
})

describe('selectTool', () => {
  it('returns new state with the selected tool active', () => {
    const state = createToolbarState('solid')
    const next = selectTool(state, 'start')
    expect(next.activeTool).toBe('start')
  })

  it('does not mutate the original state', () => {
    const state = createToolbarState('solid')
    selectTool(state, 'start')
    expect(state.activeTool).toBe('solid')
  })

  it('returns unchanged state for an unknown tool id', () => {
    const state = createToolbarState('solid')
    const next = selectTool(state, 'unknown-tool')
    expect(next.activeTool).toBe('solid')
  })

  it('switching to the already active tool keeps it active', () => {
    const state = createToolbarState('goal')
    const next = selectTool(state, 'goal')
    expect(next.activeTool).toBe('goal')
  })
})
