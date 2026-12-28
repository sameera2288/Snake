import { CATEGORIES, CATEGORY_OPTIONS, DIFFICULTIES, generatePuzzle, matchSelection, selectionPath, validatePuzzle } from './logic.js';
import './style.css';

const KEYS = {
  preferences: 'playbox.wordsearch.preferences.v1',
  bestTimes: 'playbox.wordsearch.best-times.v1',
};
const safeRead = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
};
const safeWrite = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The game remains playable when browser storage is disabled or full.
  }
};
const $ = (selector) => document.querySelector(selector);
const setupScreen = $('#setup-screen');
const gameScreen = $('#game-screen');
const board = $('#board');
const completion = $('#completion');
const preferences = safeRead(KEYS.preferences, {});
let categoryId = CATEGORY_OPTIONS.some((item) => item.id === preferences.category) ? preferences.category : '';
let difficulty = DIFFICULTIES.find((item) => item.id === preferences.difficulty) || DIFFICULTIES[2];
let puzzle = null;
let foundWords = new Set();
let foundPaths = new Map();
let elapsed = 0;
let paused = false;
let timerHandle = 0;
let drag = null;
let selection = [];
let hintCell = null;

$('#arcade-link').href = `${import.meta.env.BASE_URL}#games`;
$('#arcade-link').target = '_top';
$('#difficulty').value = difficulty.id;

function savePreferences() {
  safeWrite(KEYS.preferences, { category: categoryId, difficulty: difficulty.id });
}

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function categoryName(id) {
  return CATEGORY_OPTIONS.find((item) => item.id === id)?.name || 'Random Mix';
}

function renderCategories() {
  const container = $('#categories');
  container.replaceChildren();
  CATEGORY_OPTIONS.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `category-card${item.id === categoryId ? ' selected' : ''}`;
    button.setAttribute('aria-pressed', String(item.id === categoryId));
    const icon = document.createElement('span');
    icon.className = 'category-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = item.icon;
    const name = document.createElement('strong');
    name.textContent = item.name;
    button.append(icon, name);
    button.addEventListener('click', () => {
      categoryId = item.id;
      savePreferences();
      renderCategories();
      $('#setup-message').textContent = `${item.name} selected · ${difficulty.label} · ${difficulty.count} words`;
      $('#start').disabled = false;
    });
    container.append(button);
  });
  $('#start').disabled = !categoryId;
}

function updateStats() {
  const count = puzzle?.words.length || difficulty.count;
  const found = foundWords.size;
  const percent = count ? Math.floor(found / count * 100) : 0;
  $('#counter').textContent = `${found} / ${count}`;
  $('#list-counter').textContent = `${found} / ${count}`;
  $('#progress-label').textContent = `${percent}% found`;
  $('.progress-track').setAttribute('aria-valuenow', String(percent));
  $('#progress-bar').style.width = `${percent}%`;
}

function setBoardSize() {
  if (!puzzle) return;
  const width = Math.max(220, $('#board-scroll').clientWidth - 20);
  const cellSize = Math.max(18, Math.min(46, Math.floor(width / puzzle.difficulty.size)));
  board.style.setProperty('--size', puzzle.difficulty.size);
  board.style.setProperty('--cell-size', `${cellSize}px`);
}

function renderWordList() {
  const list = $('#word-list');
  list.replaceChildren();
  puzzle.words.forEach((word) => {
    const item = document.createElement('li');
    item.className = foundWords.has(word) ? 'found' : '';
    item.dataset.word = word;
    const marker = document.createElement('span');
    marker.className = 'word-marker';
    marker.textContent = foundWords.has(word) ? '✓' : '·';
    const label = document.createElement('span');
    label.textContent = word;
    item.append(marker, label);
    list.append(item);
  });
}

function cellKey(row, column) {
  return `${row}:${column}`;
}

function renderBoard() {
  if (!puzzle) return;
  setBoardSize();
  board.replaceChildren();
  const foundCells = new Set([...foundPaths.values()].flat().map(({ row, column }) => cellKey(row, column)));
  const currentCells = new Set(selection.map(({ row, column }) => cellKey(row, column)));
  puzzle.grid.forEach((row, rowIndex) => row.forEach((letter, columnIndex) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'letter-cell';
    cell.dataset.row = String(rowIndex);
    cell.dataset.column = String(columnIndex);
    cell.textContent = letter;
    cell.setAttribute('role', 'gridcell');
    cell.setAttribute('aria-label', `Row ${rowIndex + 1}, column ${columnIndex + 1}, ${letter}`);
    if (foundCells.has(cellKey(rowIndex, columnIndex))) cell.classList.add('found-cell');
    if (currentCells.has(cellKey(rowIndex, columnIndex))) cell.classList.add('selected-cell');
    if (hintCell && hintCell.row === rowIndex && hintCell.column === columnIndex) cell.classList.add('hint-cell');
    cell.disabled = paused;
    board.append(cell);
  }));
}

function updateSelection(end) {
  const path = selectionPath(drag.start, end, puzzle.difficulty.size);
  if (!path.length) return;
  drag.end = end;
  selection = path;
  hintCell = null;
  renderBoard();
}

function finishSelection() {
  if (!drag) return;
  const word = matchSelection(selection, puzzle.grid, puzzle.words, foundWords);
  if (word) {
    foundWords.add(word);
    foundPaths.set(word, [...selection]);
    $('#status-message').textContent = `Nice find! ${word} is yours.`;
    $('#status-message').classList.add('success-message');
    renderWordList();
    updateStats();
    if (foundWords.size === puzzle.words.length) finishGame();
  } else if (selection.length > 1) {
    $('#status-message').textContent = 'Not a target word this time. Try another line!';
    $('#status-message').classList.remove('success-message');
  }
  drag = null;
  selection = [];
  renderBoard();
}

function startTimer() {
  window.clearInterval(timerHandle);
  timerHandle = window.setInterval(() => {
    if (paused || !puzzle || gameScreen.hidden || !completion.hidden) return;
    elapsed += 1;
    $('#timer').textContent = formatTime(elapsed);
  }, 1000);
}

function startGame(newPuzzle = true) {
  const selectedDifficulty = difficulty;
  if (!categoryId) return;
  try {
    const candidate = newPuzzle ? generatePuzzle(categoryId, selectedDifficulty) : puzzle;
    if (!candidate || !validatePuzzle(candidate)) throw new Error('Puzzle validation failed.');
    puzzle = candidate;
  } catch (error) {
    const message = error.message || 'Unable to create a puzzle. Please try again.';
    if (setupScreen.hidden) $('#status-message').textContent = message;
    else $('#setup-message').textContent = message;
    return;
  }
  foundWords = new Set();
  foundPaths = new Map();
  elapsed = 0;
  paused = false;
  selection = [];
  drag = null;
  hintCell = null;
  $('#timer').textContent = '00:00';
  $('#puzzle-title').textContent = categoryName(categoryId);
  $('#puzzle-info').textContent = `${difficulty.label} · ${difficulty.size}×${difficulty.size} · ${difficulty.count} words`;
  $('#status-message').textContent = 'Happy hunting!';
  $('#status-message').classList.remove('success-message');
  $('#pause').disabled = false;
  $('#pause').textContent = 'Pause';
  $('#paused').hidden = true;
  setupScreen.hidden = true;
  gameScreen.hidden = false;
  completion.hidden = true;
  renderWordList();
  updateStats();
  renderBoard();
  startTimer();
}

function finishGame() {
  window.clearInterval(timerHandle);
  const savedTimes = safeRead(KEYS.bestTimes, {});
  const bestTimes = savedTimes && typeof savedTimes === 'object' && !Array.isArray(savedTimes) ? savedTimes : {};
  const key = `${difficulty.id}:${categoryId}`;
  const previous = bestTimes[key];
  const isBest = previous === undefined || elapsed < previous;
  if (isBest) {
    bestTimes[key] = elapsed;
    safeWrite(KEYS.bestTimes, bestTimes);
  }
  $('#completion-title').textContent = `All ${puzzle.words.length} words found!`;
  $('#completion-summary').textContent = `${categoryName(categoryId)} · ${difficulty.label} · Completed in ${formatTime(elapsed)}.`;
  $('#best-time').textContent = isBest ? 'New personal best!' : `Best time: ${formatTime(previous)}.`;
  completion.hidden = false;
}

function showCategories() {
  window.clearInterval(timerHandle);
  completion.hidden = true;
  gameScreen.hidden = true;
  setupScreen.hidden = false;
  $('#setup-message').textContent = categoryId ? `${categoryName(categoryId)} selected · ${difficulty.label} · ${difficulty.count} words` : 'Choose a category to start playing.';
  renderCategories();
}

$('#difficulty').addEventListener('change', (event) => {
  difficulty = DIFFICULTIES.find((item) => item.id === event.target.value) || DIFFICULTIES[2];
  savePreferences();
  if (categoryId) $('#setup-message').textContent = `${categoryName(categoryId)} selected · ${difficulty.label} · ${difficulty.count} words`;
  $('#counter').textContent = `0 / ${difficulty.count}`;
});
$('#start').addEventListener('click', () => startGame(true));
$('#new-game').addEventListener('click', () => startGame(true));
$('#restart').addEventListener('click', () => startGame(false));
$('#change-category').addEventListener('click', showCategories);
$('#completion-categories').addEventListener('click', showCategories);
$('#completion-next').addEventListener('click', () => startGame(true));
$('#pause').addEventListener('click', () => {
  if (!puzzle || paused) return;
  paused = true;
  drag = null;
  selection = [];
  $('#paused').hidden = false;
  $('#pause').disabled = true;
  renderBoard();
});
$('#resume').addEventListener('click', () => {
  paused = false;
  $('#paused').hidden = true;
  $('#pause').disabled = false;
  renderBoard();
});
$('#hint').addEventListener('click', () => {
  if (!puzzle || paused) return;
  const nextWord = puzzle.words.find((word) => !foundWords.has(word));
  if (!nextWord) return;
  hintCell = puzzle.placements.get(nextWord).cells[0];
  $('#status-message').textContent = `Hint: ${nextWord.length}-letter word starts at the glowing tile.`;
  $('#status-message').classList.remove('success-message');
  renderBoard();
});

function cellAtPoint(x, y) {
  const target = document.elementFromPoint(x, y)?.closest('.letter-cell');
  return target && board.contains(target)
    ? { row: Number(target.dataset.row), column: Number(target.dataset.column) }
    : null;
}

board.addEventListener('pointerdown', (event) => {
  const cell = event.target.closest('.letter-cell');
  if (!cell || paused || event.button !== 0) return;
  event.preventDefault();
  drag = {
    id: event.pointerId,
    start: { row: Number(cell.dataset.row), column: Number(cell.dataset.column) },
    end: { row: Number(cell.dataset.row), column: Number(cell.dataset.column) },
  };
  selection = [drag.start];
  hintCell = null;
  $('#status-message').classList.remove('success-message');
  renderBoard();
});
window.addEventListener('pointermove', (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  const cell = cellAtPoint(event.clientX, event.clientY);
  if (cell) updateSelection(cell);
});
window.addEventListener('pointerup', (event) => {
  if (drag && drag.id === event.pointerId) finishSelection();
});
window.addEventListener('pointercancel', () => {
  if (!drag) return;
  drag = null;
  selection = [];
  renderBoard();
});
window.addEventListener('resize', () => { if (!gameScreen.hidden) setBoardSize(); });

renderCategories();
$('#counter').textContent = `0 / ${difficulty.count}`;
