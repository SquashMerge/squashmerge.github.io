# SquashMerge website

The company homepage and downloads catalog. React + Vite pre-render `/`, `/downloads/`, `/privacy/`, and `/terms/` into `dist/`. The two legal pages ship without scripts. No production server or client calls to release providers. Web fonts ship with their notices in `public/assets/`; product marks are from SquashMerge's org and project branding.

## Build and test

Use the Node version in `.nvmrc` and Python 3 (loopback test server).

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Use `npm run dev` for home and catalog design edits. For the legal pages, run `npm run build` and then `python3 -m http.server 4179 --bind 127.0.0.1 --directory dist`; the build supplies their content without a client entry point. `npm run catalog:refresh` replaces `src/release-data.json` with the current catalog. Normal builds and pull-request CI use the committed snapshot so they don't depend on registry availability. Keep that fixture useful for offline development; production queries the providers afresh.

## Release catalog

- **Combine**: stable GitHub release with a macOS DMG or PKG. The installer is linked directly.
- **Trellis**: stable GitHub product release with platform archives; driver-only releases, drafts and prereleases are not standalone builds.
- **Glasshouse**: stable GitHub release with the image archive, Docker Compose bundle and checksums. The self-host guide remains available independently.
- **Mimir** (`mimir-agent`) and the two LangChain adapters (`langchain-codex-plus`, `langchain-claude-code-mimir`): versioned PyPI pages. A newer Mimir preview is shown separately.

A product with no eligible release shows **Coming soon**, without a false download link. On provider errors a production build fails before deploying so the live site retains the last successful catalog. The selector unit tests cover first releases, prereleases, pagination, and provider outages.

## Publishing

The `Site and release catalog` GitHub Actions workflow runs on `main` pushes, manual dispatch and every six hours (at `:23` UTC). It resolves downloads, tests the exact generated build and publishes only on the `main` branch. There are no PATs, commits from scheduled jobs, or changes to product repos. PRs build and test without publishing or fetching the live catalog. As with other public repos, GitHub may delay schedules or disable them after 60 days without repository activity; check the Actions run history and re-enable the schedule if needed. Use **Run workflow** on `main` for an immediate refresh.

Set Settings → Pages → Source to **GitHub Actions**. Verify the `github-pages` environment deploys only from `main` and that the root, Downloads and 404 routes behave at the Pages URL before connecting a custom domain. Verify domain ownership, then set the custom domain and apply the web DNS changes without disturbing mail. Enable HTTPS after the certificate is provisioned.
