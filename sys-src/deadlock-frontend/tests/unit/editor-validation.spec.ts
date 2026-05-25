import { describe, it, expect } from 'vitest';
import { validateMap } from '@/game/editor/editor-validation';
import { createEmptyGrid } from '@/game/editor/editor-grid';
import { paintTile } from '@/game/editor/editor-paint';

function validGrid() {
  let grid = createEmptyGrid(5, 5);
  grid = paintTile(grid, 0, 0, 'start');
  grid = paintTile(grid, 4, 4, 'goal');
  return grid;
}

describe('validateMap — valid map', () => {
  it('returns valid=true when start and goal are present and title is set', () => {
    const result = validateMap(validGrid(), 'My Map');
    expect(result.valid).toBe(true);
  });

  it('returns an empty errors array for a valid map', () => {
    const result = validateMap(validGrid(), 'My Map');
    expect(result.errors).toHaveLength(0);
  });
});

describe('validateMap — missing START', () => {
  it('returns valid=false when START is missing', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 4, 4, 'goal');
    const result = validateMap(grid, 'My Map');
    expect(result.valid).toBe(false);
  });

  it('includes a MISSING_START error code', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 4, 4, 'goal');
    const result = validateMap(grid, 'My Map');
    expect(result.errors.some(e => e.code === 'MISSING_START')).toBe(true);
  });
});

describe('validateMap — missing GOAL', () => {
  it('returns valid=false when GOAL is missing', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 0, 0, 'start');
    const result = validateMap(grid, 'My Map');
    expect(result.valid).toBe(false);
  });

  it('includes a MISSING_GOAL error code', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 0, 0, 'start');
    const result = validateMap(grid, 'My Map');
    expect(result.errors.some(e => e.code === 'MISSING_GOAL')).toBe(true);
  });
});

describe('validateMap — empty title', () => {
  it('returns valid=false when title is empty', () => {
    const result = validateMap(validGrid(), '');
    expect(result.valid).toBe(false);
  });

  it('returns valid=false when title is only whitespace', () => {
    const result = validateMap(validGrid(), '   ');
    expect(result.valid).toBe(false);
  });

  it('includes an EMPTY_TITLE error code', () => {
    const result = validateMap(validGrid(), '');
    expect(result.errors.some(e => e.code === 'EMPTY_TITLE')).toBe(true);
  });
});

describe('validateMap — multiple errors', () => {
  it('reports MISSING_START and MISSING_GOAL together on an empty grid', () => {
    const grid = createEmptyGrid(5, 5);
    const result = validateMap(grid, 'My Map');
    const codes = result.errors.map(e => e.code);
    expect(codes).toContain('MISSING_START');
    expect(codes).toContain('MISSING_GOAL');
  });

  it('reports all three errors when grid is empty and title is blank', () => {
    const grid = createEmptyGrid(5, 5);
    const result = validateMap(grid, '');
    expect(result.errors).toHaveLength(3);
  });
});

describe('validateMap — error messages', () => {
  it('each error has a non-empty message string', () => {
    const grid = createEmptyGrid(5, 5);
    const result = validateMap(grid, '');
    for (const error of result.errors) {
      expect(typeof error.message).toBe('string');
      expect(error.message.length).toBeGreaterThan(0);
    }
  });
});
