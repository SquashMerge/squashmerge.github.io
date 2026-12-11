import { readFile, writeFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import { App } from './site';
import { legalLinks } from './legal';

const pages = [
  ['home', 'index.html'],
  ['downloads', 'downloads/index.html'],
  ...legalLinks.map(({ page }) => [page, `${page}/index.html`] as const),
] as const;
for (const [page, path] of pages) {
  const file = `dist/${path}`;
  const source = await readFile(file, 'utf8');
  const marker = `<div id="app" data-page="${page}"></div>`;
  if (!source.includes(marker)) throw new Error(`Prerender root not found: ${file}`);
  const app = renderToString(<App page={page} />);
  await writeFile(file, source.replace(marker, () => marker.slice(0, -6) + app + '</div>'));
  console.log(`Pre-rendered ${file}`);
}
