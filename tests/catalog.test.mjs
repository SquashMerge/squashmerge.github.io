import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadCatalog, refreshCatalog } from '../scripts/catalog.mjs';

const uploaded = (name) => ({ name, state: 'uploaded', size: 100 });
const release = (tag_name, names, flags = {}) => ({ tag_name, assets: names.map(uploaded), draft: false, prerelease: false, published_at: '2025-04-05T00:00:00Z', ...flags });
const packageIndex = (name, version, previews = {}) => ({ info: { name, version }, releases: { [version]: [{ yanked: false, packagetype: 'bdist_wheel' }], ...previews } });
const wheel = [{ yanked: false, packagetype: 'bdist_wheel' }];

function transport({ trellis, combine = [], glasshouse = [], mimir, fail, pages } = {}) {
  const calls = [];
  return { calls, fetcher: async (input, options) => {
    calls.push([input, options]);
    const u = new URL(input);
    const key = u.pathname.split('/')[3];
    if (fail?.(u)) return new Response('temporary error', { status: 503 });
    if (u.hostname === 'api.github.com') {
      const data = { combine, glasshouse, trellis: trellis ?? [] }[key];
      assert.notEqual(data, undefined, u.href);
      if (u.pathname.endsWith('/latest')) return new Response(null, { status: 404 });
      if (pages && key === 'trellis') {
        const page = Number(u.searchParams.get('page') || 1);
        return Response.json(data[page - 1], { headers: page < data.length ? { link: `<${u.origin}/repositories/123/releases?per_page=50&page=${page + 1}>; rel="next"` } : {} });
      }
      return Response.json(data);
    }
    assert.equal(u.hostname, 'pypi.org');
    const name = u.pathname.split('/')[2];
    return Response.json(name === 'mimir-agent' && mimir ? mimir : packageIndex(name, '0.1.0'));
  } };
}

test('uses an installable stable Trellis release rather than a helper, draft, or prerelease', async () => {
  const { fetcher } = transport({ trellis: [
    release('ra-driver-abcd', ['trellis-rust-analyzer-driver-x86_64-unknown-linux-gnu']),
    release('v2.0.0-rc.1', ['trellis-2.0.0-rc.1-aarch64-apple-darwin.tar.gz'], { prerelease: true }),
    release('v1.3.0', ['trellis-1.3.0-aarch64-apple-darwin.tar.gz'], { draft: true }),
    release('v1.2.0', ['trellis-1.2.0-aarch64-apple-darwin.tar.gz', 'trellis-1.2.0-aarch64-apple-darwin.tar.gz.sha256']),
  ] });
  const catalog = await loadCatalog({ fetcher });
  assert.equal(catalog.trellis.version, 'v1.2.0');
  assert.deepEqual(catalog.trellis.downloads, [{ label: 'macOS · Apple silicon', url: 'https://github.com/SquashMerge/trellis/releases/download/v1.2.0/trellis-1.2.0-aarch64-apple-darwin.tar.gz' }]);
  assert.equal(catalog.combine, null);
  assert.equal(catalog.glasshouse, null);
});

test('reads later release pages when the first page has no eligible product bundles', async () => {
  const { fetcher, calls } = transport({ pages: true, trellis: [[release('driver-foo', [])], [release('v1.0.0', ['trellis-1.0.0-x86_64-unknown-linux-gnu.tar.gz'])]] });
  assert.equal((await loadCatalog({ fetcher })).trellis.version, 'v1.0.0');
  assert.ok(calls.some(([url]) => url.includes('trellis/releases?per_page=50&page=2')));
});

test('publishes a native Combine release or complete Glasshouse image bundle when available', async () => {
  const { fetcher } = transport({
    combine: [release('v0.2.0', ['Combine_0.2.0_aarch64.dmg'])],
    glasshouse: [release('v2.0.0', ['glasshouse-compose.tar.gz']), release('v1.0.0', ['glasshouse-compose.tar.gz','glasshouse-image.tar.gz','SHA256SUMS'])],
  });
  const catalog = await loadCatalog({ fetcher });
  assert.equal(catalog.combine.version, 'v0.2.0');
  assert.match(catalog.combine.downloads[0].url, /Combine_0\.2\.0_aarch64\.dmg$/);
  assert.equal(catalog.glasshouse.version, 'v1.0.0');
  assert.equal(catalog.glasshouse.downloads.length, 3);
});

test('keeps stable PyPI versions distinct from previews and ignores yanked files', async () => {
  const { fetcher } = transport({ mimir: packageIndex('mimir-agent', '0.9.11', { '1.0.0rc9': wheel, '1.0.0rc10': wheel, '1.0.0rc11': [{ yanked: true, packagetype: 'bdist_wheel' }] }) });
  const catalog = await loadCatalog({ fetcher });
  assert.equal(catalog.mimir.version, '0.9.11');
  assert.deepEqual(catalog.mimir.preview, { version: '1.0.0rc10', url: 'https://pypi.org/project/mimir-agent/1.0.0rc10/' });
  assert.equal(catalog.claude.url, 'https://pypi.org/project/langchain-claude-code-mimir/0.1.0/');
});

test('falls back to the newest downloadable stable version when PyPI’s default is yanked', async () => {
  const { fetcher } = transport({ mimir: { info: { name: 'mimir-agent', version: '2.0.0' }, releases: {
    '2.0.0': [{ yanked: true, packagetype: 'sdist' }], '1.9.0': wheel, '1.10.0': wheel, '2.1.0rc1': wheel,
  } } });
  const catalog = await loadCatalog({ fetcher });
  assert.equal(catalog.mimir.version, '1.10.0');
  assert.equal(catalog.mimir.preview.version, '2.1.0rc1');
});

test('does not erase the last good snapshot if a provider is down', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'catalog-test-'));
  try {
    const output = join(folder,'catalog.json');
    await writeFile(output, 'previous snapshot');
    const { fetcher } = transport({ fail: (u) => u.pathname.includes('/trellis/') });
    await assert.rejects(refreshCatalog({ output, fetcher }), /503/);
    assert.equal(await readFile(output, 'utf8'), 'previous snapshot');
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test('refresh output changes when a release is published and remains deterministic on repeat', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'catalog-test-'));
  try {
    const output = join(folder,'catalog.json');
    await refreshCatalog({ output, ...transport() });
    assert.equal(JSON.parse(await readFile(output, 'utf8')).combine, null);
    const { fetcher } = transport({ combine: [release('v2.0.0', ['Combine_universal.dmg'])] });
    await refreshCatalog({ output, fetcher });
    const value = await readFile(output, 'utf8');
    assert.equal(JSON.parse(value).combine.version, 'v2.0.0');
    await refreshCatalog({ output, fetcher });
    assert.equal(await readFile(output, 'utf8'), value);
  } finally { await rm(folder, { recursive: true, force: true }); }
});
