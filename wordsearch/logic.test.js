import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_OPTIONS, DIFFICULTIES, generatePuzzle, matchSelection, selectionPath, validatePuzzle } from './logic.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('all categories and difficulties produce validated grids containing every listed word', () => {
  let seed = 1;
  let sawOverlap = false;
  for (const category of CATEGORY_OPTIONS) {
    for (const difficulty of DIFFICULTIES) {
      const puzzle = generatePuzzle(category.id, difficulty, seededRandom(seed++));
      assert.equal(validatePuzzle(puzzle), true, `${category.name} / ${difficulty.label}`);
      assert.equal(puzzle.words.length, difficulty.count);
      assert.equal(puzzle.grid.length, difficulty.size);
      assert.ok(puzzle.words.every((word) => word.length >= difficulty.minLength && word.length <= difficulty.maxLength));
      for (const word of puzzle.words) {
        const placement = puzzle.placements.get(word);
        assert.ok(placement, `${word} must have a stored grid position`);
        assert.equal(placement.cells.map(([row, column]) => puzzle.grid[row][column]).join(''), word);
        const [startRow, startColumn] = placement.cells[0];
        const [nextRow, nextColumn] = placement.cells[1];
        assert.ok(difficulty.directions.some(([dr, dc]) => dr === nextRow - startRow && dc === nextColumn - startColumn));
      }
      const occupancy = new Map();
      for (const placement of puzzle.placements.values()) {
        for (const [row, column] of placement.cells) {
          const key = `${row}:${column}`;
          if (occupancy.has(key)) sawOverlap = true;
          occupancy.set(key, true);
        }
      }
    }
  }
  assert.equal(sawOverlap, true, 'matching letters are permitted to share grid cells');
});

test('straight paths and matching work in all eight directions and backwards', () => {
  const directions = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  directions.forEach(([dr, dc]) => {
    const start = { row: dr < 0 ? 4 : 0, column: dc < 0 ? 4 : 0 };
    const length = 4;
    const path = selectionPath(start, {
      row: start.row + dr * (length - 1),
      column: start.column + dc * (length - 1),
    }, 5);
    assert.equal(path.length, length);
    const grid = Array.from({ length: 5 }, () => Array(5).fill('X'));
    path.forEach(({ row, column }, index) => { grid[row][column] = 'WORD'[index]; });
    assert.equal(matchSelection(path, grid, ['WORD']), 'WORD');
    assert.equal(matchSelection([...path].reverse(), grid, ['WORD']), 'WORD');
    assert.equal(matchSelection(path, grid, ['WORD'], new Set(['WORD'])), null);
  });
  assert.deepEqual(selectionPath({ row: 0, column: 0 }, { row: 2, column: 1 }, 5), []);
});

test('invalid grids fail validation and duplicate words are not selected twice', () => {
  const puzzle = generatePuzzle('animals', DIFFICULTIES[0], seededRandom(42));
  puzzle.grid[0][0] = '?';
  assert.equal(validatePuzzle(puzzle), false);
  const grid = [['C', 'A', 'T']];
  const path = [{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 0, column: 2 }];
  assert.equal(matchSelection(path, grid, ['CAT'], new Set(['CAT'])), null);
});
