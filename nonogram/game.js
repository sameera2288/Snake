import { CATEGORIES, DIFFICULTIES, PUZZLES, getComplexity, getPuzzle, isSolved, validatePuzzle } from './logic.js';
import './style.css';

const KEYS = {
  preferences: 'playbox.nonogram.preferences.v1',
  completed: 'playbox.nonogram.completed.v1',
  best: 'playbox.nonogram.best-times.v1',
  progress: 'playbox.nonogram.progress.v1',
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
const galleryScreen = $('#gallery-screen');
const gameScreen = $('#game-screen');
const gallery = $('#puzzle-gallery');
const board = $('#board');
const completion = $('#completion');
const preferences = safeRead(KEYS.preferences, {});
let category = 'All';
let selectedId = '';
let activePuzzle = null;
let difficulty = DIFFICULTIES.find((item) => item.id === preferences.difficulty) || DIFFICULTIES[2];
let entries = [];
let mode = preferences.mode === 'empty' ? 'empty' : 'fill';
let highlightMistakes = preferences.highlightMistakes !== false;
let paused = false;
let timerHandle = 0;
let elapsed = 0;
let mistakes = 0;
let dragMode = null;
let history = [];
let historyIndex = -1;

$('#arcade-link').href = `${import.meta.env.BASE_URL}#games`;
$('#arcade-link').target = '_top';
$('#difficulty').value = difficulty.id;
$('#highlight-mistakes').checked = highlightMistakes;
$('#highlight-mistakes').addEventListener('change', (event) => {
  highlightMistakes = event.target.checked;
  savePreferences();
  renderBoard();
});

function savePreferences() {
  safeWrite(KEYS.preferences, {
    difficulty: difficulty.id,
    category,
    mode,
    highlightMistakes,
  });
}

function renderCategories() {
  const nav = $('#categories');
  nav.replaceChildren();
  ['All', ...CATEGORIES].forEach((item) => {
    const button = document.createElement('button');
    button.className = `category-chip${item === category ? ' active' : ''}`;
    button.type = 'button';
    button.textContent = item;
    button.setAttribute('aria-pressed', String(item === category));
    button.addEventListener('click', () => {
      category = item;
      savePreferences();
      renderCategories();
      renderGallery();
    });
    nav.append(button);
  });
}

function renderGallery() {
  gallery.replaceChildren();
  const completed = safeRead(KEYS.completed, []);
  const matching = PUZZLES.filter((puzzle) => category === 'All' || puzzle.category === category);
  matching.forEach((puzzle) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `puzzle-card${puzzle.id === selectedId ? ' selected' : ''}`;
    card.setAttribute('aria-pressed', String(puzzle.id === selectedId));
    const badge = document.createElement('span');
    badge.className = 'card-art';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = puzzle.category === 'Animals' ? '🐾' : puzzle.category === 'Food' ? '🍓'
      : puzzle.category === 'Nature' ? '🌼' : puzzle.category === 'Fantasy' ? '✨'
        : puzzle.category === 'Cute Characters' ? '👻' : puzzle.category === 'Everyday Objects' ? '☕'
          : puzzle.category === 'Space' ? '🚀' : '🌲';
    const title = document.createElement('strong');
    title.textContent = puzzle.title;
    const meta = document.createElement('small');
    meta.textContent = `${puzzle.category} · ${difficulty.size}×${difficulty.size}${completed.includes(puzzle.id) ? ' · ✓ Solved' : ''}`;
    const selectedMark = document.createElement('span');
    selectedMark.className = 'card-check';
    selectedMark.textContent = '✓';
    card.append(badge, title, meta, selectedMark);
    card.addEventListener('click', () => {
      selectedId = puzzle.id;
      $('#selection-label').textContent = `${puzzle.title} · ${puzzle.category}`;
      $('#start').disabled = false;
      gallery.querySelectorAll('.puzzle-card').forEach((item) => {
        const selected = item === card;
        item.classList.toggle('selected', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
    });
    gallery.append(card);
  });
}

$('#difficulty').addEventListener('change', (event) => {
  difficulty = DIFFICULTIES.find((item) => item.id === event.target.value) || DIFFICULTIES[2];
  savePreferences();
  selectedId = '';
  $('#selection-label').textContent = 'Choose a picture to begin.';
  $('#start').disabled = true;
  renderGallery();
});

function cloneEntries(source) {
  return source.map((row) => [...row]);
}

function setHistory() {
  history = [cloneEntries(entries)];
  historyIndex = 0;
  updateHistoryButtons();
}

function updateHistoryButtons() {
  $('#undo').disabled = historyIndex <= 0 || paused;
  $('#redo').disabled = historyIndex >= history.length - 1 || paused;
}

function serializeProgress() {
  if (!activePuzzle) return;
  safeWrite(KEYS.progress, {
    id: activePuzzle.id,
    difficulty: difficulty.id,
    entries,
    elapsed,
    mistakes,
  });
}

function setStats() {
  $('#timer').textContent = formatTime(elapsed);
  $('#mistakes').textContent = String(mistakes);
  const total = difficulty.size * difficulty.size;
  const correct = entries.flat().filter((entry, index) => {
    const row = Math.floor(index / difficulty.size);
    const column = index % difficulty.size;
    return entry !== 0 && ((entry === 1) === activePuzzle.solution[row][column]);
  }).length;
  $('#progress').textContent = `${Math.floor(correct / total * 100)}%`;
}

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function updateBoardSize() {
  const available = Math.min(window.innerWidth - 68, board.parentElement.clientWidth - 54, 1100);
  const cellSize = Math.max(18, Math.min(46, (available - 62) / difficulty.size));
  board.style.setProperty('--cell-size', `${cellSize}px`);
  board.style.setProperty('--size', difficulty.size);
  board.style.setProperty('--clue-rows', Math.max(...activePuzzle.clues.columns.map((clue) => clue.length)));
  board.style.setProperty('--clue-columns', Math.max(...activePuzzle.clues.rows.map((clue) => clue.length)));
}

function renderBoard() {
  if (!activePuzzle) return;
  updateBoardSize();
  board.replaceChildren();
  const size = difficulty.size;
  const clueCorner = document.createElement('div');
  clueCorner.className = 'clue-corner';
  clueCorner.setAttribute('aria-hidden', 'true');
  board.append(clueCorner);

  activePuzzle.clues.columns.forEach((clue, column) => {
    const element = document.createElement('div');
    element.className = 'column-clue';
    element.dataset.column = String(column);
    clue.forEach((number) => {
      const part = document.createElement('span');
      part.textContent = String(number);
      element.append(part);
    });
    board.append(element);
  });

  activePuzzle.clues.rows.forEach((clue, row) => {
    const rowClue = document.createElement('div');
    rowClue.className = 'row-clue';
    rowClue.dataset.row = String(row);
    clue.forEach((number) => {
      const part = document.createElement('span');
      part.textContent = String(number);
      rowClue.append(part);
    });
    board.append(rowClue);
    for (let column = 0; column < size; column += 1) {
      const value = entries[row][column];
      const wrong = value !== 0 && (value === 1) !== activePuzzle.solution[row][column];
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `cell${value === 1 ? ' filled' : ''}${value === 2 ? ' marked' : ''}${wrong && highlightMistakes ? ' wrong' : ''}`;
      cell.dataset.row = String(row);
      cell.dataset.column = String(column);
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `Row ${row + 1}, column ${column + 1}, ${value === 1 ? 'filled' : value === 2 ? 'marked empty' : 'unknown'}`);
      cell.disabled = paused;
      board.append(cell);
    }
  });

  board.querySelectorAll('.row-clue').forEach((element) => {
    const row = Number(element.dataset.row);
    if (lineIsCorrect(entries[row], activePuzzle.solution[row])) element.classList.add('complete');
  });
  board.querySelectorAll('.column-clue').forEach((element) => {
    const column = Number(element.dataset.column);
    const current = entries.map((row) => row[column]);
    const solution = activePuzzle.solution.map((row) => row[column]);
    if (lineIsCorrect(current, solution)) element.classList.add('complete');
  });
  setStats();
  updateHistoryButtons();
}

function lineIsCorrect(current, solution) {
  return current.every((value, index) => solution[index] ? value === 1 : value !== 1);
}

function paint(row, column, requestedMode) {
  if (paused || !activePuzzle) return;
  const next = requestedMode === 'empty' ? 2 : 1;
  if (entries[row][column] === next) return;
  entries[row][column] = next;
  mistakes += (next === 1) === activePuzzle.solution[row][column] ? 0 : 1;
  history = history.slice(0, historyIndex + 1);
  history.push(cloneEntries(entries));
  historyIndex = history.length - 1;
  renderBoard();
  serializeProgress();
  if (isSolved(entries, activePuzzle.solution)) finishPuzzle();
}

function chooseMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll('[data-mode]').forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  savePreferences();
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => chooseMode(button.dataset.mode));
});

board.addEventListener('contextmenu', (event) => event.preventDefault());
board.addEventListener('pointerdown', (event) => {
  const cell = event.target.closest('.cell');
  if (!cell) return;
  event.preventDefault();
  dragMode = event.button === 2 ? 'empty' : mode;
  paint(Number(cell.dataset.row), Number(cell.dataset.column), dragMode);
});
board.addEventListener('pointerover', (event) => {
  const cell = event.target.closest('.cell');
  if (cell && dragMode && event.buttons) paint(Number(cell.dataset.row), Number(cell.dataset.column), dragMode);
});
window.addEventListener('pointerup', () => { dragMode = null; });
window.addEventListener('resize', () => {
  if (activePuzzle) updateBoardSize();
});

function startTimer() {
  window.clearInterval(timerHandle);
  timerHandle = window.setInterval(() => {
    if (!paused && activePuzzle) {
      elapsed += 1;
      $('#timer').textContent = formatTime(elapsed);
      if (elapsed % 5 === 0) serializeProgress();
    }
  }, 1000);
}

function startPuzzle(id, restore = true) {
  const candidate = getPuzzle(id, difficulty.size);
  if (!candidate || !validatePuzzle(candidate)) {
    $('#status-message').textContent = 'This puzzle data is invalid and cannot be started.';
    return;
  }
  activePuzzle = candidate;
  const saved = restore ? safeRead(KEYS.progress, null) : null;
  const canRestore = saved && saved.id === id && saved.difficulty === difficulty.id
    && Array.isArray(saved.entries) && saved.entries.length === difficulty.size
    && saved.entries.every((row) => Array.isArray(row) && row.length === difficulty.size
      && row.every((cell) => [0, 1, 2].includes(cell)));
  entries = canRestore ? cloneEntries(saved.entries) : Array.from({ length: difficulty.size }, () => Array(difficulty.size).fill(0));
  elapsed = canRestore && Number.isFinite(saved.elapsed) ? saved.elapsed : 0;
  mistakes = canRestore && Number.isFinite(saved.mistakes) ? saved.mistakes : 0;
  paused = false;
  history = [];
  historyIndex = -1;
  setHistory();
  $('#puzzle-title').textContent = candidate.title;
  $('#puzzle-info').textContent = `${candidate.category} · ${difficulty.label} ${difficulty.size}×${difficulty.size} · Challenge ${getComplexity(candidate.clues, difficulty.size)}`;
  $('#paused').hidden = true;
  $('#pause').textContent = 'Pause';
  $('#status-message').textContent = 'Use the clues to uncover the picture.';
  galleryScreen.hidden = true;
  gameScreen.hidden = false;
  completion.hidden = true;
  renderBoard();
  startTimer();
}

function finishPuzzle() {
  window.clearInterval(timerHandle);
  const best = safeRead(KEYS.best, {});
  const previousBest = best[activePuzzle.id];
  const isNewBest = previousBest === undefined || elapsed < previousBest;
  if (isNewBest) {
    best[activePuzzle.id] = elapsed;
    safeWrite(KEYS.best, best);
  }
  const completed = safeRead(KEYS.completed, []);
  if (!completed.includes(activePuzzle.id)) safeWrite(KEYS.completed, [...completed, activePuzzle.id]);
  safeWrite(KEYS.progress, null);
  $('#completion-title').textContent = activePuzzle.title;
  $('#completion-summary').textContent = `${activePuzzle.category} · Solved in ${formatTime(elapsed)} with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.`;
  $('#best-time').textContent = isNewBest ? 'New personal best!' : `Best time: ${formatTime(previousBest)}.`;
  const reveal = $('#reveal-art');
  reveal.replaceChildren();
  reveal.style.setProperty('--size', difficulty.size);
  activePuzzle.solution.forEach((row) => row.forEach((filled) => {
    const pixel = document.createElement('span');
    if (filled) pixel.className = 'pixel-on';
    reveal.append(pixel);
  }));
  completion.hidden = false;
}

$('#start').addEventListener('click', () => startPuzzle(selectedId));
$('#undo').addEventListener('click', () => {
  if (historyIndex <= 0) return;
  historyIndex -= 1;
  entries = cloneEntries(history[historyIndex]);
  renderBoard();
  serializeProgress();
});
$('#redo').addEventListener('click', () => {
  if (historyIndex >= history.length - 1) return;
  historyIndex += 1;
  entries = cloneEntries(history[historyIndex]);
  renderBoard();
  serializeProgress();
});
$('#hint').addEventListener('click', () => {
  const unknown = [];
  entries.forEach((row, r) => row.forEach((value, c) => {
    if (value === 0 || ((value === 1) !== activePuzzle.solution[r][c])) unknown.push([r, c]);
  }));
  if (!unknown.length) return;
  const [row, column] = unknown[0];
  entries[row][column] = activePuzzle.solution[row][column] ? 1 : 2;
  history = history.slice(0, historyIndex + 1);
  history.push(cloneEntries(entries));
  historyIndex = history.length - 1;
  $('#status-message').textContent = 'A correct square revealed. Keep going!';
  renderBoard();
  serializeProgress();
  if (isSolved(entries, activePuzzle.solution)) finishPuzzle();
});
$('#pause').addEventListener('click', () => {
  paused = true;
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
$('#restart').addEventListener('click', () => startPuzzle(activePuzzle.id, false));
$('#new-puzzle').addEventListener('click', () => {
  window.clearInterval(timerHandle);
  serializeProgress();
  gameScreen.hidden = true;
  galleryScreen.hidden = false;
  completion.hidden = true;
  selectedId = '';
  $('#start').disabled = true;
  $('#selection-label').textContent = 'Choose a picture to begin.';
  renderGallery();
});
function returnToGallery() {
  completion.hidden = true;
  gameScreen.hidden = true;
  galleryScreen.hidden = false;
  selectedId = '';
  $('#start').disabled = true;
  $('#selection-label').textContent = 'Choose a picture to begin.';
  renderGallery();
}
$('#completion-gallery').addEventListener('click', returnToGallery);
$('#completion-next').addEventListener('click', returnToGallery);

const savedPreferences = safeRead(KEYS.preferences, {});
if (CATEGORIES.includes(savedPreferences.category)) category = savedPreferences.category;
renderCategories();
renderGallery();

const savedProgress = safeRead(KEYS.progress, null);
if (savedProgress && DIFFICULTIES.some((item) => item.id === savedProgress.difficulty)
  && PUZZLES.some((puzzle) => puzzle.id === savedProgress.id)) {
  difficulty = DIFFICULTIES.find((item) => item.id === savedProgress.difficulty);
  $('#difficulty').value = difficulty.id;
  startPuzzle(savedProgress.id);
}
