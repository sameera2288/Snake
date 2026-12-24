export const CATEGORIES = [
  'Nature and Landscapes',
  'Animals',
  'Flowers and Gardens',
  'Food and Desserts',
  'Cute Illustrations',
  'Cities and Architecture',
  'Space and Fantasy',
  'Art and Patterns',
];

export const IMAGES = [
  { id: 'alpine-lake', title: 'Alpine Morning', category: CATEGORIES[0], format: 'landscape', src: new URL('./assets/alpine-lake.svg', import.meta.url).href },
  { id: 'fox-meadow', title: 'Fox in the Meadow', category: CATEGORIES[1], format: 'square', src: new URL('./assets/fox-meadow.svg', import.meta.url).href },
  { id: 'garden-bloom', title: 'Garden in Bloom', category: CATEGORIES[2], format: 'portrait', src: new URL('./assets/garden-bloom.svg', import.meta.url).href },
  { id: 'berry-cake', title: 'Berry Celebration', category: CATEGORIES[3], format: 'square', src: new URL('./assets/berry-cake.svg', import.meta.url).href },
  { id: 'little-cloud', title: 'A Little Daydream', category: CATEGORIES[4], format: 'portrait', src: new URL('./assets/little-cloud.svg', import.meta.url).href },
  { id: 'old-town', title: 'Sunny Old Town', category: CATEGORIES[5], format: 'landscape', src: new URL('./assets/old-town.svg', import.meta.url).href },
  { id: 'moon-garden', title: 'Moonlit Garden', category: CATEGORIES[6], format: 'portrait', src: new URL('./assets/moon-garden.svg', import.meta.url).href },
  { id: 'rainbow-tiles', title: 'Rainbow Tiles', category: CATEGORIES[7], format: 'square', src: new URL('./assets/rainbow-tiles.svg', import.meta.url).href },
];

export function readStorage(key, fallback, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const value = target?.getItem(key);
    return value === null || value === undefined ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
