import { EditorTileType, type EditorTileTypeValue } from './editor-grid';
import { findTile } from './editor-paint';

export interface ValidationError {
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export function validateMap(
  grid: EditorTileTypeValue[][],
  title: string,
): ValidationResult {
  const errors: ValidationError[] = [];

  if (!title.trim()) {
    errors.push({ code: 'EMPTY_TITLE', message: 'Kartenname darf nicht leer sein' });
  }

  if (findTile(grid, EditorTileType.START) === null) {
    errors.push({ code: 'MISSING_START', message: 'Kein Startpunkt platziert' });
  }

  if (findTile(grid, EditorTileType.GOAL) === null) {
    errors.push({ code: 'MISSING_GOAL', message: 'Kein Zielpunkt platziert' });
  }

  return { valid: errors.length === 0, errors };
}
