import assert from 'node:assert/strict';
import test from 'node:test';
import { GAMES } from '../playbox/catalogue.js';
import {
  cloneBoard,
  createBoard,
  createTileSet,
  getAvailableMoves,
  getTileState,
  isMatch,
  removePair,
  shuffleRemaining,
} from './logic.js';
import {
  DEFAULT_THEME,
  THEMES,
  readSavedTheme,
  saveTheme,
} from './themes.js';

function fixedRandom() {
  return 0.37;
}

function clearGeneratedLayout(board) {
  let current = cloneBoard(board);
  while (current.length) {
    const moves = new Set(getAvailableMoves(current).map((move) => [...move].sort().join('|')));
    const rows = new Map();
    for (const tile of current) {
      const key = `${tile.z}:${tile.y}`;
      const row = rows.get(key) || [];
      row.push(tile);
      rows.set(key, row);
    }
    const candidateRows = [...rows.values()].sort((a, b) => b[0].z - a[0].z || a[0].y - b[0].y);
    let selected = null;
    for (const row of candidateRows) {
      row.sort((a, b) => a.x - b.x);
      const pair = [row[0].tileId, row[row.length - 1].tileId];
      if (pair[0] !== pair[1] && moves.has([...pair].sort().join('|'))) {
        selected = pair;
        break;
      }
    }
    assert.ok(selected, 'the generated board must have a complete matching removal path');
    current = removePair(current, selected[0], selected[1]);
    assert.ok(current, 'every pair in the removal path must be legal');
  }
  return current;
}

test('creates the classic 144-tile set and playable Turtle stack', () => {
  const set = createTileSet();
  assert.equal(set.length, 144);
  assert.equal(set.filter((tile) => tile.family === 'circles').length, 36);
  assert.equal(set.filter((tile) => tile.family === 'bamboo').length, 36);
  assert.equal(set.filter((tile) => tile.family === 'characters').length, 36);
  assert.equal(set.filter((tile) => tile.family === 'winds').length, 16);
  assert.equal(set.filter((tile) => tile.family === 'dragons').length, 12);
  assert.equal(set.filter((tile) => tile.family === 'flowers').length, 4);
  assert.equal(set.filter((tile) => tile.family === 'seasons').length, 4);

  const board = createBoard(fixedRandom);
  assert.equal(board.length, 144);
  assert.equal(new Set(board.map(({ x, y, z }) => `${x}:${y}:${z}`)).size, 144);
  assert.deepEqual([0, 1, 2, 3].map((z) => board.filter((tile) => tile.z === z).length), [96, 32, 12, 4]);
  assert.ok(getAvailableMoves(board).length > 0);
  assert.equal(clearGeneratedLayout(board).length, 0);
});

test('requires a tile to be uncovered and open on at least one side', () => {
  const [tile, left, right, cover] = createTileSet();
  const center = { ...tile, x: 1, y: 1, z: 0 };
  const leftNeighbor = { ...left, x: 0, y: 1, z: 0 };
  const rightNeighbor = { ...right, x: 2, y: 1, z: 0 };
  const covered = { ...cover, x: 1, y: 1, z: 1 };
  assert.equal(getTileState(center, [center, leftNeighbor, rightNeighbor]).free, false);
  assert.equal(getTileState(center, [center, leftNeighbor]).free, true);
  assert.equal(getTileState(center, [center, covered]).free, false);
});

test('validates matching before removing a pair and enforces bonus-family matches', () => {
  const tiles = createTileSet();
  const first = { ...tiles[0], x: 0, y: 0, z: 0 };
  const matching = { ...tiles[1], x: 4, y: 0, z: 0 };
  const mismatch = { ...tiles[4], x: 8, y: 0, z: 0 };
  const board = [first, matching, mismatch];
  assert.equal(removePair(board, first.tileId, mismatch.tileId), null);
  assert.equal(removePair(board, first.tileId, matching.tileId).length, 1);
  assert.equal(isMatch(tiles.find((tile) => tile.id === 'flower-plum'), tiles.find((tile) => tile.id === 'flower-orchid')), true);
  assert.equal(isMatch(tiles.find((tile) => tile.id === 'season-spring'), tiles.find((tile) => tile.id === 'season-winter')), true);
  assert.equal(isMatch(tiles[0], tiles[4]), false);
});

test('detects no-move boards and reshuffles remaining tiles into a solvable layout', () => {
  const tiles = createTileSet();
  const [first, second] = [tiles[0], tiles[4]];
  const deadEnd = [
    { ...first, x: 0, y: 0, z: 0 },
    { ...second, x: 4, y: 0, z: 0 },
  ];
  assert.equal(getAvailableMoves(deadEnd).length, 0);

  let reduced = createBoard(fixedRandom);
  for (let count = 0; count < 3; count += 1) {
    const [firstId, secondId] = getAvailableMoves(reduced)[0];
    reduced = removePair(reduced, firstId, secondId);
  }
  const shuffled = shuffleRemaining(reduced, fixedRandom);
  assert.equal(shuffled.length, 138);
  assert.ok(getAvailableMoves(shuffled).length > 0);
  assert.equal(clearGeneratedLayout(shuffled).length, 0);
});

test('supports the eight Mahjong themes with namespaced persistence', () => {
  assert.equal(THEMES.length, 8);
  assert.equal(DEFAULT_THEME, 'ancient-dynasty');
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  assert.equal(readSavedTheme(storage), DEFAULT_THEME);
  saveTheme('ocean-world', storage);
  assert.equal(readSavedTheme(storage), 'ocean-world');
  saveTheme('not-a-theme', storage);
  assert.equal(readSavedTheme(storage), 'ocean-world');
});

test('registers Mahjong in the PLAYBOX iframe catalogue without enabling other upcoming games', () => {
  const mahjong = GAMES.find((game) => game.id === 'mahjong');
  assert.equal(mahjong.title, 'Mahjong Solitaire');
  assert.equal(mahjong.frameUrl, 'mahjong/index.html');
  for (const id of ['tic-tac-toe', 'block-puzzle', 'brick-breaker', 'memory-match']) {
    assert.equal(GAMES.find((game) => game.id === id).frameUrl, undefined);
  }
});
