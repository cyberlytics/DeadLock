import { EditorTileType, type EditorTileTypeValue } from './editor-grid';

export interface ToolDef {
  id: string;
  label: string;
  key: string;
  tileType: EditorTileTypeValue | null;
  color: string;
}

export const TOOLBAR_TOOLS: ToolDef[] = [
  { id: 'solid',    label: 'Platform',  key: '1', tileType: EditorTileType.SOLID,    color: 'var(--violet)' },
  { id: 'start',    label: 'Start',     key: '2', tileType: EditorTileType.START,    color: 'var(--teal)'   },
  { id: 'goal',     label: 'Goal',      key: '3', tileType: EditorTileType.GOAL,     color: 'var(--red)'    },
  { id: 'platform', label: '1-Way',     key: '4', tileType: EditorTileType.PLATFORM, color: 'var(--violet)' },
  { id: 'eraser',   label: 'Erase',     key: '0', tileType: null,                    color: 'var(--dim)'    },
];

const KEY_MAP = new Map<string, string>(TOOLBAR_TOOLS.map(t => [t.key, t.id]));

export function toolFromKey(key: string): string | null {
  return KEY_MAP.get(key) ?? null;
}

export interface ToolbarState {
  activeTool: string;
}

export function createToolbarState(defaultTool: string): ToolbarState {
  return { activeTool: defaultTool };
}

export function selectTool(state: ToolbarState, toolId: string): ToolbarState {
  if (!TOOLBAR_TOOLS.some(t => t.id === toolId)) return state;
  return { ...state, activeTool: toolId };
}
