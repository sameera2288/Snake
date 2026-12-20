export const BOARD_SIZE = 4;

export function createBoard() {
  return Array(BOARD_SIZE * BOARD_SIZE).fill(0);
}

function lineIndices(direction, line) {
  const indices = [];
  for (let offset = 0; offset < BOARD_SIZE; offset += 1) {
    if (direction === 'left') indices.push(line * BOARD_SIZE + offset);
    if (direction === 'right') indices.push(line * BOARD_SIZE + (BOARD_SIZE - 1 - offset));
    if (direction === 'up') indices.push(offset * BOARD_SIZE + line);
    if (direction === 'down') indices.push((BOARD_SIZE - 1 - offset) * BOARD_SIZE + line);
  }
  return indices;
}

export function moveBoard(board, direction) {
  if (!['up', 'down', 'left', 'right'].includes(direction) || board.length !== BOARD_SIZE * BOARD_SIZE) {
    return { board: [...board], changed: false, score: 0, merges: [] };
  }

  const next = createBoard();
  const merges = [];
  let score = 0;

  for (let line = 0; line < BOARD_SIZE; line += 1) {
    const indices = lineIndices(direction, line);
    const tiles = indices
      .map((index) => ({ index, value: board[index] }))
      .filter((tile) => tile.value !== 0);
    let destination = 0;

    for (let tileIndex = 0; tileIndex < tiles.length; tileIndex += 1) {
      const current = tiles[tileIndex];
      const nextTile = tiles[tileIndex + 1];
      const targetIndex = indices[destination];

      if (nextTile && current.value === nextTile.value) {
        const value = current.value * 2;
        next[targetIndex] = value;
        merges.push({ index: targetIndex, value });
        score += value;
        tileIndex += 1;
      } else {
        next[targetIndex] = current.value;
      }

      destination += 1;
    }
  }

  const changed = next.some((value, index) => value !== board[index]);
  return { board: changed ? next : [...board], changed, score: changed ? score : 0, merges: changed ? merges : [] };
}

export function addRandomTile(board, random = Math.random) {
  const empty = [];
  board.forEach((value, index) => {
    if (value === 0) empty.push(index);
  });
  if (empty.length === 0) return [...board];

  const index = empty[Math.min(Math.floor(random() * empty.length), empty.length - 1)];
  const next = [...board];
  next[index] = random() < 0.9 ? 2 : 4;
  return next;
}

export function hasMoves(board) {
  if (board.some((value) => value === 0)) return true;
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const index = row * BOARD_SIZE + column;
      if (column < BOARD_SIZE - 1 && board[index] === board[index + 1]) return true;
      if (row < BOARD_SIZE - 1 && board[index] === board[index + BOARD_SIZE]) return true;
    }
  }
  return false;
}
