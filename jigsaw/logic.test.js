import assert from 'node:assert/strict';
import test from 'node:test';
import { GAMES } from '../playbox/catalogue.js';
import { CATEGORIES, IMAGES, readStorage, writeStorage } from './images.js';
import {
  areNeighborEdgesComplementary,
  createPieces,
  DIFFICULTIES,
  formatTime,
  getGrid,
  shuffle,
} from './logic.js';

test('all five difficulties create the requested count in an aspect-matched grid', () => {
  for (const { pieces: count } of DIFFICULTIES) {
    const grid = getGrid(count, 0.75);
    assert.equal(grid.columns * grid.rows, count);
    assert.ok(Math.abs((grid.columns / grid.rows) - 0.75) < 0.2);
    assert.equal(createPieces(grid.columns, grid.rows).length, count);
  }
});

test('every internal jigsaw edge has a complementary matching neighbor', () => {
  const columns = 5;
  const rows = 4;
  const pieces = createPieces(columns, rows, () => 0.8);
  for (const piece of pieces) {
    if (piece.column < columns - 1) {
      const right = pieces[piece.row * columns + piece.column + 1];
      assert.equal(areNeighborEdgesComplementary(piece, right, 'right'), true);
      assert.notEqual(piece.right, 0);
    }
    if (piece.row < rows - 1) {
      const bottom = pieces[(piece.row + 1) * columns + piece.column];
      assert.equal(areNeighborEdgesComplementary(piece, bottom, 'bottom'), true);
      assert.notEqual(piece.bottom, 0);
    }
    if (piece.row === 0) assert.equal(piece.top, 0);
    if (piece.column === 0) assert.equal(piece.left, 0);
  }
});

test('shuffle retains all pieces and uses a different deterministic order', () => {
  const pieces = Array.from({ length: 10 }, (_, id) => id);
  let value = 0;
  const mixed = shuffle(pieces, () => ((value += 0.137) % 1));
  assert.deepEqual([...mixed].sort((a, b) => a - b), pieces);
  assert.notDeepEqual(mixed, pieces);
});

test('formats timer and safely reads and writes namespaced preferences', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(125), '02:05');
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  assert.equal(writeStorage('playbox.jigsaw.preferences.v1', { difficulty: 'hard' }, storage), true);
  assert.deepEqual(readStorage('playbox.jigsaw.preferences.v1', {}, storage), { difficulty: 'hard' });
  const unavailable = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(readStorage('key', [], unavailable), []);
  assert.equal(writeStorage('key', {}, unavailable), false);
});

test('bundles scenes from all requested categories in square, portrait and landscape formats', () => {
  assert.equal(new Set(IMAGES.map((image) => image.category)).size, CATEGORIES.length);
  assert.deepEqual(new Set(IMAGES.map((image) => image.format)), new Set(['square', 'portrait', 'landscape']));
  assert.ok(IMAGES.every((image) => image.src.includes('/assets/')));
});

test('registers playable Jigsaw in the player catalogue without enabling unfinished games', () => {
  const jigsaw = GAMES.find((game) => game.id === 'jigsaw');
  assert.equal(jigsaw.title, 'Jigsaw Puzzle');
  assert.equal(jigsaw.frameUrl, 'jigsaw/index.html');
  for (const id of ['tic-tac-toe', 'block-puzzle', 'brick-breaker', 'memory-match']) {
    assert.equal(GAMES.find((game) => game.id === id).frameUrl, undefined);
  }
});
