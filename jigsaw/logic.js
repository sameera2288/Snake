export const DIFFICULTIES = [
  { id: 'beginner', label: 'Beginner', pieces: 12 },
  { id: 'easy', label: 'Easy', pieces: 24 },
  { id: 'medium', label: 'Medium', pieces: 48 },
  { id: 'hard', label: 'Hard', pieces: 96 },
  { id: 'expert', label: 'Expert', pieces: 150 },
];

export function getGrid(pieceCount, aspectRatio) {
  let best = null;
  for (let rows = 1; rows <= pieceCount; rows += 1) {
    if (pieceCount % rows !== 0) continue;
    const columns = pieceCount / rows;
    const score = Math.abs(Math.log((columns / rows) / aspectRatio));
    if (!best || score < best.score) best = { columns, rows, score };
  }
  if (!best) throw new RangeError('Piece count must have at least one factor pair.');
  return { columns: best.columns, rows: best.rows };
}

export function createPieces(columns, rows, random = Math.random) {
  const verticalEdges = Array.from({ length: rows }, () =>
    Array.from({ length: columns - 1 }, () => (random() < 0.5 ? -1 : 1)));
  const horizontalEdges = Array.from({ length: rows - 1 }, () =>
    Array.from({ length: columns }, () => (random() < 0.5 ? -1 : 1)));

  return Array.from({ length: columns * rows }, (_, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    return {
      id: index,
      row,
      column,
      top: row === 0 ? 0 : -horizontalEdges[row - 1][column],
      right: column === columns - 1 ? 0 : verticalEdges[row][column],
      bottom: row === rows - 1 ? 0 : horizontalEdges[row][column],
      left: column === 0 ? 0 : -verticalEdges[row][column - 1],
      x: 0,
      y: 0,
      placed: false,
      z: index,
    };
  });
}

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function areNeighborEdgesComplementary(first, second, side) {
  const opposite = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };
  return first[side] + second[opposite[side]] === 0;
}
