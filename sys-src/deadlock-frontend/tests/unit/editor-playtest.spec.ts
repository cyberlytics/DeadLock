import { describe, it, expect } from 'vitest';
import {
  createPlaytestState,
  markPlaytestComplete,
  resetPlaytest,
  canSaveWithPlaytest,
  gridChanged,
} from '@/game/editor/editor-playtest';
import { createEmptyGrid } from '@/game/editor/editor-grid';
import { paintTile } from '@/game/editor/editor-paint';

describe('createPlaytestState', () => {
  it('starts as not completed', () => {
    expect(createPlaytestState().completed).toBe(false);
  });
});

describe('markPlaytestComplete', () => {
  it('sets completed to true', () => {
    const state = createPlaytestState();
    expect(markPlaytestComplete(state).completed).toBe(true);
  });

  it('does not mutate the original state', () => {
    const state = createPlaytestState();
    markPlaytestComplete(state);
    expect(state.completed).toBe(false);
  });
});

describe('resetPlaytest', () => {
  it('sets completed back to false', () => {
    const done = markPlaytestComplete(createPlaytestState());
    expect(resetPlaytest(done).completed).toBe(false);
  });

  it('does not mutate the original state', () => {
    const done = markPlaytestComplete(createPlaytestState());
    resetPlaytest(done);
    expect(done.completed).toBe(true);
  });
});

describe('canSaveWithPlaytest', () => {
  it('returns false when validation failed, even if playtest completed', () => {
    const state = markPlaytestComplete(createPlaytestState());
    expect(canSaveWithPlaytest(false, state)).toBe(false);
  });

  it('returns false when validation passed but playtest not completed', () => {
    const state = createPlaytestState();
    expect(canSaveWithPlaytest(true, state)).toBe(false);
  });

  it('returns true when validation passed and playtest completed', () => {
    const state = markPlaytestComplete(createPlaytestState());
    expect(canSaveWithPlaytest(true, state)).toBe(true);
  });
});

describe('gridChanged', () => {
  it('returns false for two identical empty grids', () => {
    const a = createEmptyGrid(3, 3);
    const b = createEmptyGrid(3, 3);
    expect(gridChanged(a, b)).toBe(false);
  });

  it('returns true when a tile differs between grids', () => {
    const a = createEmptyGrid(3, 3);
    const b = paintTile(a, 1, 1, 'solid');
    expect(gridChanged(a, b)).toBe(true);
  });

  it('returns true when grids have different dimensions', () => {
    const a = createEmptyGrid(3, 3);
    const b = createEmptyGrid(4, 3);
    expect(gridChanged(a, b)).toBe(true);
  });

  it('returns false when the same grid reference is compared to itself', () => {
    const a = createEmptyGrid(3, 3);
    expect(gridChanged(a, a)).toBe(false);
  });
});
