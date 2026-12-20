import { DIFFICULTIES, GRID_SIZES, countSolutions, findConflicts, isSolved, isValidGrid } from './logic.js';
import './style.css';

const STORAGE = {
  progress: 'playbox.sudoku.v1.progress',
  preferences: 'playbox.sudoku.v1.preferences',
  bestTimes: 'playbox.sudoku.v1.best-times',
};
const $ = (selector) => document.querySelector(selector);
const boardElement = $('#board');
const sizeSelect = $('#grid-size');
const difficultySelect = $('#difficulty');
const numberPad = $('#number-pad');
const timerElement = $('#timer');
const mistakesElement = $('#mistakes');
const saveStatus = $('#save-status');
let worker = null;
let generationToken = 0;
let timerHandle = 0;
let game = null;
let preferences = { autoMistakes: true };

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    return false;
  }
  return true;
}

function readJson(key, fallback) {
  try {
    const value = readStorage(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function cloneSnapshot(source = game) {
  return {
    values: source.values.map((row) => [...row]),
    notes: source.notes.map((row) => row.map((set) => [...set])),
    mistakes: source.mistakes,
  };
}

function applySnapshot(snapshot) {
  game.values = snapshot.values.map((row) => [...row]);
  game.notes = snapshot.notes.map((row) => row.map((set) => [...set]));
  game.mistakes = snapshot.mistakes;
}

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function hasProgress() {
  return game && (game.mistakes > 0
    || game.values.some((row, r) => row.some((value, c) => value !== game.puzzle[r][c]))
    || game.notes.some((row) => row.some((notes) => notes.length > 0)));
}

function saveProgress() {
  if (!game) return;
  const saved = writeStorage(STORAGE.progress, JSON.stringify({
    size: game.size,
    difficulty: game.difficulty,
    puzzle: game.puzzle,
    solution: game.solution,
    values: game.values,
    notes: game.notes,
    seconds: game.seconds,
    mistakes: game.mistakes,
  }));
  saveStatus.textContent = saved ? 'Progress saved' : 'Save unavailable';
}

function restoreProgress() {
  const saved = readJson(STORAGE.progress, null);
  if (!saved || !GRID_SIZES[saved.size] || !DIFFICULTIES.includes(saved.difficulty)) return false;
  const { size, puzzle, solution, values, notes } = saved;
  const correctShape = (grid) => Array.isArray(grid) && grid.length === size
    && grid.every((row) => Array.isArray(row) && row.length === size);
  if (!correctShape(puzzle) || !correctShape(solution) || !correctShape(values)
    || !Array.isArray(notes) || notes.length !== size
    || notes.some((row) => !Array.isArray(row) || row.length !== size)) return false;
  if (!isValidGrid(solution, size) || !isValidGrid(puzzle, size)
    || solution.some((row) => row.some((value) => !value))
    || solution.some((row, r) => row.some((value, c) => puzzle[r][c] && puzzle[r][c] !== value))
    || countSolutions(puzzle, size, 2) !== 1) return false;
  if (values.some((row, r) => row.some((value, c) => value && !GRID_SIZES[size].symbols.includes(value)
    || puzzle[r][c] && value !== puzzle[r][c]))) return false;

  game = {
    size,
    difficulty: saved.difficulty,
    puzzle: puzzle.map((row) => [...row]),
    solution: solution.map((row) => [...row]),
    values: values.map((row) => [...row]),
    notes: notes.map((row) => row.map((cell) => Array.isArray(cell)
      ? [...new Set(cell.filter((symbol) => GRID_SIZES[size].symbols.includes(symbol)))] : [])),
    seconds: Number.isInteger(saved.seconds) && saved.seconds >= 0 ? saved.seconds : 0,
    mistakes: Number.isInteger(saved.mistakes) && saved.mistakes >= 0 ? saved.mistakes : 0,
    paused: false,
    finished: false,
    selected: null,
    notesMode: false,
    undo: [],
    redo: [],
  };
  sizeSelect.value = String(size);
  difficultySelect.value = game.difficulty;
  return true;
}

function renderNumberPad() {
  const symbols = [...GRID_SIZES[game.size].symbols];
  numberPad.dataset.size = String(game.size);
  numberPad.style.setProperty('--pad-cols', String(game.size <= 9 ? 3 : 5));
  numberPad.innerHTML = symbols.map((symbol) =>
    `<button class="number-button" type="button" data-value="${symbol}" aria-label="Enter ${symbol}">${symbol}</button>`).join('');
}

function relatedCells(row, col) {
  const config = GRID_SIZES[game.size];
  return (otherRow, otherCol) => otherRow === row || otherCol === col
    || Math.floor(otherRow / config.boxRows) === Math.floor(row / config.boxRows)
      && Math.floor(otherCol / config.boxCols) === Math.floor(col / config.boxCols);
}

function cellMarkup(row, col, conflicts) {
  const size = game.size;
  const config = GRID_SIZES[size];
  const index = row * size + col;
  const value = game.values[row][col];
  const selected = game.selected?.[0] === row && game.selected?.[1] === col;
  const related = game.selected && relatedCells(...game.selected)(row, col);
  const matching = value && game.selected && game.values[game.selected[0]][game.selected[1]] === value;
  const wrong = value && game.puzzle[row][col] === '' && value !== game.solution[row][col] && preferences.autoMistakes;
  const classes = [
    'sudoku-cell',
    game.puzzle[row][col] ? 'clue' : value ? 'entry' : '',
    related ? 'related' : '',
    matching ? 'matching' : '',
    conflicts.has(index) || wrong ? 'conflict' : '',
    selected ? 'selected' : '',
    (col + 1) % config.boxCols === 0 && col + 1 < size ? 'box-right' : '',
    (row + 1) % config.boxRows === 0 && row + 1 < size ? 'box-bottom' : '',
  ].filter(Boolean).join(' ');
  const notes = game.notes[row][col];
  const content = value || (notes.length
    ? `<span class="candidates">${[...config.symbols].map((symbol) => `<span>${notes.includes(symbol) ? symbol : ''}</span>`).join('')}</span>`
    : '');
  const label = `${value || 'Empty'}${game.puzzle[row][col] ? ', original clue' : ''}${selected ? ', selected' : ''}`;
  return `<button type="button" class="${classes}" role="gridcell" data-cell="${index}" aria-label="Row ${row + 1}, column ${col + 1}: ${label}" aria-selected="${Boolean(selected)}">${content}</button>`;
}

function updateControls() {
  if (!game) {
    ['undo', 'redo', 'erase', 'hint', 'pause', 'notes'].forEach((id) => { $(`#${id}`).disabled = true; });
  } else {
    $('#undo').disabled = Boolean(worker) || !game.undo.length || game.paused || game.finished;
    $('#redo').disabled = Boolean(worker) || !game.redo.length || game.paused || game.finished;
    $('#erase').disabled = Boolean(worker) || game.paused || game.finished || !game.selected;
    $('#hint').disabled = Boolean(worker) || game.paused || game.finished;
    $('#pause').disabled = Boolean(worker) || game.finished;
    $('#pause').textContent = game.paused ? 'Resume' : 'Pause';
    $('#notes').disabled = Boolean(worker) || game.paused || game.finished;
    $('#notes').textContent = game.notesMode ? '✎ Notes on' : '✎ Notes off';
    $('#notes').setAttribute('aria-pressed', String(game.notesMode));
  }
  numberPad.querySelectorAll('[data-value]').forEach((button) => {
    button.disabled = !game || Boolean(worker) || game.paused || game.finished || !game.selected
      || Boolean(game.puzzle[game.selected[0]][game.selected[1]])
      || game.notesMode && Boolean(game.values[game.selected[0]][game.selected[1]]);
    button.classList.toggle('active', game?.selected
      && game.values[game.selected[0]][game.selected[1]] === button.dataset.value);
  });
  sizeSelect.disabled = Boolean(worker);
  difficultySelect.disabled = Boolean(worker);
  $('#new-game').disabled = Boolean(worker);
  $('#restart').disabled = Boolean(worker);
}

function render() {
  const conflicts = findConflicts(game.values, game.size);
  boardElement.style.setProperty('--size', String(game.size));
  boardElement.dataset.size = String(game.size);
  boardElement.innerHTML = Array.from({ length: game.size }, (_, row) =>
    Array.from({ length: game.size }, (_unused, col) => cellMarkup(row, col, conflicts)).join('')).join('');
  timerElement.textContent = formatTime(game.seconds);
  mistakesElement.textContent = String(game.mistakes);
  $('#completion').hidden = !game.finished;
  $('#pause-screen').hidden = !game.paused;
  updateControls();
  saveProgress();
}

function makeHistoryEntry() {
  game.undo.push(cloneSnapshot());
  if (game.undo.length > 100) game.undo.shift();
  game.redo = [];
}

function finishIfSolved() {
  if (!isSolved(game.values, game.solution)) return false;
  game.finished = true;
  game.paused = false;
  window.clearInterval(timerHandle);
  const bestTimes = readJson(STORAGE.bestTimes, {});
  const key = `${game.size}-${game.difficulty}`;
  const previous = bestTimes[key];
  const best = Number.isInteger(previous) && previous > 0 ? Math.min(previous, game.seconds) : game.seconds;
  bestTimes[key] = best;
  writeStorage(STORAGE.bestTimes, JSON.stringify(bestTimes));
  $('#completion-summary').textContent = `${formatTime(game.seconds)} · ${game.size}×${game.size} · ${game.difficulty} · ${game.mistakes} ${game.mistakes === 1 ? 'mistake' : 'mistakes'}`;
  $('#best-time').textContent = best === game.seconds && previous !== best
    ? 'New personal best!' : `Best time: ${formatTime(best)}`;
  saveProgress();
  render();
  return true;
}

function enterValue(value) {
  if (!game || game.paused || game.finished || !game.selected) return;
  const [row, col] = game.selected;
  if (game.puzzle[row][col]) return;
  if (!GRID_SIZES[game.size].symbols.includes(value)) return;
  if (game.notesMode) {
    if (game.values[row][col]) return;
    makeHistoryEntry();
    const notes = new Set(game.notes[row][col]);
    notes.has(value) ? notes.delete(value) : notes.add(value);
    game.notes[row][col] = [...notes];
    render();
    return;
  }
  if (game.values[row][col] === value) return;
  makeHistoryEntry();
  game.values[row][col] = value;
  game.notes[row][col] = [];
  if (value !== game.solution[row][col]) game.mistakes += 1;
  if (!finishIfSolved()) render();
}

function eraseSelected() {
  if (!game || game.paused || game.finished || !game.selected) return;
  const [row, col] = game.selected;
  if (game.puzzle[row][col]) return;
  if (!game.values[row][col] && !game.notes[row][col].length) return;
  makeHistoryEntry();
  game.values[row][col] = '';
  game.notes[row][col] = [];
  render();
}

function undo() {
  if (!game.undo.length || game.paused || game.finished) return;
  game.redo.push(cloneSnapshot());
  applySnapshot(game.undo.pop());
  render();
}

function redo() {
  if (!game.redo.length || game.paused || game.finished) return;
  game.undo.push(cloneSnapshot());
  applySnapshot(game.redo.pop());
  render();
}

function giveHint() {
  if (!game || game.paused || game.finished) return;
  let cell = game.selected;
  if (!cell || game.values[cell[0]][cell[1]]) {
    cell = null;
    for (let row = 0; row < game.size && !cell; row += 1) {
      for (let col = 0; col < game.size; col += 1) {
        if (!game.puzzle[row][col] && game.values[row][col] !== game.solution[row][col]) {
          cell = [row, col];
          break;
        }
      }
    }
  }
  if (!cell || game.puzzle[cell[0]][cell[1]]) return;
  game.selected = cell;
  if (game.values[cell[0]][cell[1]] !== game.solution[cell[0]][cell[1]]) {
    makeHistoryEntry();
    game.values[cell[0]][cell[1]] = game.solution[cell[0]][cell[1]];
    game.notes[cell[0]][cell[1]] = [];
  }
  if (!finishIfSolved()) render();
}

function restart() {
  if (!game || worker) return;
  game.values = game.puzzle.map((row) => [...row]);
  game.notes = Array.from({ length: game.size }, () => Array.from({ length: game.size }, () => []));
  game.seconds = 0;
  game.mistakes = 0;
  game.paused = false;
  game.finished = false;
  game.selected = null;
  game.undo = [];
  game.redo = [];
  resetTimer();
  render();
}

function resetTimer() {
  window.clearInterval(timerHandle);
  timerHandle = window.setInterval(() => {
    if (!game.paused && !game.finished) {
      game.seconds += 1;
      timerElement.textContent = formatTime(game.seconds);
      saveProgress();
    }
  }, 1000);
}

function createGame(result) {
  const { size, difficulty, puzzle, solution } = result;
  game = {
    size,
    difficulty,
    puzzle: puzzle.map((row) => [...row]),
    solution: solution.map((row) => [...row]),
    values: puzzle.map((row) => [...row]),
    notes: Array.from({ length: size }, () => Array.from({ length: size }, () => [])),
    seconds: 0,
    mistakes: 0,
    paused: false,
    finished: false,
    selected: null,
    notesMode: false,
    undo: [],
    redo: [],
  };
  renderNumberPad();
  resetTimer();
  render();
}

function requestNewGame(size = Number(sizeSelect.value), difficulty = difficultySelect.value, force = false) {
  if (worker) return;
  if (!force && hasProgress() && !window.confirm('Start a new puzzle? Your current progress will be replaced.')) {
    sizeSelect.value = String(game.size);
    difficultySelect.value = game.difficulty;
    return;
  }
  generationToken += 1;
  const token = generationToken;
  saveStatus.textContent = 'Creating a unique puzzle…';
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (token !== generationToken) return;
    worker.terminate();
    worker = null;
    updateControls();
    if (data.error) {
      saveStatus.textContent = `Puzzle generation failed: ${data.error}`;
      return;
    }
    createGame(data.puzzle);
  };
  worker.onerror = (event) => {
    worker?.terminate();
    worker = null;
    updateControls();
    saveStatus.textContent = `Puzzle generation failed: ${event.message || 'worker error'}`;
  };
  updateControls();
  worker.postMessage({ size, difficulty });
}

$('#arcade-link').href = `${import.meta.env.BASE_URL}#games`;

function moveSelection(rowDelta, colDelta) {
  if (!game) return;
  const [row, col] = game.selected || [0, 0];
  const nextRow = Math.max(0, Math.min(game.size - 1, row + rowDelta));
  const nextCol = Math.max(0, Math.min(game.size - 1, col + colDelta));
  game.selected = [nextRow, nextCol];
  render();
  boardElement.querySelector(`[data-cell="${nextRow * game.size + nextCol}"]`)?.focus();
}

boardElement.addEventListener('click', (event) => {
  const cell = event.target.closest('[data-cell]');
  if (!cell || worker || game.paused || game.finished) return;
  const index = Number(cell.dataset.cell);
  game.selected = [Math.floor(index / game.size), index % game.size];
  render();
  boardElement.querySelector(`[data-cell="${index}"]`)?.focus();
});
numberPad.addEventListener('click', (event) => {
  const button = event.target.closest('[data-value]');
  if (button) enterValue(button.dataset.value);
});
$('#new-game').addEventListener('click', () => requestNewGame());
$('#completion-new-game').addEventListener('click', () => requestNewGame(game.size, game.difficulty, true));
$('#restart').addEventListener('click', restart);
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
$('#erase').addEventListener('click', eraseSelected);
$('#hint').addEventListener('click', giveHint);
$('#notes').addEventListener('click', () => {
  game.notesMode = !game.notesMode;
  render();
});
$('#pause').addEventListener('click', () => {
  game.paused = !game.paused;
  render();
});
$('#resume').addEventListener('click', () => {
  game.paused = false;
  render();
});
$('#auto-mistakes').addEventListener('change', (event) => {
  preferences.autoMistakes = event.target.checked;
  writeStorage(STORAGE.preferences, JSON.stringify(preferences));
  render();
});
sizeSelect.addEventListener('change', () => requestNewGame(Number(sizeSelect.value), difficultySelect.value));
difficultySelect.addEventListener('change', () => requestNewGame(game.size, difficultySelect.value));

document.addEventListener('keydown', (event) => {
  if (!game || worker || game.paused || game.finished || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
  const direction = {
    ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
  }[event.key];
  if (direction) {
    event.preventDefault();
    moveSelection(...direction);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    event.shiftKey ? redo() : undo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault();
    redo();
    return;
  }
  if (event.key.toLowerCase() === 'n') {
    game.notesMode = !game.notesMode;
    render();
    return;
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault();
    eraseSelected();
    return;
  }
  const value = event.key.toUpperCase();
  if (GRID_SIZES[game.size].symbols.includes(value)) enterValue(value);
});

const savedPreferences = readJson(STORAGE.preferences, {});
preferences.autoMistakes = savedPreferences.autoMistakes !== false;
$('#auto-mistakes').checked = preferences.autoMistakes;
if (restoreProgress()) {
  renderNumberPad();
  resetTimer();
  if (isSolved(game.values, game.solution)) finishIfSolved();
  else render();
} else {
  removeStorage(STORAGE.progress);
  requestNewGame(9, 'Medium', true);
}
