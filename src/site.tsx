import { useEffect, useState } from 'react';
import { filters, github, products, releases } from './catalog';
import type { Filter, Product, Release } from './catalog';
import { LegalDocument, legalLinks } from './legal';
import type { LegalPage } from './legal';

export type Page = 'home' | 'downloads' | LegalPage;
const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6', external: 'M7 17 17 7M7 7h10v10',
  download: 'M12 3v12m-4-4 4 4 4-4M5 18v3h14v-3', chevron: 'm7 10 5 5 5-5',
  terminal: 'm5 7 4 5-4 5m7 0h7', server: 'M5 4h14v6H5zm0 10h14v6H5zM8 7h.01M8 17h.01m4-10h4m-4 10h4',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5m-2-13-4 16',
};

function Icon({ type = 'arrow', size = 16 }: { type?: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]} /></svg>;
}

function ProductIcon({ tool }: { tool: Product }) {
  return tool.icon ? <span className="product-mark" aria-hidden="true"><img src={`/assets/${tool.icon}`} width="32" height="32" alt="" /></span> : null;
}

function Header({ page }: { page: Page }) {
  return <header className="site-header"><div className="container topbar">
    <a className="brand-link" href="/" aria-label="SquashMerge home"><img src="/assets/squashmerge.png" width="36" height="36" alt="" /><span>SquashMerge</span></a>
    <nav aria-label="Main navigation" className="top-nav">
      <a href={page === 'home' ? '#products' : '/#products'}>Products</a>
      <a href="/downloads/" aria-current={page === 'downloads' ? 'page' : undefined}>Downloads</a>
      <a href={github}>GitHub <Icon type="external" size={14} /></a>
    </nav>
  </div></header>;
}

function Footer({ page }: { page: Page }) {
  return <footer className="site-footer"><div className="container footbar">
    <a className="footer-name" href="/">SquashMerge</a>
    <nav className="footer-links" aria-label="Footer">
      <a href="/downloads/" aria-current={page === 'downloads' ? 'page' : undefined}>Downloads</a>
      {legalLinks.map((link) => <a key={link.page} href={link.href} aria-current={page === link.page ? 'page' : undefined}>{link.title}</a>)}
      <a href={github}>GitHub <Icon type="external" size={14} /></a>
    </nav>
  </div></footer>;
}

function Home() {
  return <main id="main" tabIndex={-1} className="home">
    <section aria-labelledby="hero-title"><div className="container hero hero-editorial"><div className="hero-copy">
      <p className="eyebrow kicker">Developer tools for agentic applications</p>
      <h1 id="hero-title">Tools for building with agents.</h1>
      <p className="lede">Understand how your code fits together, evaluate what your agents do, and build the workflows around them.</p>
      <div className="actions"><a className="button primary" href="/downloads/">Browse downloads <Icon /></a><a className="button secondary" href="#products">Explore products</a></div>
    </div></div></section>
    <section id="products" className="container suite" aria-labelledby="products-title">
      <div className="section-head"><div><p className="eyebrow">The product suite</p><h2 id="products-title">Find the tool you need.</h2></div><a href="/downloads/" className="text-link">See all downloads <Icon /></a></div>
      <div className="product-grid">{products.filter((p) => p.group !== 'python').map((p) => <a className="product-card" href={`/downloads/#${p.id}`} key={p.id}>
        <div className="card-top"><span className="eyebrow">{p.kind}</span><ProductIcon tool={p} /></div>
        <h3>{p.name}</h3><p>{p.description}</p><span className="card-link">Install options <Icon /></span>
      </a>)}</div>
      <div className="library-strip"><div><strong>Building in Python?</strong><span> Explore our LangChain adapters on PyPI.</span></div><a href="/downloads/#libraries" className="text-link">Python libraries <Icon /></a></div>
    </section>
  </main>;
}

function BuildDownloads({ release, heading }: { release: Release; heading: string }) {
  return <details className="platforms">
    <summary className="button secondary"><Icon type="download" /> {heading} <Icon type="chevron" /></summary>
    <div className="platform-list">
      <ul>{release.downloads?.map(({ label, url }) => <li key={url}><a className="text-link" href={url}>{label} <Icon type="download" /></a></li>)}</ul>
      <a href={release.url} className="sub-link">Release notes &amp; checksums <Icon type="external" /></a>
    </div>
  </details>;
}

function DownloadCard({ tool }: { tool: Product }) {
  const release = releases[tool.key];
  const status = release ? [release.version, release.channel].filter(Boolean).join(' · ') : 'Coming soon';
  return <article className="download-row" id={tool.id}>
    <div className="product-heading"><ProductIcon tool={tool} /><div><h3>{tool.name}</h3><span className="platform-label">{tool.platform}</span></div></div>
    <span className={`badge ${release ? 'release' : ''}`}>{status}</span>
    <p>{tool.description}</p>
    {(release || tool.guide) && <div className="download-actions">
      {release && (release.downloads?.length ? <BuildDownloads release={release} heading={tool.key === 'glasshouse' ? 'Get release bundle' : 'Choose a build'} /> :
        <a href={release.url} className="button secondary">{release.channel === 'preview' ? 'Get preview on PyPI' : 'Install from PyPI'} <Icon type="external" /></a>)}
      {release?.preview && <a href={release.preview.url} className="sub-link">Preview {release.preview.version} <Icon type="external" /></a>}
      {tool.guide && <a href={tool.guide} className="button secondary">Self-host guide <Icon type="external" /></a>}
    </div>}
  </article>;
}

function ProductGroup({ id, title, icon }: { id: 'desktop' | 'server'; title: string; icon: keyof typeof paths }) {
  return <section className="release-group" aria-labelledby={`${id}-heading`}>
    <div className="group-head"><Icon type={icon} size={20} /><h2 id={`${id}-heading`}>{title}</h2></div>
    {products.filter((p) => p.group === id).map((p) => <DownloadCard tool={p} key={p.id} />)}
  </section>;
}

function Libraries() {
  return <section className="release-group library-group" id="libraries" aria-labelledby="libraries-heading">
    <div className="group-head"><Icon type="code" size={20} /><h2 id="libraries-heading">Python libraries</h2></div>
    <div className="library-grid">{products.filter((p) => p.group === 'python').map((p) => {
      const release = releases[p.key];
      return <article className="library-entry" id={p.id} key={p.id}>
        <div><h3>{p.name}</h3><p>{p.description}</p></div>
        {release ? <a href={release.url} className="sub-link" aria-label={`PyPI · ${release.version} — ${p.name}`}>PyPI · {release.version} <Icon type="external" /></a> : <span className="badge">Coming soon</span>}
      </article>;
    })}</div>
  </section>;
}

function Downloads() {
  const [filter, setFilter] = useState<Filter>('all');
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  const shown = (id: Exclude<Filter, 'all'>) => filter === 'all' || filter === id;
  const count = products.filter((p) => shown(p.group)).length;
  return <main id="main" tabIndex={-1} className="container downloads">
    <div className="downloads-intro"><p className="eyebrow kicker">SquashMerge product suite</p><h1>Downloads</h1><p className="lede">Find the right build, self-hosting guide, or Python package for each tool.</p></div>
    <div className="filters">
      {interactive && <div className="filter-buttons" role="group" aria-label="Filter products by install type">
        {filters.map(([id, label]) => <button type="button" className="button secondary" key={id} aria-controls="release-grid" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
      </div>}
      <p className="filter-label" role="status">{count} projects</p>
    </div>
    <div className="release-grid" id="release-grid" data-filter={filter}>
      {shown('desktop') && <ProductGroup id="desktop" title="Apps & CLI" icon="terminal" />}
      {shown('server') && <ProductGroup id="server" title="Self-host" icon="server" />}
      {shown('python') && <Libraries />}
    </div>
    <p className="download-note">Each project ships independently. Preview builds are listed separately from stable releases.</p>
  </main>;
}

export function App({ page }: { page: Page }) {
  return <div className="site"><a className="skip-link" href="#main">Skip to content</a><Header page={page} />{page === 'downloads' ? <Downloads /> : page === 'home' ? <Home /> : <LegalDocument page={page} />}<Footer page={page} /></div>;
}
