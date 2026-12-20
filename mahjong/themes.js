export const THEME_STORAGE_KEY = 'playbox:mahjong:theme:v1';
export const DEFAULT_THEME = 'ancient-dynasty';

export const THEMES = [
  {
    id: 'ancient-dynasty', name: 'Ancient Dynasty', board: '#174d3d', board2: '#286b52',
    tile: '#fff9e9', ink: '#245b46', accent: '#bb413a', mark: '#327653',
    symbols: { circles: '●', bamboo: '竹', characters: '萬', winds: '風', dragons: '龍', flowers: '梅', seasons: '春' },
  },
  {
    id: 'cute-pastel', name: 'Cute Pastel', board: '#9486bd', board2: '#c0addd',
    tile: '#fff8ff', ink: '#745c91', accent: '#e67ea9', mark: '#69bda9',
    symbols: { circles: '♡', bamboo: '🎋', characters: '✿', winds: '☁', dragons: '🐉', flowers: '🌸', seasons: '☀' },
  },
  {
    id: 'floral-garden', name: 'Floral Garden', board: '#456b4e', board2: '#91ae7c',
    tile: '#fffaf0', ink: '#426d4b', accent: '#bc6580', mark: '#a1844b',
    symbols: { circles: '❀', bamboo: '❧', characters: '葉', winds: '蝶', dragons: '藤', flowers: '✿', seasons: '☘' },
  },
  {
    id: 'fruity-fun', name: 'Fruity Fun', board: '#dc8055', board2: '#f1b56c',
    tile: '#fffdf1', ink: '#a34d3d', accent: '#d44763', mark: '#4e9a5c',
    symbols: { circles: '🍊', bamboo: '🍇', characters: '🍓', winds: '🍒', dragons: '🍉', flowers: '🍍', seasons: '🍋' },
  },
  {
    id: 'minimal-symbols', name: 'Minimal Symbols', board: '#485565', board2: '#738391',
    tile: '#f7f8f6', ink: '#344453', accent: '#d25c4c', mark: '#288f8a',
    symbols: { circles: '○', bamboo: '╱', characters: '▦', winds: '↑', dragons: '◇', flowers: '✳', seasons: '☼' },
  },
  {
    id: 'zen-garden', name: 'Zen Garden', board: '#77715f', board2: '#b8aa87',
    tile: '#f4efe2', ink: '#514d42', accent: '#a75442', mark: '#597b65',
    symbols: { circles: '◉', bamboo: '竹', characters: '禅', winds: '風', dragons: '月', flowers: '蓮', seasons: '季' },
  },
  {
    id: 'cosmic-dreams', name: 'Cosmic Dreams', board: '#241a4f', board2: '#493b80',
    tile: '#f4f0ff', ink: '#43346f', accent: '#d365b1', mark: '#526ed0',
    symbols: { circles: '✦', bamboo: '☄', characters: '✧', winds: '☾', dragons: '♆', flowers: '✺', seasons: '🪐' },
  },
  {
    id: 'ocean-world', name: 'Ocean World', board: '#075b75', board2: '#1597a4',
    tile: '#efffff', ink: '#126579', accent: '#df704e', mark: '#25a9a0',
    symbols: { circles: '◉', bamboo: '〰', characters: '🐚', winds: '≋', dragons: '🐉', flowers: '🪸', seasons: '🐟' },
  },
];

export function getTheme(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES[0];
}

export function readSavedTheme(storage) {
  try {
    const saved = (storage ?? globalThis.localStorage)?.getItem(THEME_STORAGE_KEY);
    return THEMES.some((theme) => theme.id === saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(id, storage) {
  if (!THEMES.some((theme) => theme.id === id)) return;
  try {
    (storage ?? globalThis.localStorage)?.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Theme changes still apply for the current session when storage is unavailable.
  }
}
