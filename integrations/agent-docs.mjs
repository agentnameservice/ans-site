import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import TurndownService from 'turndown';

const entities = { amp: '&', lt: '<', gt: '>', quot: '"' };

export const decodeEntities = (text) =>
  text.replace(
    /&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot));/gi,
    (_, hex, decimal, name) =>
      name
        ? entities[name.toLowerCase()]
        : String.fromCodePoint(parseInt(hex ?? decimal, hex ? 16 : 10)),
  );

export const isIndexable = (html) =>
  !/http-equiv="refresh"/i.test(html) &&
  !/<meta name="robots" content="noindex"/i.test(html);

export const pageMeta = (html) => {
  const read = (pattern) => decodeEntities(html.match(pattern)[1]);
  const site = read(/<meta property="og:site_name" content="([^"]*)"/);
  const title = read(/<title>(.*?)<\/title>/s);
  const suffix = ` · ${site}`;
  return {
    site,
    url: read(/<link rel="canonical" href="([^"]+)"/),
    title: title.endsWith(suffix) ? title.slice(0, -suffix.length) : title,
    description: read(/<meta name="description" content="([^"]*)"/),
    keywords: decodeEntities(
      html.match(/<meta name="keywords" content="([^"]*)"/)?.[1] ?? '',
    ),
  };
};

const adjacentInline =
  /<pre\b.*?<\/pre>|(<\/(?:a|span|time)>)(<(?:a|span|time)\b)/gs;

const singleLine = (text) => text.replace(/\s+/g, ' ').trim();

export const toMarkdown = (html, pageUrl) => {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
  });
  turndown.remove((node) =>
    node.matches(
      'script, [data-event-countdown], [data-notice-countdown], [data-inline-countdown]',
    ),
  );
  turndown.addRule('singleLineHeading', {
    filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    replacement: (content, node) => {
      const marker = node.closest('a')
        ? ''
        : `${'#'.repeat(node.nodeName[1])} `;
      return `\n\n${marker}${singleLine(content)}\n\n`;
    },
  });
  turndown.addRule('absoluteLink', {
    filter: (node) => node.nodeName === 'A' && node.hasAttribute('href'),
    replacement: (content, node) => {
      const text = singleLine(content);
      if (!text) return '';
      const target = new URL(node.getAttribute('href'), pageUrl).href;
      const link = `[${text}](${target.replace(/[\\()]/g, '\\$&')})`;
      return content.includes('\n') ? `\n\n${link}\n\n` : link;
    },
  });
  turndown.addRule('tableCell', {
    filter: ['th', 'td'],
    replacement: (content) =>
      ` ${singleLine(content).replaceAll('|', '\\|')} |`,
  });
  turndown.addRule('tableSection', {
    filter: ['thead', 'tbody'],
    replacement: (content) => content,
  });
  turndown.addRule('tableRow', {
    filter: 'tr',
    replacement: (content, node) => {
      const divider =
        node.parentNode.nodeName === 'THEAD'
          ? `\n|${' --- |'.repeat(node.cells.length)}`
          : '';
      return `\n|${content}${divider}`;
    },
  });
  const main = html
    .match(/<main id="main">(.*)<\/main>/s)[1]
    .replace(adjacentInline, (match, close, open) =>
      close ? `${close} ${open}` : match,
    );
  return `${turndown.turndown(main)}\n`;
};

export const llmsTxt = (home, pages) =>
  `${[
    `# ${home.site}`,
    `> ${home.description}`,
    ...(home.keywords ? [`Keywords: ${home.keywords}`] : []),
    'A Markdown version of every page listed here is available at the linked `index.md` URL.',
    '## Pages',
    pages
      .map(
        ({ url, title, description }) =>
          `- [${title}](${url}index.md): ${description}`,
      )
      .join('\n'),
  ].join('\n\n')}\n`;

const writeAgentDocs = (out) => {
  const read = (file) => readFileSync(join(out, file), 'utf8');
  const pages = new Map();
  for (const file of readdirSync(out, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const html = read(file);
    if (!isIndexable(html)) continue;
    const page = pageMeta(html);
    pages.set(page.url, page);
    writeFileSync(
      join(out, file.replace(/\.html$/, '.md')),
      toMarkdown(html, page.url),
    );
  }
  const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, loc]) => {
      const page = pages.get(decodeEntities(loc));
      if (!page) throw new Error(`agent-docs: no indexable page for ${loc}`);
      return page;
    },
  );
  writeFileSync(
    join(out, 'llms.txt'),
    llmsTxt(pageMeta(read('index.html')), listed),
  );
};

export default function agentDocs() {
  return {
    name: 'agent-docs',
    hooks: {
      'astro:build:done': ({ dir }) => writeAgentDocs(fileURLToPath(dir)),
    },
  };
}
