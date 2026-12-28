import {
  cloneBoard,
  createBoard,
  getAvailableMoves,
  getTileState,
  removePair,
  shuffleRemaining,
} from './logic.js';
import {
  DEFAULT_THEME,
  THEMES,
  getTheme,
  readSavedTheme,
  saveTheme,
} from './themes.js';
import './style.css';

const boardElement = document.querySelector('#board');
const boardScroll = document.querySelector('#board-scroll');
const remainingElement = document.querySelector('#remaining');
const timerElement = document.querySelector('#timer');
const messageElement = document.querySelector('#game-message');
const messageTitle = document.querySelector('#message-title');
const messageText = document.querySelector('#message-text');
const messageAction = document.querySelector('#message-action');
const themeChoices = document.querySelector('#theme-choices');
const activeThemeLabel = document.querySelector('#active-theme-label');
const tileSymbols = {
  flowers: { plum: '✿', orchid: '❀', chrysanthemum: '❋', bamboo: '🎋' },
  seasons: { spring: '🌱', summer: '☀', autumn: '🍂', winter: '❄' },
};

let game = {
  board: createBoard(),
  initialBoard: null,
  history: [],
  seconds: 0,
  paused: false,
  finished: false,
  selectedId: null,
  hintIds: [],
  removingIds: [],
  busy: false,
};
game.initialBoard = cloneBoard(game.board);
let themeId = readSavedTheme();
let focusTileId = null;
let hintTimeout;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function tileArtwork(tile, theme) {
  const symbol = tile.family === 'flowers' || tile.family === 'seasons'
    ? tileSymbols[tile.family][tile.value]
    : theme.symbols[tile.family];
  const face = tileSymbols[tile.family]?.[tile.value] || tile.value;
  return `<span class="tile-face">${face}</span><span class="tile-mark" aria-hidden="true">${symbol}</span>`;
}

function renderThemes() {
  themeChoices.innerHTML = THEMES.map((theme) => `
    <button class="theme-choice ${theme.id === themeId ? 'active' : ''}" type="button"
      data-theme="${theme.id}" aria-pressed="${theme.id === themeId}"
      style="--preview-board:${theme.board};--preview-tile:${theme.tile};--preview-mark:${theme.mark}"
      aria-label="Use ${theme.name} theme">
      <span class="theme-swatch" aria-hidden="true"><i>${theme.symbols.circles}</i><i>${theme.symbols.flowers}</i><i>${theme.symbols.bamboo}</i></span>
      <span>${theme.name}</span>
    </button>
  `).join('');
}

function applyTheme(id) {
  const theme = getTheme(id);
  themeId = theme.id;
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.style.setProperty('--board-color', theme.board);
  root.style.setProperty('--board-highlight', theme.board2);
  root.style.setProperty('--tile-color', theme.tile);
  root.style.setProperty('--tile-ink', theme.ink);
  root.style.setProperty('--tile-accent', theme.accent);
  root.style.setProperty('--tile-mark', theme.mark);
  activeThemeLabel.textContent = theme.name;
  themeChoices.querySelectorAll('[data-theme]').forEach((button) => {
    const active = button.dataset.theme === theme.id;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderBoard();
}

function tileMarkup(tile, board) {
  const status = getTileState(tile, board);
  const selected = tile.tileId === game.selectedId;
  const hint = game.hintIds.includes(tile.tileId);
  const unavailable = !status.free;
  const scale = Number(boardElement.style.getPropertyValue('--board-scale')) || 1;
  const x = (35 + tile.x * 69 + tile.z * 4) * scale;
  const y = (44 + tile.y * 70 - tile.z * 11) * scale;
  const theme = getTheme(themeId);
  const modifiers = [
    unavailable ? 'unavailable' : '',
    selected ? 'selected' : '',
    hint ? 'hinted' : '',
    game.removingIds.includes(tile.tileId) ? 'removing' : '',
  ].filter(Boolean).join(' ');
  const sideText = status.covered ? 'covered'
    : status.leftBlocked && status.rightBlocked ? 'blocked on both sides' : 'free';
  return `<button type="button" class="tile ${modifiers}" data-tile-id="${tile.tileId}"
    style="left:${x}px;top:${y}px;z-index:${10 + tile.z}"
    aria-label="${tile.label}, ${sideText}${selected ? ', selected' : ''}"
    aria-disabled="${unavailable}" aria-pressed="${selected}" ${focusTileId === tile.tileId ? 'data-focus="true"' : ''}>
    ${tileArtwork(tile, theme)}
  </button>`;
}

function getEndState() {
  if (game.board.length === 0) return 'won';
  if (getAvailableMoves(game.board).length === 0) return 'stuck';
  return '';
}

function updateControls() {
  document.querySelector('#undo').disabled = game.busy || game.history.length === 0;
  document.querySelector('#shuffle').disabled = game.busy || game.board.length === 0;
  document.querySelector('#hint').disabled = game.busy || game.board.length === 0 || game.finished || game.paused;
  document.querySelector('#new-game').disabled = game.busy;
  document.querySelector('#restart').disabled = game.busy;
  const pause = document.querySelector('#pause');
  pause.disabled = game.finished || game.busy;
  pause.textContent = game.paused ? 'Resume' : 'Pause';
  pause.setAttribute('aria-pressed', String(game.paused));
}

function showMessage(heading, text, actionLabel, action) {
  messageElement.hidden = false;
  messageTitle.textContent = heading;
  messageText.textContent = text;
  messageAction.textContent = actionLabel;
  messageAction.onclick = action;
}

function hideMessage() {
  messageElement.hidden = true;
  messageAction.onclick = null;
}

function renderBoard(board = game.board) {
  const scale = Math.max(.25, Math.min(1.35, (boardScroll.clientWidth - 16) / 920, (boardScroll.clientHeight - 16) / 630));
  boardElement.style.setProperty('--board-scale', String(scale));
  boardElement.style.width = `${920 * scale}px`;
  boardElement.style.height = `${630 * scale}px`;
  boardElement.innerHTML = board.map((tile) => tileMarkup(tile, board)).join('');
  remainingElement.textContent = String(board.length);
  timerElement.textContent = formatTime(game.seconds);
  updateControls();

  if (game.paused) {
    showMessage('Paused', 'Take your time. Your board is waiting.', 'Resume', resumeGame);
  } else if (game.finished) {
    const result = getEndState();
    showMessage(
      result === 'won' ? 'A perfect match!' : 'No more moves',
      result === 'won' ? 'You cleared the turtle board.' : 'The remaining tiles have no free matching pair. Shuffle them to keep playing.',
      result === 'won' ? 'New Game' : 'Shuffle',
      result === 'won' ? startNewGame : shuffleGame,
    );
  } else {
    hideMessage();
  }
}

function checkEndState() {
  if (game.board.length === 0 || getAvailableMoves(game.board).length === 0) {
    game.finished = true;
  }
}

function startNewGame() {
  if (game.busy) return;
  window.clearTimeout(hintTimeout);
  game = {
    board: createBoard(),
    initialBoard: null,
    history: [],
    seconds: 0,
    paused: false,
    finished: false,
    selectedId: null,
    hintIds: [],
    removingIds: [],
    busy: false,
  };
  game.initialBoard = cloneBoard(game.board);
  renderBoard();
}

function restartGame() {
  if (game.busy) return;
  window.clearTimeout(hintTimeout);
  game.board = cloneBoard(game.initialBoard);
  game.history = [];
  game.seconds = 0;
  game.paused = false;
  game.finished = false;
  game.selectedId = null;
  game.hintIds = [];
  renderBoard();
}

function selectTile(tileId) {
  if (game.paused || game.finished || game.busy) return;
  const tile = game.board.find((candidate) => candidate.tileId === tileId);
  if (!tile || !getTileState(tile, game.board).free) return;

  if (!game.selectedId || game.selectedId === tileId) {
    game.selectedId = game.selectedId === tileId ? null : tileId;
    renderBoard();
    return;
  }

  const nextBoard = removePair(game.board, game.selectedId, tileId);
  if (!nextBoard) {
    game.selectedId = tileId;
    game.hintIds = [];
    renderBoard();
    return;
  }

  game.history.push(cloneBoard(game.board));
  game.removingIds = [game.selectedId, tileId];
  game.selectedId = null;
  game.hintIds = [];
  game.busy = true;
  renderBoard();
  window.setTimeout(() => {
    game.board = nextBoard;
    game.removingIds = [];
    game.busy = false;
    checkEndState();
    renderBoard();
  }, 180);
}

function undoMove() {
  if (game.busy || game.history.length === 0) return;
  game.board = game.history.pop();
  game.finished = false;
  game.selectedId = null;
  game.hintIds = [];
  renderBoard();
}

function shuffleGame() {
  if (game.busy || game.board.length === 0) return;
  game.history.push(cloneBoard(game.board));
  game.board = shuffleRemaining(game.board);
  game.selectedId = null;
  game.hintIds = [];
  game.finished = false;
  game.paused = false;
  checkEndState();
  renderBoard();
}

function showHint() {
  if (game.paused || game.finished || game.busy) return;
  const [first, second] = getAvailableMoves(game.board)[0] || [];
  if (!first) return;
  window.clearTimeout(hintTimeout);
  game.hintIds = [first, second];
  game.selectedId = null;
  renderBoard();
  hintTimeout = window.setTimeout(() => {
    game.hintIds = [];
    renderBoard();
  }, 1900);
}

function pauseGame() {
  if (game.finished || game.busy) return;
  game.paused = true;
  renderBoard();
}

function resumeGame() {
  game.paused = false;
  renderBoard();
}

document.querySelector('#new-game').addEventListener('click', startNewGame);
document.querySelector('#restart').addEventListener('click', restartGame);
document.querySelector('#hint').addEventListener('click', showHint);
document.querySelector('#undo').addEventListener('click', undoMove);
document.querySelector('#shuffle').addEventListener('click', shuffleGame);
document.querySelector('#pause').addEventListener('click', () => game.paused ? resumeGame() : pauseGame());
boardElement.addEventListener('click', (event) => {
  const tile = event.target.closest('[data-tile-id]');
  if (tile) selectTile(tile.dataset.tileId);
});
themeChoices.addEventListener('click', (event) => {
  const button = event.target.closest('[data-theme]');
  if (!button) return;
  applyTheme(button.dataset.theme);
  saveTheme(button.dataset.theme);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && game.selectedId) {
    game.selectedId = null;
    renderBoard();
  }
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const active = document.activeElement;
  if (!directions[event.key] || !active?.matches('.tile')) return;
  const [dx, dy] = directions[event.key];
  const origin = game.board.find((tile) => tile.tileId === active.dataset.tileId);
  if (!origin) return;
  const candidates = [...boardElement.querySelectorAll('.tile:not([aria-disabled="true"])')]
    .map((element) => game.board.find((tile) => tile.tileId === element.dataset.tileId))
    .filter((tile) => tile && (dx ? (tile.x - origin.x) * dx > 0 : (tile.y - origin.y) * dy > 0))
    .sort((a, b) => {
      const aPrimary = dx ? Math.abs(a.x - origin.x) : Math.abs(a.y - origin.y);
      const bPrimary = dx ? Math.abs(b.x - origin.x) : Math.abs(b.y - origin.y);
      const aCross = dx ? Math.abs(a.y - origin.y) : Math.abs(a.x - origin.x);
      const bCross = dx ? Math.abs(b.y - origin.y) : Math.abs(b.x - origin.x);
      return aCross - bCross || aPrimary - bPrimary;
    });
  if (candidates.length) {
    event.preventDefault();
    focusTileId = candidates[0].tileId;
    renderBoard();
    boardElement.querySelector(`[data-tile-id="${focusTileId}"]`)?.focus();
  }
});

themeChoices.innerHTML = '';
renderThemes();
applyTheme(themeId || DEFAULT_THEME);
renderBoard();
window.setInterval(() => {
  if (!game.paused && !game.finished) {
    game.seconds += 1;
    timerElement.textContent = formatTime(game.seconds);
  }
}, 1000);
new ResizeObserver(() => renderBoard()).observe(boardScroll);
