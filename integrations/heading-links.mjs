import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tagBody = String.raw`(?:"[^"]*"|'[^']*'|[^'">])*`;
const heading = new RegExp(
  String.raw`<h([23])(?=[\s>])(${tagBody})>(.*?)<\/h\1>`,
  'gs',
);
const tag = new RegExp(String.raw`<\/?[a-z]${tagBody}>`, 'gi');
const idAttribute = new RegExp(String.raw`^${tagBody}?\sid="([^"]*)"`);
const safeId = /^[^\s"'<>&#%]+$/;

const count = (text, pattern) => text.match(pattern)?.length ?? 0;

const insideLink = (before) =>
  count(before, /<a[\s>]/g) > count(before, /<\/a>/g);

const linkHeading = (element, level, attributes, inner, offset, content) => {
  const id = attributes.match(idAttribute)?.[1];
  if (id === undefined || /<a[\s>]/.test(inner)) return element;
  if (!safeId.test(id)) throw new Error(`heading id "${id}" is not link-safe`);
  if (insideLink(content.slice(0, offset)))
    throw new Error(
      `heading "${id}" is inside a link; put the id on the link instead`,
    );
  const text = inner.replace(tag, '');
  // The match ends at the first closing heading tag, even one inside an
  // attribute or a comment. A link closed there would stay open after the
  // heading.
  if (text.includes('<'))
    throw new Error(
      `heading "${id}" has a comment or a "<" that is not a complete tag`,
    );
  if (!text.trim()) throw new Error(`heading "${id}" has no text`);
  return `<h${level}${attributes}><a class="heading-link" href="#${id}">${inner}</a></h${level}>`;
};

export const linkHeadings = (html) => {
  const start = html.search(/<main[\s>]/);
  const end = html.lastIndexOf('</main>');
  if (start === -1 || end < start) return html;
  return (
    html.slice(0, start) +
    html.slice(start, end).replace(heading, linkHeading) +
    html.slice(end)
  );
};

const writeHeadingLinks = (out) => {
  for (const file of readdirSync(out, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const html = readFileSync(join(out, file), 'utf8');
    let linked;
    try {
      linked = linkHeadings(html);
    } catch (error) {
      throw new Error(`heading-links: ${file}: ${error.message}`);
    }
    if (linked !== html) writeFileSync(join(out, file), linked);
  }
};

export default function headingLinks() {
  return {
    name: 'heading-links',
    hooks: {
      'astro:build:done': ({ dir }) => writeHeadingLinks(fileURLToPath(dir)),
    },
  };
}
