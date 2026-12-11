import snapshot from './release-data.json' with { type: 'json' };

export interface Release {
  version: string;
  url: string;
  channel?: string;
  downloads?: { label: string; url: string }[];
  preview?: { version: string; url: string };
}

type ReleaseKey = 'combine' | 'trellis' | 'glasshouse' | 'mimir' | 'codex' | 'claude';
export const releases: Record<ReleaseKey, Release | null> = snapshot;
export const github = 'https://github.com/SquashMerge';
type Group = 'desktop' | 'server' | 'python';
export type Filter = 'all' | Group;

export interface Product {
  key: ReleaseKey;
  id: string;
  name: string;
  group: Group;
  kind?: string;
  icon?: string;
  platform?: string;
  description: string;
  guide?: string;
}

export const products: readonly Product[] = [
  { key: 'combine', id: 'combine', name: 'Combine', group: 'desktop', kind: 'DESKTOP', icon: 'combine.svg', platform: 'macOS', description: 'See your agent terminals and their panels across machines in one window.' },
  { key: 'trellis', id: 'trellis', name: 'Trellis', group: 'desktop', kind: 'LOCAL CLI', icon: 'trellis.png', platform: 'macOS · Linux', description: 'Explore a codebase through source-linked diagrams, in your browser or from an agent.' },
  { key: 'glasshouse', id: 'glasshouse', name: 'Glasshouse', group: 'server', kind: 'SELF-HOSTED', icon: 'glasshouse.png', platform: 'Docker Compose', description: 'Inspect agent traces and evaluate how your applications behave.', guide: `${github}/glasshouse/blob/main/deploy/release/README.md` },
  { key: 'mimir', id: 'mimir', name: 'Mimir', group: 'server', kind: 'AGENT RUNTIME', platform: 'Python 3.11+', description: 'Run a long-lived agent with memory across conversations and channels.' },
  { key: 'codex', id: 'langchain-codex-plus', name: 'langchain-codex-plus', group: 'python', description: 'LangChain adapter for Codex subscriptions.' },
  { key: 'claude', id: 'langchain-claude-code', name: 'langchain-claude-code-mimir', group: 'python', description: 'SquashMerge’s Claude Code adapter fork.' },
];

export const filters: readonly [Filter, string][] = [
  ['all', 'All products'], ['desktop', 'Apps & CLI'], ['server', 'Self-host'], ['python', 'Python libraries'],
];
