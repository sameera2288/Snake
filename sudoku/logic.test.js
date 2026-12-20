import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIFFICULTIES,
  GRID_SIZES,
  countSolutions,
  createSolution,
  findConflicts,
  generatePuzzle,
  getBoxIndex,
  isSolved,
  isValidGrid,
} from './logic.js';

function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

for (const size of Object.keys(GRID_SIZES).map(Number)) {
  test(`${size}×${size} solution respects rows, columns, symbols and box geometry`, () => {
    const config = GRID_SIZES[size];
    const solution = createSolution(size, seeded(size));
    const symbols = [...config.symbols].sort();
    assert.equal(isValidGrid(solution, size), true);
    for (let index = 0; index < size; index += 1) {
      assert.deepEqual([...solution[index]].sort(), symbols);
      assert.deepEqual(solution.map((row) => row[index]).sort(), symbols);
    }
    assert.equal(new Set(Array.from({ length: size }, (_, index) =>
      getBoxIndex(Math.floor(index / (size / config.boxCols)) * config.boxRows,
        (index % (size / config.boxCols)) * config.boxCols,
        size, config))).size, size);
  });
}

test('conflicts are reported across rows, columns, and rectangular boxes', () => {
  const grid = Array.from({ length: 6 }, () => Array(6).fill(''));
  grid[0][0] = '1';
  grid[0][1] = '1';
  grid[1][0] = '1';
  grid[1][2] = '1';
  const conflicts = findConflicts(grid, 6);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(1));
  assert.ok(conflicts.has(6));
  assert.ok(conflicts.has(8));
  assert.equal(isValidGrid(grid, 6), false);
});

test('solution counting distinguishes unsolved, unique and contradictory puzzles', () => {
  const solution = createSolution(4, seeded(7));
  const puzzle = solution.map((row) => row.map(() => ''));
  for (let row = 0; row < 4; row += 1) puzzle[row][row] = solution[row][row];
  assert.equal(countSolutions(solution, 4), 1);
  assert.equal(countSolutions(puzzle, 4), 2);
  const invalid = solution.map((row) => [...row]);
  invalid[0][0] = invalid[0][1];
  assert.equal(countSolutions(invalid, 4), 0);
  assert.equal(isSolved(solution, solution), true);
});

test('all grid sizes and difficulty levels produce valid uniquely solvable puzzles', { timeout: 300000 }, () => {
  let seed = 100;
  for (const size of Object.keys(GRID_SIZES).map(Number)) {
    for (const [difficultyIndex, difficulty] of DIFFICULTIES.entries()) {
      const puzzle = generatePuzzle(size, difficulty, seeded(seed++));
      assert.equal(puzzle.unique, true, `${size}×${size} ${difficulty} must be unique`);
      assert.equal(isValidGrid(puzzle.solution, size), true);
      assert.equal(isValidGrid(puzzle.puzzle, size), true);
      assert.equal(countSolutions(puzzle.puzzle, size, 2), 1);
      assert.equal(puzzle.puzzle.flat().filter(Boolean).length, puzzle.clues);
      assert.ok(puzzle.clues >= GRID_SIZES[size].clues[difficultyIndex]);
      assert.ok(puzzle.puzzle.every((row, r) => row.every((value, c) =>
        !value || value === puzzle.solution[r][c])));
    }
  }
  for (const size of Object.keys(GRID_SIZES).map(Number)) {
    assert.ok(GRID_SIZES[size].clues.every((clues, index, list) => index === 0 || clues < list[index - 1]));
  }
});
