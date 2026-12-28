import { resolve } from 'node:path';
import { rename } from 'node:fs/promises';
import { defineConfig } from 'vite';

function playboxHomepage(base) {
  return {
    name: 'playbox-homepage',
    async writeBundle(options) {
      const output = resolve(options.dir || 'dist');
      await rename(resolve(output, 'index.html'), resolve(output, 'snake.html'));
      await rename(resolve(output, 'playbox.html'), resolve(output, 'index.html'));
    },
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const url = request.url || '';
        const basePath = base === '/' ? '' : base.replace(/\/$/, '');
        const pagePath = `${basePath}/`;

        if (url === `${basePath}/snake.html` || url.startsWith(`${basePath}/snake.html?`)) {
          request.url = url.replace(`${basePath}/snake.html`, `${basePath}/index.html`);
        } else if (url === pagePath || url.startsWith(`${pagePath}?`)) {
          request.url = `/playbox.html${url.slice(pagePath.length)}`;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  // Change PLAYBOX_BASE when deploying to a repository with a different name.
  const base = process.env.PLAYBOX_BASE || (
    command === 'serve' && mode === 'development' ? '/' : '/Snake/'
  );

  return {
    base,
    plugins: [playboxHomepage(base)],
    build: {
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, 'playbox.html'),
          player: resolve(import.meta.dirname, 'player.html'),
          snake: resolve(import.meta.dirname, 'index.html'),
          game2048: resolve(import.meta.dirname, '2048/index.html'),
          mahjong: resolve(import.meta.dirname, 'mahjong/index.html'),
          sudoku: resolve(import.meta.dirname, 'sudoku/index.html'),
          jigsaw: resolve(import.meta.dirname, 'jigsaw/index.html'),
          nonogram: resolve(import.meta.dirname, 'nonogram/index.html'),
          wordsearch: resolve(import.meta.dirname, 'wordsearch/index.html'),
        },
      },
    },
  };
});
