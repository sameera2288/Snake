import {
  APPEARANCE_KEY,
  APPEARANCES,
  COLOR_THEME_KEY,
  COLOR_THEMES,
  THEME_VALUES,
} from './themes.js';

const DEFAULT_APPEARANCE = 'system';
const DEFAULT_COLOR_THEME = 'candy-pop';

function readStored(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function getInitialPreferences() {
  const savedAppearance = readStored(APPEARANCE_KEY, DEFAULT_APPEARANCE);
  const savedColorTheme = readStored(COLOR_THEME_KEY, DEFAULT_COLOR_THEME);
  return {
    appearance: APPEARANCES.includes(savedAppearance) ? savedAppearance : DEFAULT_APPEARANCE,
    colorTheme: COLOR_THEMES.some((theme) => theme.id === savedColorTheme)
      ? savedColorTheme
      : DEFAULT_COLOR_THEME,
  };
}

export function saveAppearance(value) {
  try {
    localStorage.setItem(APPEARANCE_KEY, value);
  } catch {
    return false;
  }
  return true;
}

export function saveColorTheme(value) {
  try {
    localStorage.setItem(COLOR_THEME_KEY, value);
  } catch {
    return false;
  }
  return true;
}

export function resolvedAppearance(appearance) {
  if (appearance === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return appearance;
}

export function applyTheme(colorTheme, appearance) {
  const themeSet = THEME_VALUES[colorTheme] || THEME_VALUES['candy-pop'];
  const mode = resolvedAppearance(appearance);
  const values = themeSet[mode];
  const root = document.documentElement;
  root.dataset.theme = colorTheme;
  root.dataset.appearance = mode;
  root.style.colorScheme = mode;
  Object.entries(values).forEach(([name, value]) => root.style.setProperty(`--${name}`, value));
}
