import type { EditorTileTypeValue } from './editor-grid';

export interface PlaytestState {
  completed: boolean;
  saved: boolean;
}

export function createPlaytestState(): PlaytestState {
  return { completed: false, saved: false };
}

export function markPlaytestComplete(state: PlaytestState): PlaytestState {
  return { ...state, completed: true };
}

export function markSaved(state: PlaytestState): PlaytestState {
  return { ...state, saved: true };
}

export function resetPlaytest(_state: PlaytestState): PlaytestState {
  return { completed: false, saved: false };
}

export function canSaveWithPlaytest(validationPassed: boolean, state: PlaytestState): boolean {
  return validationPassed && state.completed && !state.saved;
}

export function gridChanged(
  prev: EditorTileTypeValue[][],
  next: EditorTileTypeValue[][],
): boolean {
  if (prev === next) return false;
  if (prev.length !== next.length) return true;
  for (let r = 0; r < prev.length; r++) {
    if (prev[r].length !== next[r].length) return true;
    for (let c = 0; c < prev[r].length; c++) {
      if (prev[r][c] !== next[r][c]) return true;
    }
  }
  return false;
}
