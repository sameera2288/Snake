import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, DIFFICULTIES, PUZZLES, cluesFor, countSolutions, getClues, getPuzzle, isSolved, validatePuzzle } from './logic.js';

test('line clue generation handles empty, continuous and separated runs', () => {
  assert.deepEqual(getClues([false, false, false]), [0]);
  assert.deepEqual(getClues([true, true, true]), [3]);
  assert.deepEqual(getClues([true, true, false, true, false, true, true, true]), [2, 1, 3]);
});

test('every predefined picture has generated, consistent clues at every supported size', () => {
  for (const { size } of DIFFICULTIES) {
    for (const definition of PUZZLES) {
      const puzzle = getPuzzle(definition.id, size);
      assert.equal(puzzle.solution.length, size);
      assert.ok(puzzle.solution.every((row) => row.length === size));
      assert.equal(validatePuzzle(puzzle), true, `${definition.id} at ${size}x${size}`);
      assert.equal(countSolutions(puzzle), 1, `${definition.id} at ${size}x${size} is uniquely solvable`);
      const clues = cluesFor(puzzle.solution);
      assert.deepEqual(puzzle.clues, clues);
      assert.equal(clues.rows.length, size);
      assert.equal(clues.columns.length, size);
      for (const clue of [...clues.rows, ...clues.columns]) {
        assert.ok(clue.every((run) => run > 0) || clue.length === 1 && clue[0] === 0);
      }
    }
  }
});

test('gallery covers all requested categories with unique puzzle IDs', () => {
  assert.deepEqual(new Set(PUZZLES.map((puzzle) => puzzle.id)).size, PUZZLES.length);
  assert.deepEqual(new Set(PUZZLES.map((puzzle) => puzzle.category)), new Set(CATEGORIES));
});

test('completion requires each cell to match the actual picture, not just a filled-cell count', () => {
  const solution = [[true, false], [false, true]];
  assert.equal(isSolved([[1, 0], [2, 1]], solution), true);
  assert.equal(isSolved([[1, 1], [1, 1]], solution), false);
  assert.equal(isSolved([[1, 2], [2, 0]], solution), false);
  assert.equal(isSolved([[2, 0], [0, 1]], solution), false);
});
