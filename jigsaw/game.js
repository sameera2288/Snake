import { createPieces, DIFFICULTIES, formatTime, getGrid, shuffle } from './logic.js';
import { CATEGORIES, IMAGES, readStorage, writeStorage } from './images.js';
import './style.css';

const PREFERENCES_KEY = 'playbox.jigsaw.preferences.v1';
const BEST_TIMES_KEY = 'playbox.jigsaw.best-times.v1';
const preferences = readStorage(PREFERENCES_KEY, {});
const gallery = document.querySelector('#image-gallery');
const categoryFilter = document.querySelector('#category-filter');
const formatFilter = document.querySelector('#format-filter');
const difficultySelect = document.querySelector('#difficulty');
const startButton = document.querySelector('#start-puzzle');
const galleryScreen = document.querySelector('#gallery-screen');
const gameScreen = document.querySelector('#game-screen');
const canvas = document.querySelector('#puzzle-canvas');
const context = canvas.getContext('2d');
const referenceWrap = document.querySelector('#reference-wrap');
const completion = document.querySelector('#completion');
const imageCache = new Map();
let selectedImage = null;
let activeImage = null;
let activeDifficulty = DIFFICULTIES[2];
let state = null;
let drag = null;
let timerHandle = 0;
let startedAt = 0;
let elapsedSeconds = 0;
let moves = 0;

document.querySelector('#arcade-link').href = `${import.meta.env.BASE_URL}#games`;
document.querySelector('#arcade-link').target = '_top';
difficultySelect.value = DIFFICULTIES.some((item) => item.id === preferences.difficulty)
  ? preferences.difficulty
  : 'medium';
categoryFilter.innerHTML += CATEGORIES.map((category) => `<option value="${category}">${category}</option>`).join('');
if (CATEGORIES.includes(preferences.category)) categoryFilter.value = preferences.category;
if (['all', 'square', 'portrait', 'landscape'].includes(preferences.format)) formatFilter.value = preferences.format;

for (const image of IMAGES) {
  const card = document.createElement('button');
  card.className = 'image-card';
  card.type = 'button';
  card.dataset.imageId = image.id;
  card.setAttribute('aria-pressed', 'false');
  card.innerHTML = `<img src="${image.src}" alt="" loading="lazy"><span class="image-card-copy"><strong>${image.title}</strong><small>${image.category}</small></span><span class="image-check" aria-hidden="true">✓</span>`;
  gallery.append(card);
}

function visibleImages() {
  gallery.querySelectorAll('.image-card').forEach((card) => {
    const image = IMAGES.find((item) => item.id === card.dataset.imageId);
    const show = (categoryFilter.value === 'all' || image.category === categoryFilter.value)
      && (formatFilter.value === 'all' || image.format === formatFilter.value);
    card.hidden = !show;
  });
}

function chooseImage(image) {
  selectedImage = image;
  gallery.querySelectorAll('.image-card').forEach((card) => {
    const selected = card.dataset.imageId === image.id;
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#selection-label').textContent = `${image.title} · ${image.format} picture`;
  startButton.disabled = false;
  preferences.image = image.id;
  writeStorage(PREFERENCES_KEY, preferences);
}

function getImage(image) {
  if (!imageCache.has(image.id)) {
    const loaded = new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error(`Unable to load bundled puzzle art: ${image.src}`));
      element.src = image.src;
    });
    imageCache.set(image.id, loaded);
  }
  return imageCache.get(image.id);
}

function setStats() {
  document.querySelector('#timer').textContent = formatTime(elapsedSeconds);
  document.querySelector('#moves').textContent = String(moves);
  const placed = state?.pieces.filter((piece) => piece.placed).length || 0;
  document.querySelector('#progress').textContent = `${placed} / ${state?.pieces.length || activeDifficulty.pieces}`;
}

function setCanvasGeometry() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const availableWidth = Math.max(260, Math.floor(document.querySelector('#workspace-scroll').clientWidth - 8));
  const width = Math.min(760, availableWidth);
  const margin = 12;
  const innerWidth = width - margin * 2;
  const aspect = activeImage.naturalWidth / activeImage.naturalHeight;
  const innerHeight = innerWidth / aspect;
  const boardX = margin;
  const boardY = 54;
  const boardBottom = boardY + innerHeight;
  const trayY = boardBottom + 54;
  const columns = state.columns;
  const rows = state.rows;
  const cellWidth = innerWidth / columns;
  const cellHeight = innerHeight / rows;
  const pad = Math.ceil(Math.min(cellWidth, cellHeight) * 0.3) + 2;
  const slotWidth = cellWidth + pad * 2 + 8;
  const slotHeight = cellHeight + pad * 2 + 8;
  const slotColumns = Math.max(1, Math.floor((width - 16) / slotWidth));
  const slotRows = Math.ceil(state.pieces.length / slotColumns);
  const height = trayY + 36 + slotRows * slotHeight + 10;

  state.layout = { width, height, dpr, margin, innerWidth, innerHeight, boardX, boardY, boardBottom, trayY, cellWidth, cellHeight, pad, slotWidth, slotHeight, slotColumns };
  state.pieces.filter((piece) => piece.placed).forEach((piece) => {
    piece.x = boardX + piece.column * cellWidth;
    piece.y = boardY + piece.row * cellHeight;
  });
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.setAttribute('aria-label', `${state.columns} columns by ${state.rows} rows, ${state.pieces.length} jigsaw pieces`);
  const free = state.pieces.filter((piece) => !piece.placed);
  assignTraySlots(shuffle(free, Math.random));
  render();
}

function assignTraySlots(pieces) {
  const layout = state.layout;
  pieces.forEach((piece, index) => {
    const slot = index;
    const column = slot % layout.slotColumns;
    const row = Math.floor(slot / layout.slotColumns);
    piece.traySlot = slot;
    piece.x = 8 + column * layout.slotWidth + layout.pad + 4;
    piece.y = layout.trayY + 32 + row * layout.slotHeight + layout.pad + 4;
  });
}

function traceEdge(ctx, x1, y1, x2, y2, sign, outwardX, outwardY, minCell) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (!sign) {
    ctx.lineTo(x2, y2);
    return;
  }
  const directionX = (x2 - x1) / length;
  const directionY = (y2 - y1) / length;
  const depth = Math.min(length * 0.17, minCell * 0.25) * sign;
  const point = (fraction, offset) => [
    x1 + directionX * length * fraction + outwardX * offset,
    y1 + directionY * length * fraction + outwardY * offset,
  ];
  const start = point(0.32, 0);
  const neckStart = point(0.4, depth * 0.72);
  const capStart = point(0.46, depth);
  const capEnd = point(0.54, depth);
  const neckEnd = point(0.6, depth * 0.72);
  const end = point(0.68, 0);
  ctx.lineTo(...start);
  ctx.bezierCurveTo(...point(0.35, 0), ...point(0.36, depth * 0.72), ...neckStart);
  ctx.bezierCurveTo(...point(0.42, depth * 1.15), ...point(0.44, depth * 1.1), ...capStart);
  ctx.bezierCurveTo(...point(0.48, depth * 1.2), ...point(0.52, depth * 1.2), ...capEnd);
  ctx.bezierCurveTo(...point(0.56, depth * 1.1), ...point(0.58, depth * 1.15), ...neckEnd);
  ctx.bezierCurveTo(...point(0.64, depth * 0.72), ...point(0.65, 0), ...end);
  ctx.lineTo(x2, y2);
}

function tracePiece(ctx, piece, layout) {
  const { cellWidth: w, cellHeight: h } = layout;
  const minCell = Math.min(w, h);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  traceEdge(ctx, 0, 0, w, 0, piece.top, 0, -1, minCell);
  traceEdge(ctx, w, 0, w, h, piece.right, 1, 0, minCell);
  traceEdge(ctx, w, h, 0, h, piece.bottom, 0, 1, minCell);
  traceEdge(ctx, 0, h, 0, 0, piece.left, -1, 0, minCell);
  ctx.closePath();
}

function drawPiece(piece) {
  const layout = state.layout;
  context.save();
  context.translate(piece.x, piece.y);
  if (piece.snapUntil > performance.now()) {
    const scale = 1 + 0.07 * ((piece.snapUntil - performance.now()) / 220);
    context.translate(layout.cellWidth / 2, layout.cellHeight / 2);
    context.scale(scale, scale);
    context.translate(-layout.cellWidth / 2, -layout.cellHeight / 2);
  }
  tracePiece(context, piece, layout);
  context.save();
  context.clip();
  context.drawImage(
    activeImage,
    -piece.column * layout.cellWidth,
    -piece.row * layout.cellHeight,
    layout.innerWidth,
    layout.innerHeight,
  );
  context.restore();
  context.lineWidth = piece.placed ? 1 : 1.6;
  context.strokeStyle = piece.placed ? '#ffffffb0' : '#fffdf1';
  context.shadowColor = piece.placed ? 'transparent' : '#293c3d55';
  context.shadowBlur = piece.placed ? 0 : 7;
  context.shadowOffsetY = piece.placed ? 0 : 3;
  context.stroke();
  context.restore();
}

function render() {
  if (!state?.layout) return;
  const { width, height, dpr, boardX, boardY, innerWidth, innerHeight, trayY, slotColumns, slotWidth, slotHeight } = state.layout;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#f1f0e9';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#8b9b8d';
  context.font = '700 11px system-ui, sans-serif';
  context.letterSpacing = '1px';
  context.fillText('PUZZLE BOARD', boardX, 20);
  context.fillStyle = '#7b8d82';
  context.font = '12px system-ui, sans-serif';
  context.letterSpacing = '0px';
  context.fillText(`${state.columns} × ${state.rows} · ${state.pieces.length} pieces`, boardX, 39);
  context.save();
  context.shadowColor = '#314b4430';
  context.shadowBlur = 12;
  context.shadowOffsetY = 4;
  context.fillStyle = '#e5e3d8';
  context.fillRect(boardX, boardY, innerWidth, innerHeight);
  context.restore();
  context.strokeStyle = '#ffffffcc';
  context.lineWidth = 2;
  context.strokeRect(boardX, boardY, innerWidth, innerHeight);
  context.beginPath();
  for (let column = 1; column < state.columns; column += 1) {
    const x = boardX + column * state.layout.cellWidth;
    context.moveTo(x, boardY);
    context.lineTo(x, boardY + innerHeight);
  }
  for (let row = 1; row < state.rows; row += 1) {
    const y = boardY + row * state.layout.cellHeight;
    context.moveTo(boardX, y);
    context.lineTo(boardX + innerWidth, y);
  }
  context.strokeStyle = '#7d908522';
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = '#8b9b8d';
  context.font = '700 11px system-ui, sans-serif';
  context.letterSpacing = '1px';
  context.fillText('PIECE TRAY', boardX, trayY + 15);
  context.fillStyle = '#8a958c';
  context.font = '12px system-ui, sans-serif';
  context.letterSpacing = '0px';
  context.fillText('Drag a piece onto its place', boardX, trayY + 31);
  const unplaced = state.pieces.filter((piece) => !piece.placed && piece !== drag?.piece).sort((a, b) => a.z - b.z);
  unplaced.forEach(drawPiece);
  if (drag?.piece) drawPiece(drag.piece);
  const trayWidth = Math.min(width - 16, slotColumns * slotWidth);
  context.strokeStyle = '#d4d7cc';
  context.lineWidth = 1;
  context.setLineDash([5, 5]);
  context.strokeRect(8, trayY + 37, trayWidth, Math.ceil(state.pieces.filter((piece) => !piece.placed).length / slotColumns) * slotHeight + 4);
  context.setLineDash([]);
}

function placeInTray(piece, preferredSlot = piece.traySlot) {
  const freeSlots = new Set(state.pieces.filter((item) => !item.placed && item !== piece).map((item) => item.traySlot));
  const slotCount = Math.ceil(state.pieces.length / state.layout.slotColumns) * state.layout.slotColumns;
  let slot = preferredSlot;
  if (freeSlots.has(slot) || slot < 0 || slot >= slotCount) {
    const candidates = Array.from({ length: slotCount }, (_, index) => index).filter((index) => !freeSlots.has(index));
    const distance = (index) => {
      const x = 8 + (index % state.layout.slotColumns) * state.layout.slotWidth + state.layout.pad + 4;
      const y = state.layout.trayY + 32 + Math.floor(index / state.layout.slotColumns) * state.layout.slotHeight + state.layout.pad + 4;
      return (x - piece.x) ** 2 + (y - piece.y) ** 2;
    };
    slot = candidates.sort((a, b) => distance(a) - distance(b))[0];
  }
  const column = slot % state.layout.slotColumns;
  const row = Math.floor(slot / state.layout.slotColumns);
  piece.traySlot = slot;
  piece.x = 8 + column * state.layout.slotWidth + state.layout.pad + 4;
  piece.y = state.layout.trayY + 32 + row * state.layout.slotHeight + state.layout.pad + 4;
}

function finishPuzzle() {
  clearInterval(timerHandle);
  timerHandle = 0;
  const key = `${selectedImage.id}:${activeDifficulty.id}`;
  const bestTimes = readStorage(BEST_TIMES_KEY, {});
  const previousBest = Number(bestTimes[key]);
  const isBest = !Number.isFinite(previousBest) || elapsedSeconds < previousBest;
  if (isBest) {
    bestTimes[key] = elapsedSeconds;
    writeStorage(BEST_TIMES_KEY, bestTimes);
  }
  document.querySelector('#completion-summary').textContent = `Finished in ${formatTime(elapsedSeconds)} with ${moves} moves.`;
  document.querySelector('#best-time').textContent = isBest
    ? 'A new personal best!'
    : `Your best for this picture: ${formatTime(previousBest)}.`;
  completion.hidden = false;
}

function handleDrop(piece) {
  const { boardX, boardY, cellWidth, cellHeight } = state.layout;
  const column = Math.round((piece.x - boardX) / cellWidth);
  const row = Math.round((piece.y - boardY) / cellHeight);
  const targetX = boardX + piece.column * cellWidth;
  const targetY = boardY + piece.row * cellHeight;
  const nearTarget = Math.abs(piece.x - targetX) <= cellWidth * 0.38
    && Math.abs(piece.y - targetY) <= cellHeight * 0.38;
  const correctCell = column === piece.column && row === piece.row;
  const occupied = state.pieces.some((other) => other !== piece && other.placed
    && other.column === piece.column && other.row === piece.row);

  if (nearTarget && correctCell && !occupied) {
    piece.x = targetX;
    piece.y = targetY;
    piece.placed = true;
    piece.z = Number.MAX_SAFE_INTEGER;
    piece.snapUntil = performance.now() + 220;
    state.placedCount += 1;
    window.requestAnimationFrame(animateSnap);
    if (state.placedCount === state.pieces.length) finishPuzzle();
  } else {
    placeInTray(piece, -1);
  }
  setStats();
  render();
}

function animateSnap() {
  if (!state) return;
  render();
  if (state.pieces.some((piece) => piece.snapUntil > performance.now())) {
    window.requestAnimationFrame(animateSnap);
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (!state || completion.hidden === false) return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * state.layout.width / rect.width;
  const y = (event.clientY - rect.top) * state.layout.height / rect.height;
  const candidates = state.pieces.filter((piece) => !piece.placed
    && x >= piece.x - state.layout.pad && x <= piece.x + state.layout.cellWidth + state.layout.pad
    && y >= piece.y - state.layout.pad && y <= piece.y + state.layout.cellHeight + state.layout.pad)
    .sort((a, b) => b.z - a.z);
  const piece = candidates[0];
  if (!piece) return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  piece.z = ++state.topZ;
  drag = { piece, pointerId: event.pointerId, offsetX: x - piece.x, offsetY: y - piece.y, moved: false };
  render();
});

canvas.addEventListener('pointermove', (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const workspace = document.querySelector('#workspace-scroll');
  const workspaceRect = workspace.getBoundingClientRect();
  const edgeSize = Math.min(48, workspaceRect.height / 4);
  if (event.clientY < workspaceRect.top + edgeSize && workspace.scrollTop > 0) {
    workspace.scrollTop = Math.max(0, workspace.scrollTop - Math.ceil((workspaceRect.top + edgeSize - event.clientY) / 3));
  } else if (event.clientY > workspaceRect.bottom - edgeSize && workspace.scrollTop < workspace.scrollHeight - workspace.clientHeight) {
    workspace.scrollTop = Math.min(workspace.scrollHeight - workspace.clientHeight, workspace.scrollTop + Math.ceil((event.clientY - workspaceRect.bottom + edgeSize) / 3));
  }
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * state.layout.width / rect.width;
  const y = (event.clientY - rect.top) * state.layout.height / rect.height;
  if (Math.hypot(x - (drag.piece.x + drag.offsetX), y - (drag.piece.y + drag.offsetY)) > 4) drag.moved = true;
  drag.piece.x = Math.max(-state.layout.pad, Math.min(state.layout.width - state.layout.cellWidth + state.layout.pad, x - drag.offsetX));
  drag.piece.y = Math.max(0, Math.min(state.layout.height - state.layout.cellHeight + state.layout.pad, y - drag.offsetY));
  render();
});

function releasePointer(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const piece = drag.piece;
  const moved = drag.moved;
  drag = null;
  if (moved) {
    moves += 1;
    handleDrop(piece);
  } else {
    placeInTray(piece, piece.traySlot);
    render();
  }
  setStats();
}
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

function restartPuzzle() {
  if (!activeImage) return;
  clearInterval(timerHandle);
  elapsedSeconds = 0;
  moves = 0;
  startedAt = Date.now();
  state.pieces.forEach((piece) => { piece.placed = false; piece.z = piece.id; });
  state.placedCount = 0;
  state.topZ = state.pieces.length;
  completion.hidden = true;
  setCanvasGeometry();
  setStats();
  timerHandle = window.setInterval(() => {
    elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    setStats();
  }, 250);
}

async function startPuzzle() {
  if (!selectedImage) return;
  activeImage = selectedImage;
  activeDifficulty = DIFFICULTIES.find((item) => item.id === difficultySelect.value) || DIFFICULTIES[2];
  preferences.difficulty = activeDifficulty.id;
  writeStorage(PREFERENCES_KEY, preferences);
  startButton.disabled = true;
  startButton.textContent = 'Preparing picture…';
  try {
    const loadedImage = await getImage(activeImage);
    activeImage = loadedImage;
  } catch (error) {
    startButton.disabled = false;
    startButton.textContent = 'Start puzzle';
    document.querySelector('#selection-label').textContent = error.message;
    return;
  }
  document.querySelector('#picture-title').textContent = selectedImage.title;
  document.querySelector('#difficulty-label').textContent = `${activeDifficulty.label} · ${activeDifficulty.pieces} pieces`;
  document.querySelector('#reference-image').src = selectedImage.src;
  referenceWrap.hidden = true;
  document.querySelector('#reference-toggle').setAttribute('aria-pressed', 'false');
  document.querySelector('#reference-toggle').textContent = 'Show reference';
  galleryScreen.hidden = true;
  gameScreen.hidden = false;
  completion.hidden = true;
  const grid = getGrid(activeDifficulty.pieces, activeImage.naturalWidth / activeImage.naturalHeight);
  state = { ...grid, pieces: createPieces(grid.columns, grid.rows), placedCount: 0, topZ: activeDifficulty.pieces, layout: null };
  elapsedSeconds = 0;
  moves = 0;
  setCanvasGeometry();
  setStats();
  startedAt = Date.now();
  clearInterval(timerHandle);
  timerHandle = window.setInterval(() => {
    elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    setStats();
  }, 250);
  startButton.disabled = false;
  startButton.textContent = 'Start puzzle';
}

gallery.addEventListener('click', (event) => {
  const card = event.target.closest('.image-card');
  if (card) chooseImage(IMAGES.find((image) => image.id === card.dataset.imageId));
});
categoryFilter.addEventListener('change', () => {
  preferences.category = categoryFilter.value;
  writeStorage(PREFERENCES_KEY, preferences);
  visibleImages();
});
formatFilter.addEventListener('change', () => {
  preferences.format = formatFilter.value;
  writeStorage(PREFERENCES_KEY, preferences);
  visibleImages();
});
difficultySelect.addEventListener('change', () => {
  preferences.difficulty = difficultySelect.value;
  writeStorage(PREFERENCES_KEY, preferences);
});
startButton.addEventListener('click', startPuzzle);
document.querySelector('#shuffle-pieces').addEventListener('click', () => {
  if (!state) return;
  assignTraySlots(shuffle(state.pieces.filter((piece) => !piece.placed), Math.random));
  render();
});
document.querySelector('#restart-puzzle').addEventListener('click', restartPuzzle);
document.querySelector('#new-puzzle').addEventListener('click', () => {
  clearInterval(timerHandle);
  timerHandle = 0;
  gameScreen.hidden = true;
  completion.hidden = true;
  galleryScreen.hidden = false;
  startButton.disabled = !selectedImage;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
document.querySelector('#reference-toggle').addEventListener('click', (event) => {
  const visible = referenceWrap.hidden;
  referenceWrap.hidden = !visible;
  event.currentTarget.setAttribute('aria-pressed', String(visible));
  event.currentTarget.textContent = visible ? 'Hide reference' : 'Show reference';
});
document.querySelector('#completion-gallery').addEventListener('click', () => {
  completion.hidden = true;
  gameScreen.hidden = true;
  galleryScreen.hidden = false;
  startButton.disabled = !selectedImage;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
document.querySelector('#completion-again').addEventListener('click', restartPuzzle);
window.addEventListener('resize', () => {
  if (state && !gameScreen.hidden) setCanvasGeometry();
});
visibleImages();

if (IMAGES.some((image) => image.id === preferences.image)) {
  chooseImage(IMAGES.find((image) => image.id === preferences.image));
  visibleImages();
}
