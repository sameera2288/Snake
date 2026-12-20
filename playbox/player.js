import './playbox.css';
import { GAMES } from './catalogue.js';
import { applyTheme, getInitialPreferences } from './theme-manager.js';

const app = document.querySelector('#player-app');
const gameId = new URLSearchParams(window.location.search).get('game');
const game = GAMES.find((item) => item.id === gameId);

const preferences = getInitialPreferences();
applyTheme(preferences.colorTheme, preferences.appearance);

app.innerHTML = `
  <main class="player-page">
    <header class="player-header">
      <a class="player-back" id="player-back">← Back to Arcade</a>
      <div class="player-title">
        <span>PLAYBOX player</span>
        <strong id="player-game-title"></strong>
      </div>
    </header>
    <section class="player-shell" aria-label="Game player">
      <div class="player-state" id="player-state" role="status" aria-live="polite">
        <span class="player-spinner" aria-hidden="true"></span>
        <h1 id="player-state-title"></h1>
        <p id="player-state-message"></p>
      </div>
      <iframe class="game-frame" id="game-frame" title="Game" hidden></iframe>
    </section>
  </main>
`;

const backLink = document.querySelector('#player-back');
const title = document.querySelector('#player-game-title');
const state = document.querySelector('#player-state');
const stateTitle = document.querySelector('#player-state-title');
const stateMessage = document.querySelector('#player-state-message');
const frame = document.querySelector('#game-frame');

backLink.href = `${import.meta.env.BASE_URL}#games`;

function showState(heading, message, isLoading = false) {
  state.hidden = false;
  state.classList.toggle('loading', isLoading);
  stateTitle.textContent = heading;
  stateMessage.textContent = message;
  frame.hidden = true;
}

if (!gameId) {
  title.textContent = 'No game selected';
  showState('Choose a game', 'Return to the arcade and select a game to continue.');
} else if (!game) {
  title.textContent = 'Game not found';
  showState('Game not found', 'That game ID is not in the PLAYBOX catalogue.');
} else {
  title.textContent = game.title;
  frame.title = game.title;

  if (!game.frameUrl) {
    showState(`${game.title} is coming soon`, 'This game has not been added to the player yet.');
  } else {
    const gameUrl = new URL(game.frameUrl, `${window.location.origin}${import.meta.env.BASE_URL}`);
    const controller = new AbortController();
    const availabilityTimeout = window.setTimeout(() => controller.abort(), 8000);
    showState('Loading game…', 'Checking the game files. This should only take a moment.', true);

    frame.addEventListener('load', () => {
      state.hidden = true;
      frame.hidden = false;
    }, { once: true });

    frame.addEventListener('error', () => {
      showState('Unable to load this game', 'The game page could not be opened. Please return to the arcade and try again.');
    }, { once: true });

    fetch(gameUrl, { method: 'HEAD', signal: controller.signal })
      .then((response) => {
        window.clearTimeout(availabilityTimeout);
        if (!response.ok) throw new Error('Game page not found');
        frame.src = gameUrl.href;
        frame.hidden = false;
      })
      .catch(() => {
        window.clearTimeout(availabilityTimeout);
        showState('Unable to load this game', 'The game files are unavailable right now. Please try again later.');
      });
  }
}
