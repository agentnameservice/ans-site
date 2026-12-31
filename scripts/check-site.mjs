import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const site = new URL(process.env.SITE_URL || 'https://ansinfo.ai/');
const base = site.pathname.replace(/\/$/, '');
const analytics = process.env.SITE_ANALYTICS_ID;
const endpoint = analytics && `https://${analytics}.goatcounter.com/count`;
const analyticsTag =
  endpoint &&
  `<script data-goatcounter="${endpoint}" async src="https://gc.zgo.at/count.js">`;
const analyticsPixel = (html) => {
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
  return `<img src="${endpoint}?p=${new URL(canonical).pathname}" alt="">`;
};
const files = readdirSync('dist', { recursive: true }).filter((file) =>
  file.endsWith('.html'),
);
const titles = new Set();
const llmsUrl = `${site.origin}${base}/llms.txt`;
const upstreamTitle = 'Trust Index Open Specification';
const trustIndexLink =
  /href="https:\/\/github\.com\/agentnameservice\/(?:trust-index-spec|agent-trust-discovery)\b/;
const bothSpecifications = [
  '',
  'for-developers/',
  'docs/',
  'how-it-works/',
  'ecosystem/',
  'about/',
];
const mainOf = (file) =>
  readFileSync(join('dist', file), 'utf8').match(/<main[\s>].*<\/main>/s)[0];
const textOf = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&nbsp;', ' ')
    .replace(/\s+/g, ' ');
const classCount = (file, name) =>
  mainOf(file)
    .match(/class="[^"]*"/g)
    .filter((attribute) => attribute.slice(7, -1).split(/\s+/).includes(name))
    .length;
const tagsOf = (html) =>
  html.match(/<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi) ?? [];
const idOf = (tag) =>
  tag.match(/^(?:"[^"]*"|'[^']*'|[^'">])*?\sid="([^"]*)"/)?.[1];
const hasEventHandler = (tag) =>
  /[\s/]on[a-z]+\s*=/i.test(tag.replace(/"[^"]*"|'[^']*'/g, ' '));
const count = (text, pattern) => text.match(pattern)?.length ?? 0;
const isInside = (before, element) =>
  count(before, new RegExp(`<${element}[\\s>]`, 'g')) >
  count(before, new RegExp(`</${element}>`, 'g'));
const checkHeadings = (file) => {
  const main = mainOf(file);
  for (const match of main.matchAll(
    /<h([23])(?=[\s>])((?:"[^"]*"|'[^']*'|[^'">])*)>(.*?)<\/h\1>/gs,
  )) {
    const [, level, attributes, inner] = match;
    const name = `${file}: h${level} "${textOf(inner).trim()}"`;
    assert.doesNotMatch(
      inner,
      /<h[1-6][\s>]/,
      `${name} should close before the next heading starts`,
    );
    const id = idOf(attributes);
    const anchors = count(inner, /<a[\s>]/g);
    const linked = inner.includes('class="heading-link"');
    if (id === undefined) {
      const before = main.slice(0, match.index);
      assert(
        level === '3' ||
          anchors > 0 ||
          isInside(before, 'a') ||
          isInside(before, 'figure'),
        `${name} needs an id so readers can link to the section`,
      );
      assert(!linked, `${name} has a link but no id`);
      continue;
    }
    assert.match(id, /^[^\s"'<>&#%]+$/, `${name} has an unusable id`);
    if (anchors > 0 && !linked) continue;
    assert(
      anchors === 1 &&
        count(inner, /<\/a>/g) === 1 &&
        inner.startsWith(`<a class="heading-link" href="#${id}">`) &&
        inner.endsWith('</a>'),
      `${name}: the heading text should be one link to #${id}`,
    );
  }
};
let links = 0;
let markdownPages = 0;

assert(files.length > 0, 'Build the site before checking it.');
for (const file of files) {
  const html = readFileSync(join('dist', file), 'utf8');
  const redirect = /http-equiv="refresh"/i.test(html);
  const tags = tagsOf(html);
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
  assert(title, `${file}: missing title`);
  if (!redirect) {
    assert(!titles.has(title), `${file}: duplicate title`);
    titles.add(title);
    assert.equal(
      (html.match(/<h1\b/g) || []).length,
      1,
      `${file}: expected one h1`,
    );
    assert.match(html, /<html[^>]+lang="en"/, `${file}: missing language`);
    assert.match(
      html,
      /<meta name="description" content="[^"]+"/,
      `${file}: missing description`,
    );
    assert.match(
      html,
      /<link rel="canonical" href="https:\/\//,
      `${file}: missing canonical`,
    );
    assert.match(html, /<main id="main"/, `${file}: missing main landmark`);
    const ids = tags.map(idOf).filter((id) => id !== undefined);
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert(
      repeated.length === 0,
      `${file}: id used more than once: ${repeated.join(', ')}`,
    );
    checkHeadings(file);
    if (!file.startsWith('news/')) {
      assert.doesNotMatch(
        textOf(mainOf(file)).replaceAll(upstreamTitle, ''),
        /(?<!ANS )Trust Index/,
        `${file}: write "ANS Trust Index", not "Trust Index"`,
      );
    }
    const directive = html
      .match(/<main\b.*?<h1\b/s)?.[0]
      .match(/<p class="agent-directive" hidden>.*?<\/p>/s)?.[0];
    assert(
      directive,
      `${file}: missing hidden llms.txt directive before the h1`,
    );
    assert(
      directive.includes(`href="${base}/llms.txt"`),
      `${file}: directive should link to llms.txt`,
    );
    assert.equal(
      directive.includes('href="index.md"'),
      !/<meta name="robots" content="noindex"/.test(html),
      `${file}: directive should link to the Markdown version only where one exists`,
    );
  }
  const markdown = join('dist', file.replace(/\.html$/, '.md'));
  const alternate = html
    .split('</head>')[0]
    .match(/<link rel="alternate" type="text\/markdown" href="([^"]+)"/);
  assert.equal(
    alternate?.[1],
    existsSync(markdown) ? 'index.md' : undefined,
    `${file}: advertise a Markdown alternate only where one exists`,
  );
  if (redirect || /<meta name="robots" content="noindex"/.test(html)) {
    assert(!existsSync(markdown), `${file}: unexpected Markdown version`);
  } else {
    assert(existsSync(markdown), `${file}: missing Markdown version`);
    const lines = readFileSync(markdown, 'utf8').split('\n');
    assert(
      lines.slice(0, 5).join('\n').includes(llmsUrl),
      `${file}: Markdown version should point to llms.txt near the top`,
    );
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
    assert(
      !lines.some(
        (line) => /^#{2,3} /.test(line) && line.includes(`](${canonical}#`),
      ),
      `${file}: Markdown headings should not link to themselves`,
    );
    markdownPages++;
  }
  assert.deepEqual(
    html.match(/<script\b[^>]*>/gi) ?? [],
    analyticsTag && !redirect ? [analyticsTag] : [],
    `${file}: unexpected script`,
  );
  assert.deepEqual(
    [...html.matchAll(/<noscript>\s*(.*?)\s*<\/noscript>/gis)].map((m) => m[1]),
    analyticsTag && !redirect ? [analyticsPixel(html)] : [],
    `${file}: unexpected noscript content`,
  );
  assert(!/<iframe\b|<form\b/i.test(html), `${file}: unexpected embed or form`);
  assert(
    !tags.some(hasEventHandler),
    `${file}: unexpected inline event handler`,
  );
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    assert(/\balt="[^"]*"/.test(match[0]), `${file}: image without alt text`);
  }
  for (const match of html.matchAll(/\b(?:href|src|poster)="([^"<>]+)"/g)) {
    const href = match[1].replaceAll('&amp;', '&');
    if (/^(https?:|mailto:|data:)/.test(href)) continue;
    assert(
      !href.startsWith('//'),
      `${file}: unexpected external protocol-relative URL`,
    );
    const currentPath =
      file === 'index.html' ? '' : file.replace(/index\.html$/, '');
    const target = new URL(href, `${site.origin}${base}/${currentPath}`);
    assert(
      target.pathname.startsWith(`${base}/`),
      `${file}: link escapes deployment base: ${href}`,
    );
    let path = decodeURIComponent(target.pathname.slice(base.length + 1));
    if (!path || path.endsWith('/')) path += 'index.html';
    assert(
      existsSync(join('dist', path)),
      `${file}: broken local link ${href}`,
    );
    if (target.hash && path.endsWith('.html')) {
      const id = decodeURIComponent(target.hash.slice(1));
      assert(
        readFileSync(join('dist', path), 'utf8').includes(`id="${id}"`),
        `${file}: missing anchor ${href}`,
      );
    }
    links++;
  }
}
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const implementationPages = files.filter(
  (file) =>
    file.startsWith('implementations/') &&
    file !== 'implementations/index.html',
);
assert.equal(
  (sitemap.match(/<loc>/g) || []).length,
  11 + implementationPages.length,
  'Sitemap should contain the eleven canonical content pages plus all published implementation profiles.',
);
assert(
  !sitemap.includes('/404') &&
    !sitemap.includes('/frameworks') &&
    !sitemap.includes('/contact') &&
    !sitemap.includes('/for-business'),
  'Redirects and errors must not be indexed.',
);
assert(existsSync('dist/llms.txt'), 'Missing llms.txt.');
const llms = readFileSync('dist/llms.txt', 'utf8');
assert(llms.startsWith('# '), 'llms.txt should start with a title.');
assert.match(llms, /^> \S/m, 'llms.txt should contain a blockquote summary.');
const keywords = readFileSync('dist/index.html', 'utf8').match(
  /<meta name="keywords" content="([^"]+)"/,
)?.[1];
assert(keywords, 'The home page should declare keywords.');
assert(
  llms.includes(`\nKeywords: ${keywords}\n`),
  'llms.txt should repeat the home page keywords.',
);
for (const match of llms.matchAll(/\]\(([^)\s]+)\)/g)) {
  if (!match[1].startsWith(`${site.origin}${base}/`)) continue;
  const path = new URL(match[1]).pathname.slice(base.length + 1);
  assert(existsSync(join('dist', path)), `llms.txt: broken link ${match[1]}`);
}
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  assert(
    match[1].startsWith(`${site.origin}${base}/`),
    `Sitemap URL has wrong base: ${match[1]}`,
  );
  const path = new URL(match[1]).pathname.slice(base.length + 1);
  assert(
    existsSync(join('dist', path, 'index.html')),
    `Missing sitemap page: ${path}`,
  );
  assert(
    llms.includes(`(${match[1]}index.md)`),
    `llms.txt should list ${match[1]}index.md`,
  );
}
for (const page of bothSpecifications) {
  assert.match(
    mainOf(join(page, 'index.html')),
    trustIndexLink,
    `${page || 'home'}: should link to the ANS Trust Index specification or its reference implementation`,
  );
  const entry = llms
    .split('\n')
    .find((line) => line.includes(`(${site.origin}${base}/${page}index.md)`));
  assert(
    entry?.includes('ANS Trust Index'),
    `llms.txt: the ${page || 'home'} entry should name the ANS Trust Index.`,
  );
}
assert.equal(
  classCount('index.html', 'example-figure'),
  2,
  'The home hero should show an identity card and a trust evaluation card.',
);
const docs = readFileSync('dist/docs/index.md', 'utf8');
const guide = readFileSync('dist/for-developers/index.md', 'utf8');
const ansTag = docs.match(/ans-spec\/tree\/(spec-v\d+\.\d+)\/spec\)/)?.[1];
const trustIndexTag = docs.match(
  /trust-index-spec\/blob\/(spec-v\d+\.\d+)\/TRUST_INDEX_SPEC\.md\)/,
)?.[1];
assert(ansTag && trustIndexTag, 'Link to both tagged specification releases.');
assert(docs.includes('ans-spec/tree/main/spec)'));
assert(docs.includes('trust-index-spec/blob/main/TRUST_INDEX_SPEC.md)'));
assert(guide.includes(`ans-spec/tree/${ansTag}/api)`));
assert(
  guide.includes(
    `trust-index-spec/blob/${trustIndexTag}/TRUST_INDEX_SPEC.md#7-trust-evaluation-api)`,
  ),
);
for (const file of ['api-spec-v2.yaml', 'api-spec-tl-v2.yaml']) {
  assert(
    docs.includes(
      `https://raw.githubusercontent.com/agentnameservice/ans-spec/${ansTag}/api/${file})`,
    ),
  );
}
assert.equal(
  classCount('docs/index.html', 'spec-column'),
  2,
  'Documentation should show the two specifications side by side.',
);
assert.equal(
  classCount('docs/index.html', 'spec-parts'),
  2,
  'Each specification column should list its parts.',
);
assert(
  llms.match(/^> .*$/m)[0].includes('ANS Trust Index'),
  'The llms.txt summary should name the ANS Trust Index.',
);
assert(
  readFileSync('dist/robots.txt', 'utf8').includes(
    `${site.origin}${base}/sitemap.xml`,
  ),
);
const newsPages = files.filter((file) => file.startsWith('news/'));
assert(newsPages.includes('news/index.html'), 'Missing news index page.');
for (const file of newsPages) {
  const dates = [
    ...readFileSync(join('dist', file), 'utf8').matchAll(
      /<time datetime="(\d{4}-\d{2}-\d{2})"/g,
    ),
  ].map((match) => match[1]);
  assert(dates.length > 0, `${file}: news page should list at least one item.`);
  dates.forEach((date, index) => {
    assert(
      index === 0 || dates[index - 1] >= date,
      `${file}: news items must be newest first: ${date} follows ${dates[index - 1]}`,
    );
  });
}
for (const badge of [
  'badges/awesome-ans.svg',
  'badges/ans-ready.svg',
  'badges/agentnameservice/ans-sdk-go.svg',
]) {
  const fullPath = join('dist', badge);
  assert(existsSync(fullPath), `Missing badge SVG: ${badge}`);
  const svg = readFileSync(fullPath, 'utf8');
  assert(svg.startsWith('<svg '), `${badge}: expected SVG document`);
  assert(!svg.includes('<script'), `${badge}: unexpected script in SVG`);
}
assert(
  existsSync('dist/profiles/links.json'),
  'Missing dist/profiles/links.json',
);
const profileLinks = JSON.parse(
  readFileSync('dist/profiles/links.json', 'utf8'),
);
assert.equal(profileLinks.version, 'ans-profile-links.v1');
assert.equal(profileLinks.profiles.length, implementationPages.length);
for (const entry of profileLinks.profiles) {
  assert(
    entry.url.startsWith(`${site.origin}${base}/implementations/`),
    `Profile link URL has wrong base: ${entry.url}`,
  );
  assert.equal(entry.setupUrl, `${entry.url}#setup`);
  const pageHtml = readFileSync(
    join('dist', 'implementations', entry.slug, 'index.html'),
    'utf8',
  );
  assert(
    pageHtml.includes('id="setup"'),
    `${entry.slug}: missing #setup anchor`,
  );
}
console.log(
  `Checked ${files.length} HTML pages, ${markdownPages} Markdown pages, ${links} local references, metadata, landmarks, ${analyticsTag ? 'the GoatCounter script and pixel only' : 'zero client scripts'}, sitemap, badges, and llms.txt.`,
);
