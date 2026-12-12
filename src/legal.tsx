export const legalLinks = [
  { page: 'privacy', href: '/privacy/', title: 'Privacy Policy' },
  { page: 'terms', href: '/terms/', title: 'Terms of Service' },
] as const;

export type LegalPage = (typeof legalLinks)[number]['page'];
const githubPrivacy = 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement';
const pypiPrivacy = 'https://policies.python.org/pypi.org/Privacy-Notice/';

function Privacy() {
  return <>
    <p>This policy covers the public SquashMerge website and its download directory. It does not cover what happens inside an installed app, a self-hosted instance, or a service operated by someone else.</p>
    <section>
      <h2>What the website collects</h2>
      <p>SquashMerge does not ask you to create an account or submit personal information to browse the site. The site does not set its own cookies or use analytics, advertising trackers, or third-party embeds.</p>
      <p>GitHub Pages hosts the site. GitHub logs and stores visitors’ IP addresses for security, even if they are not signed in. See the <a href={githubPrivacy} rel="noreferrer">GitHub Privacy Statement</a> for information about GitHub’s processing, retention, and privacy choices.</p>
    </section>
    <section>
      <h2>Downloads and external links</h2>
      <p>When you follow a link to a release, package, or documentation page, you leave this site. GitHub and PyPI handle those visits and downloads under their own policies. See the <a href={pypiPrivacy} rel="noreferrer">PyPI Privacy Notice</a> for package downloads from PyPI. Review the relevant project’s documentation before running it or connecting it to other services.</p>
    </section>
    <section>
      <h2>Your choices</h2>
      <p>You can browse the catalog without signing in. For information about choices and rights relating to data GitHub processes when hosting this site, see its privacy statement. Nothing here limits any privacy rights you have under applicable law.</p>
    </section>
  </>;
}

function Terms() {
  return <>
    <p>These terms cover the public SquashMerge website and download directory. They do not replace a project’s software license, product-specific terms, or an agreement you have with a third-party service.</p>
    <section>
      <h2>Using the website</h2>
      <p>You may browse the site and follow links to projects and releases. Don’t use the site unlawfully, interfere with its operation, or misrepresent an affiliation with SquashMerge.</p>
    </section>
    <section>
      <h2>Software and third-party services</h2>
      <p>Use, modification, and redistribution of each project are governed by the license and notices that come with it. Nothing in these terms restricts rights granted by those licenses. Links to GitHub, PyPI, and other services are subject to those services’ own terms. Check the release notes, platform requirements, and any published checksums before installing.</p>
    </section>
    <section>
      <h2>Availability and warranties</h2>
      <p>We may update the site, change links, or remove listings as projects evolve. To the extent permitted by law, the website and its listings are provided as is, without warranties. These terms do not exclude or limit rights or remedies that cannot lawfully be excluded or limited.</p>
    </section>
  </>;
}

export function LegalDocument({ page }: { page: LegalPage }) {
  const title = legalLinks.find((link) => link.page === page)?.title;
  return <main className="container legal" id="main" tabIndex={-1}>
    <article className="legal-document" aria-labelledby="legal-title">
      <header className="legal-heading">
        <p className="eyebrow kicker">SquashMerge · Legal</p>
        <h1 id="legal-title">{title}</h1>
        <p className="legal-date">Last updated <time dateTime="2026-12-11">December 11, 2026</time></p>
      </header>
      {page === 'privacy' ? <Privacy /> : <Terms />}
      <section>
        <h2>Contact</h2>
        <p>A private contact address will be added before publication. Please don’t post personal information in public issues or pull requests.</p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>Updates will appear on this page with a new date. We’ll provide additional notice where required by law.</p>
      </section>
    </article>
  </main>;
}
