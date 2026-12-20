export interface CatalogEvidence {
  type?: string;
  url?: string;
  date?: string;
  score?: number;
  grade?: string;
  labels?: string[];
  note?: string;
}

export interface CatalogEntry {
  id: string;
  parent: string | null;
  name: string;
  url: string;
  description: string;
  category: string;
  evidence?: CatalogEvidence[];
}

export interface CatalogFeed {
  version: string;
  entries: CatalogEntry[];
}

export interface RepoBadge {
  owner: string;
  repo: string;
  label: string;
  value: string;
  accent: string;
}

const GITHUB_ID_RE = /^github:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/;
const SAFE_SEGMENT_RE = /^[A-Za-z0-9_.-]+$/;
const CATALOG_URL =
  'https://raw.githubusercontent.com/agentnameservice/awesome-ans/main/catalog.json';

const FALLBACK_REPOS: Array<[string, string]> = [
  ['agentnameservice', 'ans'],
  ['agentnameservice', 'ans-spec'],
  ['agentnameservice', 'ans-sdk-go'],
  ['agentnameservice', 'ans-sdk-java'],
  ['agentnameservice', 'ans-sdk-rust'],
  ['agentnameservice', 'ans-connectors'],
  ['agentnameservice', 'ans-gateway-auth'],
  ['agentnameservice', 'ans-openshell'],
  ['agentnameservice', 'agent-trust-discovery'],
  ['agentnameservice', 'trust-index-spec'],
];

export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function estimateTextWidth(text: string): number {
  return Math.max(24, text.length * 6.6 + 14);
}

export function renderBadgeSvg(options: {
  label: string;
  value: string;
  accent?: string;
}): string {
  const label = options.label.trim();
  const value = options.value.trim();
  const accent = options.accent || '#0f766e';
  const leftWidth = Math.round(estimateTextWidth(label));
  const rightWidth = Math.round(estimateTextWidth(value));
  const totalWidth = leftWidth + rightWidth;
  const title = escapeXml(`${label}: ${value}`);
  const safeLabel = escapeXml(label);
  const safeValue = escapeXml(value);
  const leftX = (leftWidth / 2).toFixed(1);
  const rightX = (leftWidth + rightWidth / 2).toFixed(1);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${title}">`,
    `  <title>${title}</title>`,
    `  <clipPath id="r"><rect width="${totalWidth}" height="20" rx="3" fill="#fff"/></clipPath>`,
    `  <g clip-path="url(#r)">`,
    `    <rect width="${leftWidth}" height="20" fill="#18181b"/>`,
    `    <rect x="${leftWidth}" width="${rightWidth}" height="20" fill="${escapeXml(accent)}"/>`,
    `  </g>`,
    `  <g fill="#ffffff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">`,
    `    <text x="${leftX}" y="14">${safeLabel}</text>`,
    `    <text x="${rightX}" y="14">${safeValue}</text>`,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');
}

export function gradeForScore(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function accentForScore(score: number): string {
  if (score >= 90) return '#0f766e';
  if (score >= 75) return '#1d4ed8';
  return '#b45309';
}

function latestScoredEvidence(
  evidence: CatalogEvidence[] | undefined,
): { score: number; grade: string } | null {
  if (!Array.isArray(evidence)) return null;
  let best: { date: string; score: number; grade: string } | null = null;
  for (const item of evidence) {
    if (
      typeof item?.score !== 'number' ||
      !Number.isFinite(item.score) ||
      item.score < 0 ||
      item.score > 100
    ) {
      continue;
    }
    const score = Math.round(item.score);
    const grade =
      typeof item.grade === 'string' && /^[A-F]$/.test(item.grade)
        ? item.grade
        : gradeForScore(score);
    const date = typeof item.date === 'string' ? item.date : '';
    if (!best || date >= best.date) {
      best = { date, score, grade };
    }
  }
  return best ? { score: best.score, grade: best.grade } : null;
}

export function parseCatalogBadges(feed: CatalogFeed): RepoBadge[] {
  if (!feed || !Array.isArray(feed.entries)) return [];
  const seen = new Set<string>();
  const badges: RepoBadge[] = [];

  for (const entry of feed.entries) {
    if (!entry || typeof entry.id !== 'string' || entry.parent !== null) {
      continue;
    }
    const match = GITHUB_ID_RE.exec(entry.id);
    if (!match) continue;
    const [, owner, repo] = match;
    if (
      !SAFE_SEGMENT_RE.test(owner) ||
      !SAFE_SEGMENT_RE.test(repo) ||
      owner === '.' ||
      owner === '..' ||
      repo === '.' ||
      repo === '..'
    ) {
      continue;
    }
    const key = `${owner.toLowerCase()}/${repo.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const scored = latestScoredEvidence(entry.evidence);
    const labels = new Set(
      (entry.evidence ?? []).flatMap((item) => item.labels ?? []),
    );
    const hasRecipe = labels.has('recipe_tested');

    if (scored) {
      badges.push({
        owner,
        repo,
        label: 'ANS Readiness',
        value: `${scored.score}/100 (${scored.grade})`,
        accent: accentForScore(scored.score),
      });
    } else {
      badges.push({
        owner,
        repo,
        label: hasRecipe ? 'ANS Readiness' : 'Awesome ANS',
        value: hasRecipe ? 'recipe tested' : 'listed',
        accent: hasRecipe ? '#0f766e' : '#334155',
      });
    }
  }

  return badges;
}

function fallbackBadges(): RepoBadge[] {
  return FALLBACK_REPOS.map(([owner, repo]) => ({
    owner,
    repo,
    label: 'Awesome ANS',
    value: 'listed',
    accent: '#334155',
  }));
}

export async function loadCatalogBadges(
  syncCatalog = false,
): Promise<RepoBadge[]> {
  if (syncCatalog) {
    try {
      const response = await fetch(CATALOG_URL, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        const parsed = (await response.json()) as CatalogFeed;
        const badges = parseCatalogBadges(parsed);
        if (badges.length > 0) return badges;
      }
    } catch {
      // Fall back cleanly if the upstream catalog is unreachable during build.
    }
  }

  return fallbackBadges();
}
