export const GRID_SIZES = {
  4: { boxRows: 2, boxCols: 2, symbols: '1234', clues: [12, 10, 8, 5] },
  6: { boxRows: 2, boxCols: 3, symbols: '123456', clues: [28, 24, 20, 15] },
  9: { boxRows: 3, boxCols: 3, symbols: '123456789', clues: [42, 36, 30, 24] },
  12: { boxRows: 3, boxCols: 4, symbols: '123456789ABC', clues: [112, 100, 88, 64] },
  16: { boxRows: 4, boxCols: 4, symbols: '123456789ABCDEFG', clues: [210, 192, 174, 125] },
  25: { boxRows: 5, boxCols: 5, symbols: '123456789ABCDEFGHIJKLMNOP', clues: [480, 420, 390, 360] },
};

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert'];
const shuffle = (items, random) => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
};

export function getBoxIndex(row, col, size, config = GRID_SIZES[size]) {
  return Math.floor(row / config.boxRows) * (size / config.boxCols) + Math.floor(col / config.boxCols);
}

function shuffledRange(count, random) {
  return shuffle(Array.from({ length: count }, (_, index) => index), random);
}

function shuffledGroups(size, groupSize, random) {
  return shuffle(Array.from({ length: size / groupSize }, (_, index) => index), random)
    .flatMap((group) => shuffle(Array.from({ length: groupSize }, (_, index) => group * groupSize + index), random));
}

export function createSolution(size, random = Math.random) {
  const config = GRID_SIZES[size];
  if (!config) throw new RangeError(`Unsupported Sudoku size: ${size}`);
  const rows = shuffledGroups(size, config.boxRows, random);
  const cols = shuffledGroups(size, config.boxCols, random);
  const symbols = shuffle([...config.symbols], random);
  return rows.map((row) => cols.map((col) =>
    symbols[(row * config.boxCols + Math.floor(row / config.boxRows) + col) % size]));
}

export function findConflicts(grid, size, config = GRID_SIZES[size]) {
  const conflicts = new Set();
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = grid[row]?.[col];
      if (!value) continue;
      const cells = [];
      for (let index = 0; index < size; index += 1) {
        if (index !== col && grid[row]?.[index] === value) cells.push([row, index]);
        if (index !== row && grid[index]?.[col] === value) cells.push([index, col]);
      }
      const startRow = Math.floor(row / config.boxRows) * config.boxRows;
      const startCol = Math.floor(col / config.boxCols) * config.boxCols;
      for (let r = startRow; r < startRow + config.boxRows; r += 1) {
        for (let c = startCol; c < startCol + config.boxCols; c += 1) {
          if ((r !== row || c !== col) && grid[r]?.[c] === value) cells.push([r, c]);
        }
      }
      if (cells.length) {
        conflicts.add(row * size + col);
        for (const [r, c] of cells) conflicts.add(r * size + c);
      }
    }
  }
  return conflicts;
}

export function isValidGrid(grid, size, config = GRID_SIZES[size]) {
  if (!config || grid.length !== size || grid.some((row) => row.length !== size)) return false;
  const allowed = new Set(config.symbols);
  return grid.every((row) => row.every((value) => !value || allowed.has(value)))
    && findConflicts(grid, size, config).size === 0;
}

export function countSolutions(input, size, limit = 2) {
  const config = GRID_SIZES[size];
  if (!config || !isValidGrid(input, size, config)) return 0;
  const grid = input.map((row) => [...row]);
  const rowMasks = Array(size).fill(0);
  const colMasks = Array(size).fill(0);
  const boxMasks = Array(size).fill(0);
  const symbolIndex = new Map([...config.symbols].map((symbol, index) => [symbol, index]));
  const fullMask = (1 << size) - 1;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = grid[row][col];
      if (!value) continue;
      const mask = 1 << symbolIndex.get(value);
      const box = getBoxIndex(row, col, size, config);
      rowMasks[row] |= mask;
      colMasks[col] |= mask;
      boxMasks[box] |= mask;
    }
  }

  function search() {
    let bestRow = -1;
    let bestCol = -1;
    let bestCandidates = 0;
    let bestCount = size + 1;
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (grid[row][col]) continue;
        const used = rowMasks[row] | colMasks[col] | boxMasks[getBoxIndex(row, col, size, config)];
        const candidates = fullMask & ~used;
        const count = bitCount(candidates);
        if (!count) return 0;
        if (count < bestCount) {
          bestRow = row;
          bestCol = col;
          bestCandidates = candidates;
          bestCount = count;
          if (count === 1) break;
        }
      }
      if (bestCount === 1) break;
    }
    if (bestRow < 0) return 1;
    const box = getBoxIndex(bestRow, bestCol, size, config);
    let total = 0;
    for (let candidates = bestCandidates; candidates; candidates &= candidates - 1) {
      const bit = candidates & -candidates;
      const index = Math.log2(bit);
      grid[bestRow][bestCol] = config.symbols[index];
      rowMasks[bestRow] |= bit;
      colMasks[bestCol] |= bit;
      boxMasks[box] |= bit;
      total += search();
      rowMasks[bestRow] ^= bit;
      colMasks[bestCol] ^= bit;
      boxMasks[box] ^= bit;
      grid[bestRow][bestCol] = '';
      if (total >= limit) return total;
    }
    return total;
  }
  return search();
}

function bitCount(mask) {
  let count = 0;
  while (mask) {
    mask &= mask - 1;
    count += 1;
  }
  return count;
}

function buildCarvingOrder(size, difficultyIndex, random) {
  const cells = shuffledRange(size * size, random);
  if (difficultyIndex === 0) return cells;
  if (difficultyIndex === 1) {
    return cells.sort((a, b) => ((a % size) + Math.floor(a / size)) % 2 - ((b % size) + Math.floor(b / size)) % 2);
  }
  if (difficultyIndex === 2) {
    return cells.sort((a, b) => Math.abs((a % size) - Math.floor(a / size)) - Math.abs((b % size) - Math.floor(b / size)));
  }
  const paired = new Set();
  const symmetric = [];
  for (const cell of cells) {
    if (paired.has(cell)) continue;
    const opposite = size * size - cell - 1;
    paired.add(cell);
    paired.add(opposite);
    symmetric.push(...shuffle([cell, opposite].filter((value, index, list) => list.indexOf(value) === index), random));
  }
  return symmetric;
}

export function ratePuzzle(grid, size) {
  const config = GRID_SIZES[size];
  const working = grid.map((row) => [...row]);
  let forced = 0;
  let guesses = 0;
  let deepest = 0;
  const masks = Array(size).fill(0);
  const columns = Array(size).fill(0);
  const boxes = Array(size).fill(0);
  const symbolIndex = new Map([...config.symbols].map((symbol, index) => [symbol, index]));
  const boxFor = (r, c) => getBoxIndex(r, c, size, config);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const value = working[r][c];
      if (!value) continue;
      const bit = 1 << symbolIndex.get(value);
      masks[r] |= bit;
      columns[c] |= bit;
      boxes[boxFor(r, c)] |= bit;
    }
  }
  const fullMask = (1 << size) - 1;
  function solve(depth) {
    let row = -1;
    let col = -1;
    let candidates = 0;
    let fewest = size + 1;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (working[r][c]) continue;
        const options = fullMask & ~(masks[r] | columns[c] | boxes[boxFor(r, c)]);
        const count = bitCount(options);
        if (!count) return false;
        if (count < fewest) {
          row = r;
          col = c;
          candidates = options;
          fewest = count;
        }
      }
    }
    if (row < 0) return true;
    const isGuess = fewest > 1;
    if (isGuess) {
      guesses += 1;
      deepest = Math.max(deepest, depth + 1);
    } else {
      forced += 1;
    }
    const box = boxFor(row, col);
    for (let options = candidates; options; options &= options - 1) {
      const bit = options & -options;
      working[row][col] = config.symbols[Math.log2(bit)];
      masks[row] |= bit;
      columns[col] |= bit;
      boxes[box] |= bit;
      if (solve(depth + Number(isGuess))) return true;
      masks[row] ^= bit;
      columns[col] ^= bit;
      boxes[box] ^= bit;
      working[row][col] = '';
    }
    return false;
  }
  solve(0);
  return { forced, guesses, depth: deepest, score: forced + guesses * 5 + deepest * 12 };
}

export function generatePuzzle(size, difficulty = 'Easy', random = Math.random) {
  const config = GRID_SIZES[size];
  const difficultyIndex = DIFFICULTIES.indexOf(difficulty);
  if (!config) throw new RangeError(`Unsupported Sudoku size: ${size}`);
  if (difficultyIndex < 0) throw new RangeError(`Unsupported difficulty: ${difficulty}`);
  const solution = createSolution(size, random);
  const puzzle = solution.map((row) => [...row]);
  const targetClues = config.clues[difficultyIndex];
  let clues = size * size;
  for (const cell of buildCarvingOrder(size, difficultyIndex, random)) {
    if (clues <= targetClues) break;
    const row = Math.floor(cell / size);
    const col = cell % size;
    const value = puzzle[row][col];
    puzzle[row][col] = '';
    if (countSolutions(puzzle, size, 2) === 1) {
      clues -= 1;
    } else {
      puzzle[row][col] = value;
    }
  }
  return {
    size,
    difficulty,
    puzzle,
    solution,
    clues,
    unique: countSolutions(puzzle, size, 2) === 1,
    rating: ratePuzzle(puzzle, size),
  };
}

export function isSolved(grid, solution) {
  return grid.length === solution.length
    && grid.every((row, r) => row.every((value, c) => value === solution[r][c]));
}
