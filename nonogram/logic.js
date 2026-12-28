export const DIFFICULTIES = [
  { id: 'beginner', label: 'Beginner', size: 5 },
  { id: 'easy', label: 'Easy', size: 10 },
  { id: 'medium', label: 'Medium', size: 15 },
  { id: 'hard', label: 'Hard', size: 20 },
  { id: 'expert', label: 'Expert', size: 25 },
];

export const CATEGORIES = [
  'Animals', 'Food', 'Nature', 'Fantasy', 'Cute Characters',
  'Everyday Objects', 'Space', 'Seasonal Pictures',
];

const definitions = [
  { id: 'cat-face', title: 'Purr-fect Pal', category: 'Animals', art: ['.#.#.', '#####', '#.#.#', '.###.', '..#..'] },
  { id: 'little-fish', title: 'Little Fish', category: 'Animals', art: ['..#..', '.###.', '#####', '.###.', '..#..'] },
  { id: 'berry', title: 'Berry Sweet', category: 'Food', art: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
  { id: 'flower', title: 'Sunshine Bloom', category: 'Nature', art: ['..#..', '.###.', '#####', '..#..', '..#..'] },
  { id: 'star', title: 'Wish Upon a Star', category: 'Fantasy', art: ['..#..', '.###.', '#####', '.#.#.', '#...#'] },
  { id: 'ghost', title: 'Boo Buddy', category: 'Cute Characters', art: ['.###.', '#####', '#####', '#####', '#.#.#'] },
  { id: 'mug', title: 'Cozy Cup', category: 'Everyday Objects', art: ['#####', '#####', '####.', '#####', '.###.'] },
  { id: 'rocket', title: 'Moon Rocket', category: 'Space', art: ['..#..', '.###.', '#####', '.###.', '#.#.#'] },
  { id: 'tree', title: 'Tiny Evergreen', category: 'Seasonal Pictures', art: ['..#..', '.###.', '#####', '..#..', '.###.'] },
];

export function getClues(line) {
  const clues = [];
  let run = 0;
  for (const filled of line) {
    if (filled) run += 1;
    else if (run) {
      clues.push(run);
      run = 0;
    }
  }
  if (run) clues.push(run);
  return clues.length ? clues : [0];
}

export function cluesFor(grid) {
  const size = grid.length;
  return {
    rows: grid.map(getClues),
    columns: Array.from({ length: size }, (_, column) =>
      getClues(grid.map((row) => row[column]))),
  };
}

function scaleArt(art, size) {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) =>
      art[Math.floor(row * art.length / size)][Math.floor(column * art[0].length / size)] === '#'));
}

export const PUZZLES = definitions.map((definition) => ({
  ...definition,
  solution: null,
}));

export function getPuzzle(id, size) {
  const definition = PUZZLES.find((puzzle) => puzzle.id === id);
  if (!definition) return null;
  const solution = scaleArt(definition.art, size);
  return { ...definition, solution, clues: cluesFor(solution) };
}

export function validatePuzzle(puzzle) {
  if (!puzzle?.solution?.length) return false;
  const size = puzzle.solution.length;
  if (puzzle.solution.some((row) => row.length !== size)) return false;
  const actual = cluesFor(puzzle.solution);
  return JSON.stringify(actual) === JSON.stringify(puzzle.clues)
    && countSolutions(puzzle, 2) === 1;
}

export function isSolved(entries, solution) {
  return entries.length === solution.length
    && solution.every((row, r) => row.every((filled, c) =>
      filled ? entries[r][c] === 1 : entries[r][c] !== 1));
}

function lineCandidates(size, clues) {
  if (clues.length === 1 && clues[0] === 0) return [0];
  const candidates = [];
  function place(runIndex, start, mask) {
    if (runIndex === clues.length) {
      candidates.push(mask);
      return;
    }
    const remaining = clues.slice(runIndex + 1).reduce((sum, run) => sum + run, 0)
      + clues.length - runIndex - 1;
    for (let position = start; position <= size - clues[runIndex] - remaining; position += 1) {
      const runMask = (2 ** clues[runIndex] - 1) * (2 ** position);
      place(runIndex + 1, position + clues[runIndex] + 1, mask + runMask);
    }
  }
  place(0, 0, 0);
  return candidates;
}

export function countSolutions(puzzle, limit = 2) {
  const size = puzzle.solution.length;
  const rowDomains = puzzle.clues.rows.map((clue) => lineCandidates(size, clue));
  const columnDomains = puzzle.clues.columns.map((clue) => lineCandidates(size, clue));
  let solutions = 0;

  function search(rows, columns) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          const rowBit = 2 ** column;
          const columnBit = 2 ** row;
          const rowCanBeEmpty = rows[row].some((candidate) => !(candidate & rowBit));
          const rowCanBeFilled = rows[row].some((candidate) => candidate & rowBit);
          const columnCanBeEmpty = columns[column].some((candidate) => !(candidate & columnBit));
          const columnCanBeFilled = columns[column].some((candidate) => candidate & columnBit);
          const nextRows = rows[row].filter((candidate) =>
            candidate & rowBit ? columnCanBeFilled : columnCanBeEmpty);
          const nextColumns = columns[column].filter((candidate) =>
            candidate & columnBit ? rowCanBeFilled : rowCanBeEmpty);
          if (!nextRows.length || !nextColumns.length) return;
          if (nextRows.length !== rows[row].length) {
            rows[row] = nextRows;
            changed = true;
          }
          if (nextColumns.length !== columns[column].length) {
            columns[column] = nextColumns;
            changed = true;
          }
        }
      }
    }

    let branch = null;
    let smallest = Infinity;
    rows.forEach((domain, index) => {
      if (domain.length > 1 && domain.length < smallest) {
        branch = ['row', index];
        smallest = domain.length;
      }
    });
    columns.forEach((domain, index) => {
      if (domain.length > 1 && domain.length < smallest) {
        branch = ['column', index];
        smallest = domain.length;
      }
    });
    if (!branch) {
      solutions += 1;
      return;
    }

    const [axis, index] = branch;
    const choices = axis === 'row' ? rows[index] : columns[index];
    for (const candidate of choices) {
      if (solutions >= limit) return;
      const nextRows = rows.map((domain) => [...domain]);
      const nextColumns = columns.map((domain) => [...domain]);
      if (axis === 'row') nextRows[index] = [candidate];
      else nextColumns[index] = [candidate];
      search(nextRows, nextColumns);
    }
  }

  search(rowDomains, columnDomains);
  return solutions;
}

export function getComplexity(clues, size) {
  const lines = [...clues.rows, ...clues.columns];
  const multiRunLines = lines.filter((line) => line.length > 1).length;
  const distinctRuns = new Set(lines.flat()).size;
  return Math.round((size * 0.6) + (multiRunLines / lines.length * 22) + (distinctRuns * 2));
}
