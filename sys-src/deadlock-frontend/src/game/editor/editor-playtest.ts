import type { EditorTileTypeValue } from './editor-grid';

export interface PlaytestState {
  completed: boolean;
}

export function createPlaytestState(): PlaytestState {
  return { completed: false };
}

export function markPlaytestComplete(state: PlaytestState): PlaytestState {
  return { ...state, completed: true };
}

export function resetPlaytest(state: PlaytestState): PlaytestState {
  return { ...state, completed: false };
}

export function canSaveWithPlaytest(validationPassed: boolean, state: PlaytestState): boolean {
  return validationPassed && state.completed;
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
