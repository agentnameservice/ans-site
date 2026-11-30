import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import agentDocs, {
  decodeEntities,
  isIndexable,
  llmsTxt,
  pageMeta,
  toMarkdown,
} from '../integrations/agent-docs.mjs';

const page = ({ title, description, canonical, main, head = '' }) =>
  `<!DOCTYPE html><html lang="en"><head><meta name="description" content="${description}"><meta property="og:site_name" content="Agent Name Service">${head}<link rel="canonical" href="${canonical}"><title>${title} · Agent Name Service</title></head><body><header><a href="/">Home</a></header><main id="main">${main}</main><footer><a href="/privacy/">Privacy</a></footer></body></html>`;

const redirect =
  '<!doctype html><title>Redirecting to: /about/</title><meta http-equiv="refresh" content="0;url=/about/"><meta name="robots" content="noindex"><link rel="canonical" href="https://example.com/about/"><body><a href="/about/">Redirecting</a></body>';

const directive = (llms) =>
  `<p class="agent-directive" hidden>For AI agents: the complete documentation index is at <a href="${new URL(llms).pathname}">${llms}</a>. A Markdown version of this page is at <a href="index.md">index.md</a>.</p>`;

const directiveMarkdown = (llms, pageUrl) =>
  `For AI agents: the complete documentation index is at [${llms}](${llms}). A Markdown version of this page is at [index.md](${pageUrl}index.md).`;

test('toMarkdown converts the main landmark', async (t) => {
  const cases = [
    {
      name: 'headings use ATX markers',
      main: '<h1>Title</h1><h2>Section</h2><p>Body text.</p>',
      expected: '# Title\n\n## Section\n\nBody text.\n',
    },
    {
      name: 'a table with a header row becomes a pipe table',
      main: '<table>\n<thead>\n<tr>\n<th>Member</th>\n<th>Role</th>\n</tr>\n</thead>\n<tbody>\n<tr>\n<td><a href="/about/">Ada</a></td>\n<td>Chair | lead</td>\n</tr>\n</tbody>\n</table>',
      expected:
        '| Member | Role |\n| --- | --- |\n| [Ada](https://example.com/about/) | Chair \\| lead |\n',
    },
    {
      name: 'adjacent inline elements are separated by a space',
      main: '<p><time datetime="2026-01-02">January 2, 2026</time><span>Press</span><a href="/a/">One</a><a href="/b/">Two</a></p>',
      expected:
        'January 2, 2026 Press [One](https://example.com/a/) [Two](https://example.com/b/)\n',
    },
    {
      name: 'a heading with a line break stays on one line',
      main: '<h1>Verifiable identity<br><em>for agents.</em></h1>',
      expected: '# Verifiable identity _for agents._\n',
    },
    {
      name: 'unordered lists use dashes',
      main: '<ul><li>One</li><li>Two</li></ul>',
      expected: '-   One\n-   Two\n',
    },
    {
      name: 'ordered lists are numbered',
      main: '<ol><li>One</li><li>Two</li></ol>',
      expected: '1.  One\n2.  Two\n',
    },
    {
      name: 'code blocks are fenced',
      main: '<pre><code>ans://v1.0.0.agent.example.com</code></pre>',
      expected: '```\nans://v1.0.0.agent.example.com\n```\n',
    },
    {
      name: 'highlighted code keeps its exact text',
      main: '<p><span>Run</span><span>this</span></p><pre data-language="sh"><code><span class="line"><span>export</span><span> ANS_URL</span><span>=</span><span>https://ra.example.com</span></span></code></pre>',
      expected: 'Run this\n\n```\nexport ANS_URL=https://ra.example.com\n```\n',
    },
    {
      name: 'parentheses in a link target are escaped',
      main: '<p><a href="https://example.org/wiki/Name_(service)">Name</a></p>',
      expected: '[Name](https://example.org/wiki/Name_\\(service\\))\n',
    },
    {
      name: 'a backslash in a link target is escaped',
      main: '<p><a href="mailto:a\\b@example.com">Mail</a></p>',
      expected: '[Mail](mailto:a\\\\b@example.com)\n',
    },
    {
      name: 'a root-relative link becomes absolute',
      main: '<p><a href="/docs/">Docs</a></p>',
      expected: '[Docs](https://example.com/docs/)\n',
    },
    {
      name: 'a fragment link resolves against the page',
      main: '<p><a href="#use-cases">Use cases</a></p>',
      expected: '[Use cases](https://example.com/about/#use-cases)\n',
    },
    {
      name: 'a link under a deployment base keeps the base',
      pageUrl: 'https://example.github.io/ans-site/about/',
      main: '<p><a href="/ans-site/docs/">Docs</a> and <a href="../news/">News</a></p>',
      expected:
        '[Docs](https://example.github.io/ans-site/docs/) and [News](https://example.github.io/ans-site/news/)\n',
    },
    {
      name: 'a mailto link is untouched',
      main: '<p><a href="mailto:contact@example.com">contact@example.com</a></p>',
      expected: '[contact@example.com](mailto:contact@example.com)\n',
    },
    {
      name: 'an absolute link is untouched',
      main: '<p><a href="https://example.org/spec?a=1&amp;b=2">Spec</a></p>',
      expected: '[Spec](https://example.org/spec?a=1&b=2)\n',
    },
    {
      name: 'decorative glyphs stay so the text matches the page',
      main: '<p><a href="/docs/">Read the spec <span aria-hidden="true">→</span></a></p>',
      expected: '[Read the spec →](https://example.com/docs/)\n',
    },
    {
      name: 'a link without text is dropped',
      main: '<p>Before <a href="/x/"><svg aria-hidden="true"><path d=""></path></svg></a><a href="/y/"></a>after</p>',
      expected: 'Before after\n',
    },
    {
      name: 'a link wrapping blocks becomes one link on its own line',
      main: '<a href="/go/"><span>SDK</span><h3>Go</h3><p>Clients and a CLI.</p></a><a href="/rust/"><h3>Rust</h3></a>',
      expected:
        '[SDK Go Clients and a CLI.](https://example.com/go/)\n\n[Rust](https://example.com/rust/)\n',
    },
    {
      name: 'the hidden directive is the first block and links to this page',
      main: `${directive('https://example.com/llms.txt')}<section><h1>About</h1></section>`,
      expected: `${directiveMarkdown('https://example.com/llms.txt', 'https://example.com/about/')}\n\n# About\n`,
    },
    {
      name: 'the directive honors a deployment base',
      pageUrl: 'https://example.github.io/ans-site/about/',
      main: `${directive('https://example.github.io/ans-site/llms.txt')}<h1>About</h1>`,
      expected: `${directiveMarkdown('https://example.github.io/ans-site/llms.txt', 'https://example.github.io/ans-site/about/')}\n\n# About\n`,
    },
  ];
  for (const {
    name,
    main,
    expected,
    pageUrl = 'https://example.com/about/',
  } of cases) {
    await t.test(name, () => {
      const html = page({
        title: 'About',
        description: 'About the project.',
        canonical: pageUrl,
        main,
      });
      assert.equal(toMarkdown(html, pageUrl), expected);
    });
  }
});

test('decodeEntities decodes the entities found in built pages', async (t) => {
  const cases = [
    { name: 'plain text', input: 'Community', expected: 'Community' },
    { name: 'ampersand', input: 'Specs &amp; docs', expected: 'Specs & docs' },
    { name: 'angle brackets', input: '&lt;main&gt;', expected: '<main>' },
    { name: 'double quote', input: '&quot;open&quot;', expected: '"open"' },
    { name: 'decimal apostrophe', input: 'Don&#39;t', expected: "Don't" },
    { name: 'hexadecimal', input: 'A &#x2014; B', expected: 'A — B' },
    { name: 'uppercase hexadecimal', input: '&#X27;', expected: "'" },
    {
      name: 'an escaped entity is decoded once',
      input: '&amp;lt;',
      expected: '&lt;',
    },
    { name: 'unknown entity is kept', input: '&nbsp;', expected: '&nbsp;' },
  ];
  for (const { name, input, expected } of cases) {
    await t.test(name, () => assert.equal(decodeEntities(input), expected));
  }
});

test('isIndexable accepts only pages meant for indexing', async (t) => {
  const meta = {
    title: 'About',
    description: 'About the project.',
    canonical: 'https://example.com/about/',
    main: '<h1>About</h1>',
  };
  const cases = [
    { name: 'normal page', html: page(meta), expected: true },
    { name: 'redirect', html: redirect, expected: false },
    {
      name: 'noindex page',
      html: page({
        ...meta,
        head: '<meta name="robots" content="noindex">',
      }),
      expected: false,
    },
  ];
  for (const { name, html, expected } of cases) {
    await t.test(name, () => assert.equal(isIndexable(html), expected));
  }
});

test('pageMeta reads the canonical URL, title, description, and keywords', async (t) => {
  const cases = [
    {
      name: 'plain values',
      html: page({
        title: 'About ANS',
        description: 'What the project is.',
        canonical: 'https://example.com/about/',
        main: '',
      }),
      expected: {
        site: 'Agent Name Service',
        url: 'https://example.com/about/',
        title: 'About ANS',
        description: 'What the project is.',
        keywords: '',
      },
    },
    {
      name: 'keywords are read when the page declares them',
      html: page({
        title: 'Home',
        description: 'Home summary.',
        canonical: 'https://example.com/',
        head: '<meta name="keywords" content="Agent identity, Q&amp;A">',
        main: '',
      }),
      expected: {
        site: 'Agent Name Service',
        url: 'https://example.com/',
        title: 'Home',
        description: 'Home summary.',
        keywords: 'Agent identity, Q&A',
      },
    },
    {
      name: 'entities are decoded and only the site suffix is removed',
      html: page({
        title: 'Q&amp;A · Agent Name Service · notes',
        description: 'Don&#39;t trust, &quot;verify&quot;.',
        canonical: 'https://example.github.io/ans-site/q-and-a/',
        main: '',
      }),
      expected: {
        site: 'Agent Name Service',
        url: 'https://example.github.io/ans-site/q-and-a/',
        title: 'Q&A · Agent Name Service · notes',
        description: 'Don\'t trust, "verify".',
        keywords: '',
      },
    },
  ];
  for (const { name, html, expected } of cases) {
    await t.test(name, () => assert.deepEqual(pageMeta(html), expected));
  }
});

test('llmsTxt formats the documentation index', async (t) => {
  const home = {
    site: 'Agent Name Service',
    url: 'https://example.com/',
    title: 'Verifiable identity',
    description: 'Home summary.',
    keywords: '',
  };
  const about = {
    url: 'https://example.com/about/',
    title: 'About',
    description: 'About summary.',
    keywords: '',
  };
  const tail =
    'A Markdown version of every page listed here is available at the linked `index.md` URL.\n\n## Pages\n\n';
  const header = `# Agent Name Service\n\n> Home summary.\n\n${tail}`;
  const cases = [
    {
      name: 'keywords follow the summary when the home page declares them',
      summary: { ...home, keywords: 'Agent identity, AI identity' },
      pages: [home],
      expected: `# Agent Name Service\n\n> Home summary.\n\nKeywords: Agent identity, AI identity\n\n${tail}- [Verifiable identity](https://example.com/index.md): Home summary.\n`,
    },
    {
      name: 'one page',
      pages: [home],
      expected: `${header}- [Verifiable identity](https://example.com/index.md): Home summary.\n`,
    },
    {
      name: 'pages keep the given order',
      pages: [about, home],
      expected: `${header}- [About](https://example.com/about/index.md): About summary.\n- [Verifiable identity](https://example.com/index.md): Home summary.\n`,
    },
  ];
  for (const { name, summary = home, pages, expected } of cases) {
    await t.test(name, () => {
      assert.equal(llmsTxt(summary, pages), expected);
    });
  }
});

const build = (t, files) => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-docs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), content);
  }
  return dir;
};

const sitemap = (...urls) =>
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${url}</loc></url>`).join('')}</urlset>`;

const site = 'https://example.github.io/ans-site/';
const llms = `${site}llms.txt`;
const pages = {
  'index.html': page({
    title: 'Verifiable identity',
    description: 'Names &amp; identity for agents.',
    canonical: site,
    main: `${directive(llms)}<h1>Verifiable identity</h1><p><a href="/ans-site/about/">About</a></p>`,
  }),
  'about/index.html': page({
    title: 'About',
    description: 'What the project is.',
    canonical: `${site}about/`,
    main: `${directive(llms)}<h1>About</h1><p><a href="/ans-site/">Home</a></p>`,
  }),
  'frameworks/index.html': redirect,
  '404.html': page({
    title: 'Page not found',
    description: 'Find your way back.',
    canonical: `${site}404/`,
    head: '<meta name="robots" content="noindex">',
    main: '<h1>Page not found</h1>',
  }),
};

test('the integration is named agent-docs', () => {
  assert.equal(agentDocs().name, 'agent-docs');
});

test('the build hook writes Markdown pages and llms.txt', (t) => {
  const dir = build(t, {
    ...pages,
    'sitemap.xml': sitemap(`${site}about/`, site),
  });
  const read = (file) => readFileSync(join(dir, file), 'utf8');

  agentDocs().hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) });

  assert.equal(
    read('index.md'),
    `${directiveMarkdown(llms, site)}\n\n# Verifiable identity\n\n[About](${site}about/)\n`,
  );
  assert.equal(
    read('about/index.md'),
    `${directiveMarkdown(llms, `${site}about/`)}\n\n# About\n\n[Home](${site})\n`,
  );
  for (const file of ['404.md', 'index/404.md', 'frameworks/index.md']) {
    assert(!existsSync(join(dir, file)), `${file} should not be written`);
  }
  assert.equal(
    read('llms.txt'),
    `# Agent Name Service\n\n> Names & identity for agents.\n\nA Markdown version of every page listed here is available at the linked \`index.md\` URL.\n\n## Pages\n\n- [About](${site}about/index.md): What the project is.\n- [Verifiable identity](${site}index.md): Names & identity for agents.\n`,
  );
});

test('the build hook rejects a sitemap URL without a built page', (t) => {
  const dir = build(t, {
    ...pages,
    'sitemap.xml': sitemap(site, `${site}missing/`),
  });

  assert.throws(
    () =>
      agentDocs().hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) }),
    { message: `agent-docs: no indexable page for ${site}missing/` },
  );
});
