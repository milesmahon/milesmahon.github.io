import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { build } from 'vite';

// Compile the same component as the client, outside the published directory.
await build({
  build: {
    ssr: 'src/App.tsx',
    outDir: 'node_modules/.cache/prerender',
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'app.mjs' } },
  },
});
const { default: App } = await import('../node_modules/.cache/prerender/app.mjs');
const html = await readFile('dist/index.html', 'utf8');
const root = '<div id="root"></div>';
if (!html.includes(root)) throw new Error('Missing homepage mount point');
const markup = renderToString(createElement(App));
await writeFile('dist/index.html', html.replace(root, () => `<div id="root">${markup}</div>`));
await copyFile('node_modules/@fontsource-variable/fira-code/LICENSE', 'dist/fira-code-LICENSE.txt');
