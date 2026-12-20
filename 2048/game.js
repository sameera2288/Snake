import { addRandomTile, createBoard, hasMoves, moveBoard } from './logic.js';
import { renderBoard, renderOverlay, renderScore } from './render.js';
import './style.css';

const BEST_KEY = 'playbox:2048:best:v1';
const GAME_KEY = 'playbox:2048:current:v1';
const WIN_TILE = 2048;
const boardElement = document.querySelector('#board');
const scoreElement = document.querySelector('#score');
const bestElement = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const continueButton = document.querySelector('#continue-game');
const overlayRestartButton = document.querySelector('#overlay-restart');

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The game remains playable when browser storage is unavailable.
  }
}

function validSavedGame(value) {
  return value
    && Array.isArray(value.board)
    && value.board.length === 16
    && value.board.every((tile) => Number.isSafeInteger(tile) && tile >= 0 && (tile === 0 || Number.isInteger(Math.log2(tile))))
    && Number.isSafeInteger(value.score)
    && value.score >= 0
    && typeof value.won === 'boolean'
    && typeof value.continued === 'boolean';
}

let best = readStorage(BEST_KEY, 0);
if (!Number.isSafeInteger(best) || best < 0) best = 0;

let game = readStorage(GAME_KEY, null);
if (!validSavedGame(game)) game = null;
if (game && !hasMoves(game.board) && !(game.won && !game.continued)) game.over = true;

function saveGame() {
  writeStorage(GAME_KEY, {
    board: game.board,
    score: game.score,
    won: game.won,
    continued: game.continued,
    over: game.over,
  });
}

function updateBest() {
  if (game.score > best) {
    best = game.score;
    writeStorage(BEST_KEY, best);
  }
  renderScore(bestElement, best);
}

function draw(merges = []) {
  renderBoard(boardElement, game.board, merges);
  renderScore(scoreElement, game.score);
  updateBest();

  const showWin = game.won && !game.continued;
  const showOver = game.over && !showWin;
  renderOverlay(
    overlay,
    showWin ? 'You made it!' : 'Game over',
    showWin ? 'You reached 2048. Want to keep going?' : 'No more moves. Give it another try!',
    continueButton,
    showWin || showOver,
    showWin,
  );
  saveGame();
}

function startNewGame() {
  game = {
    board: addRandomTile(addRandomTile(createBoard())),
    score: 0,
    won: false,
    continued: false,
    over: false,
  };
  draw();
}

function move(direction) {
  if (game.over || (game.won && !game.continued)) return;
  const result = moveBoard(game.board, direction);
  if (!result.changed) return;

  game.board = addRandomTile(result.board);
  game.score += result.score;
  if (!game.won && game.board.includes(WIN_TILE)) game.won = true;
  game.over = !hasMoves(game.board);
  draw(result.merges);
}

if (!game) startNewGame();
else draw();

document.querySelector('#new-game').addEventListener('click', startNewGame);
document.querySelector('#restart').addEventListener('click', startNewGame);
overlayRestartButton.addEventListener('click', startNewGame);
continueButton.addEventListener('click', () => {
  game.continued = true;
  game.over = !hasMoves(game.board);
  draw();
});

const directionForKey = {
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
};

window.addEventListener('keydown', (event) => {
  const direction = directionForKey[event.key];
  const target = event.target;
  if (!direction || target instanceof HTMLElement && target.isContentEditable) return;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
  event.preventDefault();
  move(direction);
});

let touchStart = null;
boardElement.addEventListener('touchstart', (event) => {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

boardElement.addEventListener('touchend', (event) => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - touchStart.x;
  const deltaY = touch.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 28) return;
  event.preventDefault();
  move(Math.abs(deltaX) > Math.abs(deltaY)
    ? deltaX > 0 ? 'right' : 'left'
    : deltaY > 0 ? 'down' : 'up');
}, { passive: false });

boardElement.addEventListener('touchcancel', () => {
  touchStart = null;
}, { passive: true });
