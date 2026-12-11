import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const owner = 'SquashMerge';
const stable = /^v?[0-9]+(?:\.[0-9]+)*(?:\.post[0-9]+)?$/;
const prerelease = /^(\d+(?:\.\d+)*)(a|b|rc)(\d+)$/;
const rank = { a: 0, b: 1, rc: 2 };
const platforms = new Map([
  ['aarch64-apple-darwin', 'macOS · Apple silicon'],
  ['x86_64-apple-darwin', 'macOS · Intel'],
  ['aarch64-unknown-linux-gnu', 'Linux · ARM64'],
  ['x86_64-unknown-linux-gnu', 'Linux · x86-64'],
]);
const glasshouseBundle = new Map([
  ['glasshouse-image.tar.gz', 'Container image'],
  ['glasshouse-compose.tar.gz', 'Docker Compose bundle'],
  ['SHA256SUMS', 'SHA-256 checksums'],
]);

async function request(url, { fetcher, token }, allowMissing = false) {
  const headers = { Accept: 'application/json', 'User-Agent': 'SquashMerge release catalog' };
  if (url.hostname === 'api.github.com' && token) headers.Authorization = `Bearer ${token}`;
  const response = await fetcher(url.href, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (response.status === 404 && allowMissing) return null;
  if (!response.ok) throw new Error(`${url.origin}${url.pathname}: HTTP ${response.status}`);
  return { body: await response.json(), link: response.headers.get('link') };
}

function labelFor(repo, name, tag) {
  if (repo === 'glasshouse') return glasshouseBundle.get(name);
  if (repo === 'trellis') {
    const prefix = `trellis-${tag.replace(/^v/, '')}-`;
    if (!name.startsWith(prefix) || !name.endsWith('.tar.gz')) return;
    return platforms.get(name.slice(prefix.length, -'.tar.gz'.length));
  }
  if (repo === 'combine' && /^combine(?:[._-][A-Za-z0-9._-]+)?\.(dmg|pkg)$/i.test(name)) {
    const arch = /(?:arm64|aarch64)/i.test(name) ? 'Apple silicon' : /(?:x86_64|x64|intel)/i.test(name) ? 'Intel' : /universal/i.test(name) ? 'Universal' : '';
    return `macOS${arch ? ` · ${arch}` : ''} · ${name.toLowerCase().endsWith('.pkg') ? 'PKG' : 'DMG'}`;
  }
}

function selectRelease(repo, release) {
  if (release?.draft !== false || release?.prerelease !== false || !release.published_at || typeof release.tag_name !== 'string' || !stable.test(release.tag_name)) return null;
  if (!Array.isArray(release.assets)) throw new Error(`Malformed GitHub assets for ${repo}`);
  const base = `https://github.com/${owner}/${repo}/releases`;
  const tag = encodeURIComponent(release.tag_name);
  const assets = new Map();
  for (const asset of release.assets) {
    if (asset.state !== 'uploaded' || !(asset.size > 0) || typeof asset.name !== 'string' || !/^[A-Za-z0-9._-]+$/.test(asset.name)) continue;
    const label = labelFor(repo, asset.name, release.tag_name);
    if (label) assets.set(asset.name, { label, url: `${base}/download/${tag}/${encodeURIComponent(asset.name)}` });
  }
  if (repo === 'glasshouse' && [...glasshouseBundle.keys()].some((name) => !assets.has(name))) return null;
  if (!assets.size) return null;
  const labels = [...assets.values()].map((a) => a.label);
  const downloads = [...assets].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([name, asset]) => labels.filter((label) => label === asset.label).length === 1 ? asset : { ...asset, label: `${asset.label} (${name})` });
  return { version: release.tag_name, url: `${base}/tag/${tag}`, downloads };
}

async function githubRelease(repo, options) {
  const source = `https://api.github.com/repos/${owner}/${repo}/releases`;
  const latest = await request(new URL(`${source}/latest`), options, true);
  if (latest) {
    if (!latest.body || typeof latest.body.tag_name !== 'string') throw new Error(`Malformed latest GitHub release for ${repo}`);
    const selected = selectRelease(repo, latest.body);
    if (selected) return selected;
  }
  // GitHub's latest release may be documentation-only or lack a complete install bundle.
  // Search older release pages before labeling a product Coming soon.
  const first = new URL(`${source}?per_page=50`);
  let page = first;
  const seen = new Set();
  while (page) {
    if (seen.size >= 20 || seen.has(page.href)) throw new Error(`Unable to finish release pagination for ${repo}`);
    seen.add(page.href);
    const { body, link } = await request(page, options);
    if (!Array.isArray(body) || body.some((release) => typeof release?.tag_name !== 'string')) throw new Error(`Malformed GitHub release list for ${repo}`);
    for (const release of body) {
      const selected = selectRelease(repo, release);
      if (selected) return selected;
    }
    const next = link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
    if (!next) break;
    const pageNumber = new URL(next).searchParams.get('page');
    if (!pageNumber || !/^[1-9]\d{0,5}$/.test(pageNumber)) throw new Error(`Invalid release pagination for ${repo}`);
    // GitHub uses both /repos/{owner}/{repo} and /repositories/{id} in Link headers.
    // Only take the page number; keep the request pinned to the original repository.
    page = new URL(first);
    page.searchParams.set('page', pageNumber);
  }
  return null;
}

const downloadable = (files) => Array.isArray(files) && files.some((x) => x.yanked === false && ['sdist', 'bdist_wheel'].includes(x.packagetype));
function compareBase(a, b) {
  const aa = a.split('.').map(Number), bb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
    const delta = (aa[i] || 0) - (bb[i] || 0);
    if (delta !== 0) return delta;
  }
  return 0;
}
function comparePreview(a, b) {
  const [, av, ak, an] = a.match(prerelease);
  const [, bv, bk, bn] = b.match(prerelease);
  return compareBase(av, bv) || rank[ak] - rank[bk] || Number(an) - Number(bn);
}
function compareStable(a, b) {
  const [av, ap = '-1'] = a.split('.post');
  const [bv, bp = '-1'] = b.split('.post');
  return compareBase(av, bv) || Number(ap) - Number(bp);
}

async function pypiRelease(name, includePreview, options) {
  const indexed = await request(new URL(`https://pypi.org/pypi/${name}/json`), options, true);
  if (!indexed) return null;
  const { info, releases } = indexed.body;
  if (info?.name !== name || typeof info.version !== 'string' || !releases || typeof releases !== 'object' || Array.isArray(releases)) throw new Error(`Malformed PyPI index for ${name}`);
  const urlFor = (version) => `https://pypi.org/project/${name}/${encodeURIComponent(version)}/`;
  const candidate = includePreview ? Object.keys(releases).filter((v) => prerelease.test(v) && downloadable(releases[v])).sort(comparePreview).at(-1) : null;
  const isStable = (v) => /^\d/.test(v) && stable.test(v) && downloadable(releases[v]);
  const version = isStable(info.version) ? info.version : Object.keys(releases).filter(isStable).sort(compareStable).at(-1);
  if (!version) return candidate ? { version: candidate, url: urlFor(candidate), channel: 'preview' } : null;
  const entry = { version, url: urlFor(version), channel: 'stable' };
  if (candidate && compareBase(candidate.match(prerelease)[1], version.split('.post')[0]) > 0) {
    entry.preview = { version: candidate, url: urlFor(candidate) };
  }
  return entry;
}

export async function loadCatalog({ fetcher = fetch, token = process.env.CATALOG_GITHUB_TOKEN } = {}) {
  const options = { fetcher, token };
  const [combine, trellis, glasshouse, mimir, codex, claude] = await Promise.all([
    githubRelease('combine', options), githubRelease('trellis', options), githubRelease('glasshouse', options),
    pypiRelease('mimir-agent', true, options), pypiRelease('langchain-codex-plus', false, options), pypiRelease('langchain-claude-code-mimir', false, options),
  ]);
  return { combine, trellis, glasshouse, mimir, codex, claude };
}

export async function refreshCatalog({ output = 'src/release-data.json', ...options } = {}) {
  const catalog = await loadCatalog(options);
  await mkdir(dirname(output), { recursive: true });
  const temp = `${output}.${process.pid}.tmp`;
  try {
    await writeFile(temp, `${JSON.stringify(catalog, null, 2)}\n`, { flag: 'wx' });
    await rename(temp, output);
  } finally {
    await rm(temp, { force: true });
  }
  return catalog;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const catalog = await refreshCatalog();
    for (const [name, release] of Object.entries(catalog)) console.log(`${name}: ${release?.version ?? 'Coming soon'}`);
  } catch (error) {
    console.error('Release catalog refresh failed:', error.message);
    process.exitCode = 1;
  }
}
