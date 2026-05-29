import { describe, it, expect } from 'vitest';
import {
  createPlaytestState,
  markPlaytestComplete,
  markSaved,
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

describe('markSaved', () => {
  it('sets saved to true', () => {
    const state = markPlaytestComplete(createPlaytestState());
    expect(markSaved(state).saved).toBe(true);
  });

  it('does not mutate the original state', () => {
    const state = markPlaytestComplete(createPlaytestState());
    markSaved(state);
    expect((state as { saved?: boolean }).saved).toBeFalsy();
  });
});

describe('canSaveWithPlaytest — after saving', () => {
  it('returns false when map has already been saved', () => {
    const state = markSaved(markPlaytestComplete(createPlaytestState()));
    expect(canSaveWithPlaytest(true, state)).toBe(false);
  });
});

describe('resetPlaytest — resets saved flag', () => {
  it('sets saved back to false after markSaved', () => {
    const state = markSaved(markPlaytestComplete(createPlaytestState()));
    expect(resetPlaytest(state).saved).toBe(false);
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
