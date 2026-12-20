const TILE_LABELS = {
  2: 'two',
  4: 'four',
  8: 'eight',
  16: 'sixteen',
  32: 'thirty two',
  64: 'sixty four',
  128: 'one hundred twenty eight',
  256: 'two hundred fifty six',
  512: 'five hundred twelve',
  1024: 'one thousand twenty four',
  2048: 'two thousand forty eight',
};

export function renderBoard(element, board, merges = []) {
  const grid = document.createDocumentFragment();
  for (let index = 0; index < board.length; index += 1) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    cell.setAttribute('role', 'gridcell');
    grid.append(cell);
  }

  const previousTiles = [...element.querySelectorAll('.tile')].map((tile) => ({
    element: tile,
    index: Number(tile.dataset.index),
    value: Number(tile.dataset.value),
    rect: tile.getBoundingClientRect(),
  }));
  const usedTiles = new Set();
  element.replaceChildren(grid);

  const tileLayer = document.createElement('div');
  tileLayer.className = 'tile-layer';
  tileLayer.setAttribute('aria-hidden', 'true');
  const computed = getComputedStyle(element);
  const gap = Number.parseFloat(computed.gap) || 0;
  element.append(tileLayer);

  board.forEach((value, index) => {
    if (!value) return;
    const merge = merges.some((item) => item.index === index);
    const row = Math.floor(index / 4);
    const column = index % 4;
    const match = merge ? null : previousTiles
      .filter((item) => !usedTiles.has(item) && item.value === value)
      .sort((first, second) => {
        const distance = (item) => Math.abs(Math.floor(item.index / 4) - row) + Math.abs(item.index % 4 - column);
        return distance(first) - distance(second);
      })[0];
    if (match) usedTiles.add(match);
    const tile = match ? match.element : document.createElement('div');
    tile.className = `tile tile-${value}`;
    if (value > 2048) tile.classList.add('tile-super');
    tile.dataset.index = String(index);
    tile.dataset.value = String(value);
    tile.setAttribute('aria-label', `${TILE_LABELS[value] || value} tile`);
    tile.textContent = String(value);

    tile.style.left = `calc(${column * 25}% + ${column * gap * 0.75}px)`;
    tile.style.top = `calc(${row * 25}% + ${row * gap * 0.75}px)`;
    tile.style.width = `calc(25% - ${gap * 0.75}px)`;
    tile.style.height = `calc(25% - ${gap * 0.75}px)`;
    tileLayer.append(tile);

    if (match) {
      const before = match.rect;
      const after = tile.getBoundingClientRect();
      const deltaX = before.left - after.left;
      const deltaY = before.top - after.top;
      if (deltaX || deltaY) {
        tile.animate(
          [{ transform: `translate(${deltaX}px, ${deltaY}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 130, easing: 'ease-out' },
        );
      }
    } else if (merge) {
      tile.classList.add('tile-merged');
    } else {
      tile.classList.add('tile-new');
    }
  });
}

export function renderScore(element, value) {
  element.textContent = String(value);
}

export function renderOverlay(overlay, title, message, continueButton, visible, canContinue) {
  overlay.hidden = !visible;
  continueButton.hidden = !canContinue;
  if (!visible) return;
  overlay.querySelector('#overlay-title').textContent = title;
  overlay.querySelector('#overlay-message').textContent = message;
}
