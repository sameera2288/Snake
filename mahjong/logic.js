export const ROWS = 8;
export const COLUMNS = 12;

const makeTypes = () => [
  ...['circles', 'bamboo', 'characters'].flatMap((family) =>
    Array.from({ length: 9 }, (_, index) =>
      Array.from({ length: 4 }, () => ({
        id: `${family}-${index + 1}`,
        family,
        value: String(index + 1),
        label: `${index + 1} ${family}`,
        pairKey: `${family}-${index + 1}`,
      }))).flat()),
  ...[
    ['east', '東'], ['south', '南'], ['west', '西'], ['north', '北'],
    ['red', '中'], ['green', '發'], ['white', '白'],
  ].flatMap(([name, value]) => {
    const family = ['east', 'south', 'west', 'north'].includes(name) ? 'winds' : 'dragons';
    return Array.from({ length: 4 }, (_, index) => ({
      id: `${family}-${name}-${index + 1}`,
      family,
      value,
      label: `${name} ${family.slice(0, -1)}`,
      pairKey: `${family}-${name}`,
    }));
  }),
  ...['plum', 'orchid', 'chrysanthemum', 'bamboo'].map((name) => ({
    id: `flower-${name}`,
    family: 'flowers',
    value: name,
    label: `${name} flower`,
    pairKey: 'flowers',
  })),
  ...['spring', 'summer', 'autumn', 'winter'].map((name) => ({
    id: `season-${name}`,
    family: 'seasons',
    value: name,
    label: `${name} season`,
    pairKey: 'seasons',
  })),
];

export function createTileSet() {
  return makeTypes().map((type, index) => ({ ...type, tileId: `${type.id}-${index}` }));
}

function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(Math.floor(random() * (index + 1)), index);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function createPositionPairs() {
  const layers = [
    { z: 0, width: 12, height: 8, x: 0, y: 0 },
    { z: 1, width: 8, height: 4, x: 2, y: 2 },
    { z: 2, width: 6, height: 2, x: 3, y: 3 },
    { z: 3, width: 2, height: 2, x: 5, y: 3 },
  ];
  const pairs = [];
  for (const layer of [...layers].reverse()) {
    for (let row = 0; row < layer.height; row += 1) {
      for (let offset = 0; offset < layer.width / 2; offset += 1) {
        pairs.push([
          { x: layer.x + offset, y: layer.y + row, z: layer.z },
          { x: layer.x + layer.width - 1 - offset, y: layer.y + row, z: layer.z },
        ]);
      }
    }
  }
  return pairs;
}

function makePairUnits(tiles) {
  const groups = new Map();
  for (const tile of tiles) {
    const group = groups.get(tile.pairKey) || [];
    group.push(tile);
    groups.set(tile.pairKey, group);
  }
  const units = [];
  for (const group of groups.values()) {
    if (group.length % 2 !== 0) throw new Error('Tile set has an unpaired matching identity.');
    for (let index = 0; index < group.length; index += 2) {
      units.push([group[index], group[index + 1]]);
    }
  }
  return units;
}

function placePairs(pairUnits, positionPairs) {
  return pairUnits.flatMap(([first, second], index) => {
    const [left, right] = positionPairs[index];
    return [
      { ...first, ...left },
      { ...second, ...right },
    ];
  });
}

export function createBoard(random = Math.random) {
  const units = shuffle(makePairUnits(createTileSet()), random);
  return placePairs(units, createPositionPairs());
}

export function getTileState(tile, board) {
  const covered = board.some((other) =>
    other.z > tile.z && other.x === tile.x && other.y === tile.y);
  const leftBlocked = board.some((other) =>
    other.y === tile.y && other.x === tile.x - 1 && other.z >= tile.z);
  const rightBlocked = board.some((other) =>
    other.y === tile.y && other.x === tile.x + 1 && other.z >= tile.z);
  return { covered, leftBlocked, rightBlocked, free: !covered && (!leftBlocked || !rightBlocked) };
}

export function isMatch(first, second) {
  return first.tileId !== second.tileId
    && (first.pairKey === second.pairKey
      || first.family === 'flowers' && second.family === 'flowers'
      || first.family === 'seasons' && second.family === 'seasons');
}

export function getAvailableMoves(board) {
  const free = board.filter((tile) => getTileState(tile, board).free);
  const moves = [];
  for (let firstIndex = 0; firstIndex < free.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < free.length; secondIndex += 1) {
      if (isMatch(free[firstIndex], free[secondIndex])) {
        moves.push([free[firstIndex].tileId, free[secondIndex].tileId]);
      }
    }
  }
  return moves;
}

export function removePair(board, firstId, secondId) {
  const first = board.find((tile) => tile.tileId === firstId);
  const second = board.find((tile) => tile.tileId === secondId);
  if (!first || !second || !getTileState(first, board).free || !getTileState(second, board).free) return null;
  if (!isMatch(first, second)) return null;
  return board.filter((tile) => tile.tileId !== firstId && tile.tileId !== secondId);
}

export function shuffleRemaining(board, random = Math.random) {
  const units = shuffle(makePairUnits(board), random);
  const positionPairs = createPositionPairs().slice(0, units.length);
  return placePairs(units, positionPairs);
}

export function cloneBoard(board) {
  return board.map((tile) => ({ ...tile }));
}
