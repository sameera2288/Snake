import { generatePuzzle } from './logic.js';

self.addEventListener('message', ({ data }) => {
  try {
    self.postMessage({ puzzle: generatePuzzle(data.size, data.difficulty) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
});
