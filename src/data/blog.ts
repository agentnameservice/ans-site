export type BlogProject = 'ANS' | 'Trust Index';
export type BlogTopic = 'Interoperability';
export type BlogCategory =
  | 'integration-spotlight'
  | 'technical-tutorial'
  | 'engineering-deep-dive'
  | 'research-standards'
  | 'community-update'
  | 'official-announcement';

export type ContributionType =
  | 'connector'
  | 'catalog-listing'
  | 'ans-pr'
  | 'implementation'
  | 'inline-example'
  | 'original-analysis'
  | 'proposal'
  | 'project-record'
  | 'authorization';

export interface BlogContribution {
  type: ContributionType;
  relationship: string;
  url?: string;
  section?: string;
  mode?: 'review';
}

export interface BlogImplementation {
  repository: string;
  ref: string;
}

export interface BlogCover {
  src: string;
  alt: string;
}

export interface BlogArticle {
  slug: string;
  sourcePath: string;
  title: string;
  summary: string;
  date: string;
  updated?: string;
  author: string;
  affiliation?: string;
  authorUrl?: string;
  category: BlogCategory;
  contributions: BlogContribution[];
  implementation?: BlogImplementation;
  readinessReport?: string;
  projects: [BlogProject, ...BlogProject[]];
  topics?: BlogTopic[];
  cover?: BlogCover;
  body: string;
  headings: { level: number; text: string; id: string }[];
  html: string;
}

export interface ValidationIssue {
  file: string;
  field: string;
  reason: string;
  remedy: string;
}

export interface LoadBlogOptions {
  dir?: string;
  today?: string;
  allowFutureDates?: boolean;
  publicDir?: string;
}

export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  'integration-spotlight',
  'technical-tutorial',
  'engineering-deep-dive',
  'research-standards',
  'community-update',
  'official-announcement',
];

const VALID_PROJECTS = new Set<string>(['ANS', 'Trust Index']);
const VALID_TOPICS = new Set<string>(['Interoperability']);
const VALID_CONTRIBUTION_TYPES = new Set<string>([
  'connector',
  'catalog-listing',
  'ans-pr',
  'implementation',
  'inline-example',
  'original-analysis',
  'proposal',
  'project-record',
  'authorization',
]);
const ALLOWED_ROOT_KEYS = new Set<string>([
  'title',
  'summary',
  'date',
  'updated',
  'author',
  'affiliation',
  'authorUrl',
  'category',
  'contributions',
  'implementation',
  'readinessReport',
  'projects',
  'topics',
  'cover',
]);
const FORBIDDEN_SECRET_KEYS = new Set<string>([
  'email',
  'token',
  'verified',
  'approved',
  'override',
  'skipCheck',
  'ciOverride',
]);
const RESERVED_SLUGS = new Set<string>(['submit', 'index', 'tag', 'tags']);
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FULL_SHA_RE = /^[0-9a-f]{40}$/i;
const GITHUB_PR_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/([1-9]\d*)$/;
const GITHUB_REPO_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/;
const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function extOf(path: string): string {
  const dot = path.lastIndexOf('.');
  return dot === -1 ? '' : path.slice(dot).toLowerCase();
}

export const CATEGORY_ALLOWED_CONTRIBUTION_TYPES: Record<
  BlogCategory,
  readonly ContributionType[]
> = {
  'integration-spotlight': ['connector', 'catalog-listing'],
  'technical-tutorial': ['inline-example', 'implementation', 'ans-pr'],
  'engineering-deep-dive': ['ans-pr', 'connector', 'implementation'],
  'research-standards': ['original-analysis', 'proposal'],
  'community-update': ['project-record'],
  'official-announcement': ['authorization'],
};

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replaceAll(/[`*_~[\]()]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
}

export function isValidCalendarDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseGitHubPrUrl(
  raw: string,
): { owner: string; repo: string; number: number } | null {
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'github.com' ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      parsed.port
    ) {
      return null;
    }
    const m = GITHUB_PR_RE.exec(parsed.href);
    if (!m) return null;
    const num = Number(m[3]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return { owner: m[1], repo: m[2], number: num };
  } catch {
    return null;
  }
}

export function parseGitHubRepoUrl(
  raw: string,
): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'github.com' ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      parsed.port
    ) {
      return null;
    }
    const normalized = parsed.href.replace(/\/$/, '');
    const m = GITHUB_REPO_RE.exec(normalized);
    if (!m || m[2].endsWith('.git')) return null;
    return { owner: m[1], repo: m[2] };
  } catch {
    return null;
  }
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function parseScalar(raw: string): unknown {
  const s = raw.trim();
  if (s === '') return '';
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null') return null;
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s);
      } catch {
        return s.slice(1, -1);
      }
    }
    return s.slice(1, -1).replaceAll("''", "'");
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    const items: unknown[] = [];
    let cur = '';
    let quote: string | null = null;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (quote) {
        cur += ch;
        if (ch === quote && inner[i - 1] !== '\\') quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === ',') {
        items.push(parseScalar(cur));
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== '') items.push(parseScalar(cur));
    return items;
  }
  return s;
}

export function parseFrontmatterYaml(
  yamlText: string,
  file: string,
): { data: Record<string, unknown>; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const data: Record<string, unknown> = {};
  const lines = yamlText.replaceAll('\r\n', '\n').split('\n');

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      i++;
      continue;
    }
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent !== 0) {
      issues.push({
        file,
        field: `frontmatter:line ${i + 1}`,
        reason: 'Unexpected indentation in frontmatter.',
        remedy: 'Align top-level YAML keys at column 0.',
      });
      i++;
      continue;
    }
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) {
      issues.push({
        file,
        field: `frontmatter:line ${i + 1}`,
        reason: `Malformed YAML line "${trimmed}".`,
        remedy: 'Use "key: value" syntax in YAML frontmatter.',
      });
      i++;
      continue;
    }
    const key = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 1).trim();

    if (Object.prototype.hasOwnProperty.call(data, key)) {
      issues.push({
        file,
        field: key,
        reason: `Duplicate frontmatter key "${key}".`,
        remedy: `Keep only one "${key}" entry in frontmatter.`,
      });
    }

    if (rest !== '') {
      data[key] = parseScalar(rest);
      i++;
      continue;
    }

    // Block sequence or nested mapping
    i++;
    const blockLines: { indent: number; text: string; lineNo: number }[] = [];
    while (i < lines.length) {
      const nextRaw = lines[i];
      const nextTrim = nextRaw.trim();
      if (!nextTrim || nextTrim.startsWith('#')) {
        i++;
        continue;
      }
      const nextIndent = nextRaw.length - nextRaw.trimStart().length;
      if (nextIndent === 0) break;
      blockLines.push({ indent: nextIndent, text: nextTrim, lineNo: i + 1 });
      i++;
    }

    if (blockLines.length === 0) {
      data[key] = null;
      continue;
    }

    if (blockLines[0].text.startsWith('-')) {
      const arr: unknown[] = [];
      let b = 0;
      while (b < blockLines.length) {
        const entry = blockLines[b];
        if (!entry.text.startsWith('-')) {
          issues.push({
            file,
            field: `${key}:line ${entry.lineNo}`,
            reason: 'Expected list item starting with "-".',
            remedy: `Format "${key}" as a YAML list.`,
          });
          b++;
          continue;
        }
        const afterDash = entry.text.slice(1).trim();
        const itemIndent = entry.indent;
        if (
          afterDash.includes(':') &&
          !afterDash.startsWith('"') &&
          !afterDash.startsWith("'")
        ) {
          const obj: Record<string, unknown> = {};
          const ci = afterDash.indexOf(':');
          obj[afterDash.slice(0, ci).trim()] = parseScalar(
            afterDash.slice(ci + 1),
          );
          b++;
          while (
            b < blockLines.length &&
            blockLines[b].indent > itemIndent &&
            !blockLines[b].text.startsWith('-')
          ) {
            const sub = blockLines[b].text;
            const sci = sub.indexOf(':');
            if (sci !== -1) {
              const sk = sub.slice(0, sci).trim();
              if (Object.prototype.hasOwnProperty.call(obj, sk)) {
                issues.push({
                  file,
                  field: `${key}[${arr.length}].${sk}`,
                  reason: `Duplicate key "${sk}" in list item.`,
                  remedy: `Remove duplicate "${sk}" key.`,
                });
              }
              obj[sk] = parseScalar(sub.slice(sci + 1));
            }
            b++;
          }
          arr.push(obj);
        } else {
          arr.push(parseScalar(afterDash));
          b++;
        }
      }
      data[key] = arr;
    } else {
      const obj: Record<string, unknown> = {};
      for (const entry of blockLines) {
        const ci = entry.text.indexOf(':');
        if (ci === -1) {
          issues.push({
            file,
            field: `${key}:line ${entry.lineNo}`,
            reason: `Malformed nested YAML line "${entry.text}".`,
            remedy: 'Use "key: value" inside nested mappings.',
          });
          continue;
        }
        const sk = entry.text.slice(0, ci).trim();
        if (Object.prototype.hasOwnProperty.call(obj, sk)) {
          issues.push({
            file,
            field: `${key}.${sk}`,
            reason: `Duplicate nested key "${sk}".`,
            remedy: `Remove duplicate "${sk}" key.`,
          });
        }
        obj[sk] = parseScalar(entry.text.slice(ci + 1));
      }
      data[key] = obj;
    }
  }

  return { data, issues };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function validateAndRenderInline(
  text: string,
  file: string,
  issues: ValidationIssue[],
): string {
  // Reject raw HTML tags outside inline code spans
  const parts = text.split(/(`[^`]+`)/g);
  return parts
    .map((segment) => {
      if (
        segment.startsWith('`') &&
        segment.endsWith('`') &&
        segment.length >= 2
      ) {
        return `<code>${escapeHtml(segment.slice(1, -1))}</code>`;
      }
      if (/<\/?[a-zA-Z][^>]*>/.test(segment)) {
        issues.push({
          file,
          field: 'body',
          reason: `Raw HTML markup is not allowed in articles ("${segment.match(/<\/?[a-zA-Z][^>]*>/)?.[0]}").`,
          remedy: 'Use declarative Markdown syntax instead of raw HTML.',
        });
      }

      let out = escapeHtml(segment);
      // Images: ![alt](src)
      out = out.replaceAll(
        /!\[([^\]]*)\]\(([^)\s]+)\)/g,
        (_m, alt: string, src: string) => {
          if (!alt.trim()) {
            issues.push({
              file,
              field: 'body',
              reason: `Image "${src}" is missing descriptive alt text.`,
              remedy:
                'Provide non-empty alt text: ![Description](/images/blog/...).',
            });
          }
          if (!src.startsWith('/images/blog/')) {
            issues.push({
              file,
              field: 'body',
              reason: `Image "${src}" must be a local asset under /images/blog/.`,
              remedy:
                'Store rights-cleared local images under public/images/blog/ and reference them as /images/blog/<file>.',
            });
          }
          return `<img src="${src}" alt="${alt}" loading="lazy">`;
        },
      );

      // Links: [label](href)
      out = out.replaceAll(
        /\[([^\]]+)\]\(([^)\s]+)\)/g,
        (_m, label: string, href: string) => {
          const decodedHref = href.replaceAll('&amp;', '&');
          const safe =
            decodedHref.startsWith('https://') ||
            decodedHref.startsWith('/') ||
            decodedHref.startsWith('./') ||
            decodedHref.startsWith('../') ||
            decodedHref.startsWith('#');
          if (!safe) {
            issues.push({
              file,
              field: 'body',
              reason: `Unsafe or non-HTTPS link destination "${decodedHref}".`,
              remedy:
                'Use https:// for external links or a relative/fragment internal path.',
            });
          }
          return `<a href="${href}">${label}</a>`;
        },
      );

      out = out.replaceAll(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      out = out.replaceAll(/\*([^*]+)\*/g, '<em>$1</em>');
      return out;
    })
    .join('');
}

export function renderMarkdownBody(
  body: string,
  file: string,
  issues: ValidationIssue[],
): { html: string; headings: { level: number; text: string; id: string }[] } {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const headings: { level: number; text: string; id: string }[] = [];
  const usedIds = new Set<string>();
  const htmlParts: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Reject MDX import/export statements
    if (/^(?:import|export)\s+/.test(trimmed)) {
      issues.push({
        file,
        field: 'body',
        reason:
          'MDX import/export statements are not permitted in plain Markdown articles.',
        remedy:
          'Remove executable import/export statements and use plain Markdown.',
      });
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines: string[] = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        if (lines[i].trim() === '```') {
          closed = true;
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      if (!closed) {
        issues.push({
          file,
          field: 'body',
          reason: 'Unclosed fenced code block.',
          remedy: 'Close every ``` code fence with a matching ``` line.',
        });
      }
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      htmlParts.push(
        `<pre><code${cls}>${escapeHtml(codeLines.join('\n'))}</code></pre>`,
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (level === 1) {
        issues.push({
          file,
          field: 'body',
          reason:
            'Article body must not contain an H1 ("# Heading"); the page title is rendered as the single H1.',
          remedy:
            'Use "## Heading" (H2) or "### Subheading" (H3) in the article body.',
        });
      }
      let baseId = slugifyHeading(text) || 'section';
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix++}`;
      }
      usedIds.add(id);
      headings.push({ level, text, id });
      htmlParts.push(
        `<h${level} id="${id}">${validateAndRenderInline(text, file, issues)}</h${level}>`,
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      htmlParts.push(
        `<blockquote><p>${validateAndRenderInline(quoteLines.join(' '), file, issues)}</p></blockquote>`,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(
          `<li>${validateAndRenderInline(lines[i].trim().replace(/^[-*]\s+/, ''), file, issues)}</li>`,
        );
        i++;
      }
      htmlParts.push(`<ul>${listItems.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(
          `<li>${validateAndRenderInline(lines[i].trim().replace(/^\d+\.\s+/, ''), file, issues)}</li>`,
        );
        i++;
      }
      htmlParts.push(`<ol>${listItems.join('')}</ol>`);
      continue;
    }

    // Reference-style links check: [id]: url
    const refMatch = /^\[([^\]]+)\]:\s*(\S+)/.exec(trimmed);
    if (refMatch) {
      const href = refMatch[2];
      const safe =
        href.startsWith('https://') ||
        href.startsWith('/') ||
        href.startsWith('./') ||
        href.startsWith('../') ||
        href.startsWith('#');
      if (!safe) {
        issues.push({
          file,
          field: 'body',
          reason: `Unsafe reference link destination "${href}".`,
          remedy: 'Use https:// or a safe relative path for reference links.',
        });
      }
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^#{1,6}\s+/.test(lines[i].trim()) &&
      !/^```/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('> ')
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    htmlParts.push(
      `<p>${validateAndRenderInline(paraLines.join(' '), file, issues)}</p>`,
    );
  }

  return { html: htmlParts.join('\n'), headings };
}

export function parseAndValidateArticle(
  rawContent: string,
  fileName: string,
  options: {
    sourcePath?: string;
    today?: string;
    allowFutureDates?: boolean;
    publicDir?: string;
  } = {},
): { article: BlogArticle | null; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const file = options.sourcePath ?? fileName;
  const today = options.today ?? new Date().toISOString().slice(0, 10);

  if (!fileName.endsWith('.md')) {
    issues.push({
      file,
      field: 'filename',
      reason: 'Articles must be plain .md files.',
      remedy: 'Rename the file to lowercase-slug.md.',
    });
  }
  const slug = fileName.replace(/\.md$/, '');
  if (!SLUG_RE.test(slug)) {
    issues.push({
      file,
      field: 'filename',
      reason: `Invalid slug "${slug}".`,
      remedy:
        'Use lowercase ASCII letters, digits, and single hyphens (for example, local-ans-check.md).',
    });
  } else if (RESERVED_SLUGS.has(slug)) {
    issues.push({
      file,
      field: 'filename',
      reason: `Slug "${slug}" is reserved.`,
      remedy:
        'Choose a descriptive slug other than submit, index, tag, or tags.',
    });
  }

  const normalized = rawContent.replaceAll('\r\n', '\n');
  if (!normalized.startsWith('---\n')) {
    issues.push({
      file,
      field: 'frontmatter',
      reason: 'Missing YAML frontmatter delimited by --- lines.',
      remedy:
        'Start the file with --- followed by required metadata fields and a closing --- line.',
    });
    return { article: null, issues };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    issues.push({
      file,
      field: 'frontmatter',
      reason: 'Unclosed YAML frontmatter block.',
      remedy: 'Close frontmatter with a --- line before the article body.',
    });
    return { article: null, issues };
  }

  const yamlText = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const { data, issues: yamlIssues } = parseFrontmatterYaml(yamlText, file);
  issues.push(...yamlIssues);

  // Reject unknown or forbidden keys
  for (const key of Object.keys(data)) {
    if (FORBIDDEN_SECRET_KEYS.has(key)) {
      issues.push({
        file,
        field: key,
        reason: `Frontmatter key "${key}" is forbidden (no emails, tokens, or verification overrides).`,
        remedy: `Remove "${key}" from frontmatter.`,
      });
    } else if (!ALLOWED_ROOT_KEYS.has(key)) {
      issues.push({
        file,
        field: key,
        reason: `Unknown frontmatter key "${key}".`,
        remedy: `Remove "${key}" or use one of the documented keys.`,
      });
    }
  }

  const reqStr = (field: string): string => {
    const v = data[field];
    if (typeof v !== 'string' || !v.trim()) {
      issues.push({
        file,
        field,
        reason: `Missing or blank required field "${field}".`,
        remedy: `Add a non-empty string for "${field}".`,
      });
      return '';
    }
    return v.trim();
  };

  const title = reqStr('title');
  const summary = reqStr('summary');
  const date = reqStr('date');
  const author = reqStr('author');
  const categoryRaw = reqStr('category');

  if (date) {
    if (!isValidCalendarDate(date)) {
      issues.push({
        file,
        field: 'date',
        reason: `Invalid calendar date "${date}".`,
        remedy: 'Use a real quoted ISO calendar date in YYYY-MM-DD format.',
      });
    } else if (!options.allowFutureDates && date > today) {
      issues.push({
        file,
        field: 'date',
        reason: `Publication date "${date}" is in the future (today is ${today}).`,
        remedy:
          'Set date to today or an earlier publication date before merge.',
      });
    }
  }

  let updated: string | undefined;
  if (data.updated !== undefined) {
    if (
      typeof data.updated !== 'string' ||
      !isValidCalendarDate(data.updated)
    ) {
      issues.push({
        file,
        field: 'updated',
        reason: `Invalid updated date "${String(data.updated)}".`,
        remedy: 'Use a real YYYY-MM-DD date on or after publication date.',
      });
    } else {
      updated = data.updated;
      if (date && updated < date) {
        issues.push({
          file,
          field: 'updated',
          reason: `Updated date "${updated}" precedes publication date "${date}".`,
          remedy: 'Set updated to a date on or after date.',
        });
      }
      if (!options.allowFutureDates && updated > today) {
        issues.push({
          file,
          field: 'updated',
          reason: `Updated date "${updated}" is in the future.`,
          remedy: 'Set updated to today or earlier.',
        });
      }
    }
  }

  let affiliation: string | undefined;
  if (data.affiliation !== undefined) {
    if (typeof data.affiliation !== 'string' || !data.affiliation.trim()) {
      issues.push({
        file,
        field: 'affiliation',
        reason:
          'Optional affiliation must be a non-empty string when provided.',
        remedy: 'Provide an organization/project name or omit affiliation.',
      });
    } else {
      affiliation = data.affiliation.trim();
    }
  }

  let authorUrl: string | undefined;
  if (data.authorUrl !== undefined) {
    if (typeof data.authorUrl !== 'string' || !isSafeHttpsUrl(data.authorUrl)) {
      issues.push({
        file,
        field: 'authorUrl',
        reason: 'Optional authorUrl must be a public https:// URL.',
        remedy: 'Use an https:// profile URL or omit authorUrl.',
      });
    } else {
      authorUrl = data.authorUrl;
    }
  }

  const category = BLOG_CATEGORIES.includes(categoryRaw as BlogCategory)
    ? (categoryRaw as BlogCategory)
    : null;
  if (categoryRaw && !category) {
    issues.push({
      file,
      field: 'category',
      reason: `Unsupported category "${categoryRaw}".`,
      remedy: `Choose one of: ${BLOG_CATEGORIES.join(', ')}.`,
    });
  }

  // Projects
  const projects: BlogProject[] = [];
  if (!Array.isArray(data.projects) || data.projects.length === 0) {
    issues.push({
      file,
      field: 'projects',
      reason: 'Missing or empty projects list.',
      remedy:
        'Specify at least one project: ["ANS"] or ["ANS", "Trust Index"].',
    });
  } else {
    const seen = new Set<string>();
    for (const p of data.projects) {
      if (typeof p !== 'string' || !VALID_PROJECTS.has(p)) {
        issues.push({
          file,
          field: 'projects',
          reason: `Unknown project "${String(p)}".`,
          remedy: 'Use "ANS" and/or "Trust Index".',
        });
      } else if (!seen.has(p)) {
        seen.add(p);
        projects.push(p as BlogProject);
      }
    }
  }

  // Topics
  let topics: BlogTopic[] | undefined;
  if (data.topics !== undefined) {
    if (!Array.isArray(data.topics)) {
      issues.push({
        file,
        field: 'topics',
        reason: 'topics must be a list when provided.',
        remedy: 'Use topics: ["Interoperability"] or omit topics.',
      });
    } else {
      topics = [];
      for (const t of data.topics) {
        if (typeof t !== 'string' || !VALID_TOPICS.has(t)) {
          issues.push({
            file,
            field: 'topics',
            reason: `Unknown topic "${String(t)}".`,
            remedy: 'Use supported topics: "Interoperability".',
          });
        } else {
          topics.push(t as BlogTopic);
        }
      }
    }
  }

  // Implementation
  let implementation: BlogImplementation | undefined;
  if (data.implementation !== undefined) {
    if (
      typeof data.implementation !== 'object' ||
      data.implementation === null ||
      Array.isArray(data.implementation)
    ) {
      issues.push({
        file,
        field: 'implementation',
        reason: 'implementation must be an object with repository and ref.',
        remedy:
          'Provide implementation.repository (GitHub HTTPS URL) and implementation.ref (40-char commit SHA).',
      });
    } else {
      const implObj = data.implementation as Record<string, unknown>;
      for (const k of Object.keys(implObj)) {
        if (k !== 'repository' && k !== 'ref') {
          issues.push({
            file,
            field: `implementation.${k}`,
            reason: `Unknown implementation property "${k}".`,
            remedy: 'Only repository and ref are allowed under implementation.',
          });
        }
      }
      const repo =
        typeof implObj.repository === 'string' ? implObj.repository.trim() : '';
      const ref = typeof implObj.ref === 'string' ? implObj.ref.trim() : '';
      if (!parseGitHubRepoUrl(repo)) {
        issues.push({
          file,
          field: 'implementation.repository',
          reason: `Invalid public GitHub repository URL "${repo}".`,
          remedy:
            'Use https://github.com/<owner>/<repo> without .git, query strings, or userinfo.',
        });
      }
      if (!FULL_SHA_RE.test(ref)) {
        issues.push({
          file,
          field: 'implementation.ref',
          reason: `Invalid commit SHA "${ref}".`,
          remedy: 'Pin a full 40-character hexadecimal Git commit SHA.',
        });
      }
      if (parseGitHubRepoUrl(repo) && FULL_SHA_RE.test(ref)) {
        implementation = { repository: repo.replace(/\/$/, ''), ref };
      }
    }
  }

  // Optional readinessReport
  let readinessReport: string | undefined;
  if (data.readinessReport !== undefined) {
    if (
      typeof data.readinessReport !== 'string' ||
      !isSafeHttpsUrl(data.readinessReport)
    ) {
      issues.push({
        file,
        field: 'readinessReport',
        reason:
          'Optional readinessReport must be a public https:// artifact URL.',
        remedy:
          'Provide an https:// URL to a public readiness artifact or omit readinessReport.',
      });
    } else {
      readinessReport = data.readinessReport;
    }
  }

  // Optional cover image
  let cover: BlogCover | undefined;
  if (data.cover !== undefined) {
    if (
      typeof data.cover !== 'object' ||
      data.cover === null ||
      Array.isArray(data.cover)
    ) {
      issues.push({
        file,
        field: 'cover',
        reason: 'cover must be an object with src and alt.',
        remedy: 'Provide cover.src (/images/blog/<file>) and cover.alt.',
      });
    } else {
      const cObj = data.cover as Record<string, unknown>;
      const src = typeof cObj.src === 'string' ? cObj.src.trim() : '';
      const alt = typeof cObj.alt === 'string' ? cObj.alt.trim() : '';
      if (
        !src.startsWith('/images/blog/') ||
        !ALLOWED_IMAGE_EXTS.has(extOf(src))
      ) {
        issues.push({
          file,
          field: 'cover.src',
          reason: `Invalid cover image path "${src}".`,
          remedy:
            'Place a .png, .jpg, .jpeg, or .webp image under public/images/blog/ and reference it as /images/blog/<file>.',
        });
      }
      if (!alt) {
        issues.push({
          file,
          field: 'cover.alt',
          reason: 'Cover image requires descriptive alt text.',
          remedy: 'Add cover.alt describing the image.',
        });
      }
      if (src && alt) cover = { src, alt };
    }
  }

  // Body parsing (done before contribution section checks)
  if (!body) {
    issues.push({
      file,
      field: 'body',
      reason: 'Article body is empty.',
      remedy: 'Write the Markdown article body below the frontmatter.',
    });
  }
  const { html, headings } = renderMarkdownBody(body, file, issues);
  const headingTexts = new Set(headings.map((h) => h.text));

  // Contributions array
  const contributions: BlogContribution[] = [];
  if (!Array.isArray(data.contributions) || data.contributions.length === 0) {
    issues.push({
      file,
      field: 'contributions',
      reason: 'contributions must be a non-empty list of evidence entries.',
      remedy:
        'Add at least one contribution entry matching your article category.',
    });
  } else {
    const seenUrls = new Set<string>();
    const allowedForCategory = category
      ? new Set(CATEGORY_ALLOWED_CONTRIBUTION_TYPES[category])
      : null;

    data.contributions.forEach((rawEntry, idx) => {
      const prefix = `contributions[${idx}]`;
      if (
        typeof rawEntry !== 'object' ||
        rawEntry === null ||
        Array.isArray(rawEntry)
      ) {
        issues.push({
          file,
          field: prefix,
          reason: 'Contribution entry must be a YAML object.',
          remedy: 'Provide type, relationship, and required evidence fields.',
        });
        return;
      }
      const entry = rawEntry as Record<string, unknown>;
      for (const k of Object.keys(entry)) {
        if (!['type', 'relationship', 'url', 'section', 'mode'].includes(k)) {
          issues.push({
            file,
            field: `${prefix}.${k}`,
            reason: `Unknown contribution property "${k}".`,
            remedy:
              'Remove unrecognized properties from the contribution entry.',
          });
        }
      }

      const type = typeof entry.type === 'string' ? entry.type.trim() : '';
      const relationship =
        typeof entry.relationship === 'string' ? entry.relationship.trim() : '';

      if (!VALID_CONTRIBUTION_TYPES.has(type)) {
        issues.push({
          file,
          field: `${prefix}.type`,
          reason: `Unknown contribution type "${type}".`,
          remedy: 'Use a documented contribution type for your category.',
        });
        return;
      }
      if (!relationship) {
        issues.push({
          file,
          field: `${prefix}.relationship`,
          reason: 'Missing relationship description.',
          remedy:
            'Briefly describe how you or your named team contributed to the cited work.',
        });
      }
      if (
        allowedForCategory &&
        !allowedForCategory.has(type as ContributionType)
      ) {
        issues.push({
          file,
          field: `${prefix}.type`,
          reason: `Contribution type "${type}" does not qualify for category "${category}".`,
          remedy: `Use one of: ${[...allowedForCategory].join(', ')}.`,
        });
      }

      const parsed: BlogContribution = {
        type: type as ContributionType,
        relationship,
      };

      if (
        type === 'connector' ||
        type === 'catalog-listing' ||
        type === 'ans-pr'
      ) {
        const rawUrl = typeof entry.url === 'string' ? entry.url.trim() : '';
        const pr = parseGitHubPrUrl(rawUrl);
        if (!pr) {
          issues.push({
            file,
            field: `${prefix}.url`,
            reason: `Invalid GitHub PR URL "${rawUrl}".`,
            remedy:
              'Provide an exact https://github.com/<owner>/<repo>/pull/<number> URL.',
          });
        } else {
          if (
            type === 'connector' &&
            (pr.owner !== 'agentnameservice' || pr.repo !== 'ans-connectors')
          ) {
            issues.push({
              file,
              field: `${prefix}.url`,
              reason:
                'connector evidence must point to https://github.com/agentnameservice/ans-connectors/pull/<number>.',
              remedy: 'Link a merged PR in agentnameservice/ans-connectors.',
            });
          } else if (
            type === 'catalog-listing' &&
            (pr.owner !== 'agentnameservice' || pr.repo !== 'awesome-ans')
          ) {
            issues.push({
              file,
              field: `${prefix}.url`,
              reason:
                'catalog-listing evidence must point to https://github.com/agentnameservice/awesome-ans/pull/<number>.',
              remedy: 'Link a merged PR in agentnameservice/awesome-ans.',
            });
          } else if (type === 'ans-pr' && pr.owner !== 'agentnameservice') {
            issues.push({
              file,
              field: `${prefix}.url`,
              reason:
                'ans-pr evidence must point to an official agentnameservice repository PR.',
              remedy:
                'Link a merged PR under https://github.com/agentnameservice/<repo>/pull/<number>.',
            });
          }
          if (seenUrls.has(rawUrl)) {
            issues.push({
              file,
              field: `${prefix}.url`,
              reason: `Duplicate contribution URL "${rawUrl}".`,
              remedy: 'Remove duplicate contribution entries.',
            });
          }
          seenUrls.add(rawUrl);
          parsed.url = rawUrl;
        }
      } else if (type === 'implementation') {
        if (!implementation) {
          issues.push({
            file,
            field: 'implementation',
            reason:
              'Contribution type "implementation" requires root implementation.repository and implementation.ref.',
            remedy:
              'Add implementation.repository and implementation.ref at the top level of frontmatter.',
          });
        }
      } else if (type === 'inline-example' || type === 'original-analysis') {
        const sec =
          typeof entry.section === 'string' ? entry.section.trim() : '';
        if (!sec) {
          issues.push({
            file,
            field: `${prefix}.section`,
            reason: `Contribution type "${type}" requires a section heading name.`,
            remedy:
              'Set section to the exact Markdown heading text containing the exercise or analysis.',
          });
        } else if (!headingTexts.has(sec)) {
          issues.push({
            file,
            field: `${prefix}.section`,
            reason: `Referenced section heading "${sec}" does not exist in the article body.`,
            remedy: `Add "## ${sec}" in the article body or fix the section name.`,
          });
        } else {
          parsed.section = sec;
        }
      } else if (type === 'proposal' || type === 'project-record') {
        const rawUrl = typeof entry.url === 'string' ? entry.url.trim() : '';
        if (!isSafeHttpsUrl(rawUrl)) {
          issues.push({
            file,
            field: `${prefix}.url`,
            reason: `Contribution type "${type}" requires a public https:// URL.`,
            remedy:
              'Provide a public https:// link to the proposal or project record.',
          });
        } else {
          parsed.url = rawUrl;
        }
      } else if (type === 'authorization') {
        const rawUrl = typeof entry.url === 'string' ? entry.url.trim() : '';
        const mode = typeof entry.mode === 'string' ? entry.mode.trim() : '';
        if (!rawUrl && mode !== 'review') {
          issues.push({
            file,
            field: prefix,
            reason:
              'authorization requires either a public record url or mode: review.',
            remedy:
              'Provide url: "https://..." or mode: review for independent reviewer confirmation.',
          });
        } else {
          if (rawUrl) {
            if (!isSafeHttpsUrl(rawUrl)) {
              issues.push({
                file,
                field: `${prefix}.url`,
                reason: 'authorization url must be a public https:// URL.',
                remedy: 'Use a public https:// record URL.',
              });
            } else {
              parsed.url = rawUrl;
            }
          }
          if (mode === 'review') parsed.mode = 'review';
        }
      }

      contributions.push(parsed);
    });
  }

  // Spotlight ALWAYS requires root implementation.repository and implementation.ref
  if (category === 'integration-spotlight' && !implementation) {
    issues.push({
      file,
      field: 'implementation',
      reason:
        'integration-spotlight articles always require implementation.repository and implementation.ref.',
      remedy:
        'Add a public GitHub repository URL and full 40-character commit SHA under implementation.',
    });
  }

  if (issues.length > 0 || !category || projects.length === 0) {
    return { article: null, issues };
  }

  return {
    article: {
      slug,
      sourcePath: file,
      title,
      summary,
      date,
      updated,
      author,
      affiliation,
      authorUrl,
      category,
      contributions,
      implementation,
      readinessReport,
      projects: projects as [BlogProject, ...BlogProject[]],
      topics,
      cover,
      body,
      headings,
      html,
    },
    issues: [],
  };
}

export function loadBlogArticlesFromRecord(
  files: Record<string, string>,
  options: { today?: string; allowFutureDates?: boolean } = {},
): BlogArticle[] {
  const articles: BlogArticle[] = [];
  const allIssues: ValidationIssue[] = [];
  const slugs = new Set<string>();

  for (const [key, raw] of Object.entries(files)) {
    const fileName = key.split('/').pop() ?? key;
    if (fileName.startsWith('.') || fileName === 'README.md') continue;
    const { article, issues } = parseAndValidateArticle(raw, fileName, {
      sourcePath: `src/content/blog/${fileName}`,
      today: options.today,
      allowFutureDates: options.allowFutureDates,
    });
    allIssues.push(...issues);
    if (article) {
      if (slugs.has(article.slug)) {
        allIssues.push({
          file: article.sourcePath,
          field: 'filename',
          reason: `Duplicate article slug "${article.slug}".`,
          remedy: 'Use a unique lowercase filename for each article.',
        });
      } else {
        slugs.add(article.slug);
        articles.push(article);
      }
    }
  }

  if (allIssues.length > 0) {
    const formatted = allIssues
      .map((i) => `${i.file} · ${i.field} · ${i.reason} Fix: ${i.remedy}`)
      .join('\n');
    throw new Error(`Blog validation failed:\n${formatted}`);
  }

  return articles.toSorted(
    (a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
  );
}

export function formatBlogDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export const CATEGORY_LABELS: Record<BlogCategory, string> = {
  'integration-spotlight': 'Integration spotlight',
  'technical-tutorial': 'Technical tutorial',
  'engineering-deep-dive': 'Engineering deep dive',
  'research-standards': 'Research & standards',
  'community-update': 'Community update',
  'official-announcement': 'Official announcement',
};
