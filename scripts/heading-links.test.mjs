import assert from 'node:assert/strict';
import {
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
import headingLinks, { linkHeadings } from '../integrations/heading-links.mjs';

const page = (main) =>
  `<!DOCTYPE html><html lang="en"><head><title>Page</title></head><body><header><h2 id="top">Top</h2></header><main id="main">${main}</main><footer><h2 id="x">Footer</h2></footer></body></html>`;

const linked = (id, inner) =>
  `<a class="heading-link" href="#${id}">${inner}</a>`;

const redirect =
  '<!doctype html><title>Redirecting to: /about/</title><meta http-equiv="refresh" content="0;url=/about/"><meta name="robots" content="noindex"><link rel="canonical" href="https://example.com/about/"><body><a href="/about/">Redirecting</a></body>';

test('linkHeadings makes the text of a heading with an id a link to it', async (t) => {
  const cases = [
    {
      name: 'h2 with an id',
      main: '<h2 id="use-cases">Use cases</h2>',
      expected: `<h2 id="use-cases">${linked('use-cases', 'Use cases')}</h2>`,
    },
    {
      name: 'h3 with an id',
      main: '<h3 id="a-b">Details</h3>',
      expected: `<h3 id="a-b">${linked('a-b', 'Details')}</h3>`,
    },
    {
      name: 'h2 and h3 without an id',
      main: '<h2>One</h2><h3 class="x">Two</h3>',
      expected: '<h2>One</h2><h3 class="x">Two</h3>',
    },
    {
      name: 'h1 and h4 with an id',
      main: '<h1 id="a">One</h1><h4 id="b">Two</h4><h5 id="c">Three</h5>',
      expected: '<h1 id="a">One</h1><h4 id="b">Two</h4><h5 id="c">Three</h5>',
    },
    {
      name: 'elements whose names only start like a heading',
      main: '<h2-x id="a">A</h2-x><h23 id="b">B</h23><h2 id="c">C</h2>',
      expected: `<h2-x id="a">A</h2-x><h23 id="b">B</h23><h2 id="c">${linked('c', 'C')}</h2>`,
    },
    {
      name: 'other attributes are preserved',
      main: '<h2 class="x" id="a" data-y="1">Name</h2>',
      expected: `<h2 class="x" id="a" data-y="1">${linked('a', 'Name')}</h2>`,
    },
    {
      name: 'a data-id attribute is not an id',
      main: '<h2 data-id="a">Name</h2>',
      expected: '<h2 data-id="a">Name</h2>',
    },
    {
      name: 'id-like text inside another attribute is not the id',
      main: `<h2 title='Example id="wrong"' id="right">Section</h2>`,
      expected: `<h2 title='Example id="wrong"' id="right">${linked('right', 'Section')}</h2>`,
    },
    {
      name: 'id-like text inside an attribute of a heading without an id',
      main: `<h2 title='Example id="wrong"'>Section</h2>`,
      expected: `<h2 title='Example id="wrong"'>Section</h2>`,
    },
    {
      name: 'an id with punctuation',
      main: '<h2 id="c++(v1.0)?">C++</h2>',
      expected: `<h2 id="c++(v1.0)?">${linked('c++(v1.0)?', 'C++')}</h2>`,
    },
    {
      name: 'inner markup stays inside the link',
      main: '<h2 id="a">Register. Publish.<br><em>Discover.</em> Verify.</h2>',
      expected: `<h2 id="a">${linked('a', 'Register. Publish.<br><em>Discover.</em> Verify.')}</h2>`,
    },
    {
      name: 'entities and quotes are left as written',
      main: '<h2 id="a">Q&amp;A, "hi" &quot;x&quot; it\'s &lt;b&gt;</h2>',
      expected: `<h2 id="a">${linked('a', 'Q&amp;A, "hi" &quot;x&quot; it\'s &lt;b&gt;')}</h2>`,
    },
    {
      name: 'a heading spanning lines',
      main: '<h2 id="a">\n  One\n  two\n</h2>',
      expected: `<h2 id="a">${linked('a', '\n  One\n  two\n')}</h2>`,
    },
    {
      name: 'several headings each become a link',
      main: '<h2 id="a">A</h2><p>Text</p><h3 id="b">B</h3>',
      expected: `<h2 id="a">${linked('a', 'A')}</h2><p>Text</p><h3 id="b">${linked('b', 'B')}</h3>`,
    },
    {
      name: 'a heading that holds its own link is left alone',
      main: '<h2 id="a">See the <a href="/x/">specification</a></h2>',
      expected: '<h2 id="a">See the <a href="/x/">specification</a></h2>',
    },
    {
      name: 'a heading that is already linked is left alone',
      main: `<h2 id="a">${linked('a', 'A')}</h2>`,
      expected: `<h2 id="a">${linked('a', 'A')}</h2>`,
    },
    {
      name: 'a heading after a link',
      main: '<p><a href="/x/">Link</a></p><h2 id="a">A</h2>',
      expected: `<p><a href="/x/">Link</a></p><h2 id="a">${linked('a', 'A')}</h2>`,
    },
    {
      name: 'a heading without an id inside a link',
      main: '<a href="/x/"><h3>Go</h3><p>Text</p></a>',
      expected: '<a href="/x/"><h3>Go</h3><p>Text</p></a>',
    },
    {
      name: 'a closing bracket in the heading attributes',
      main: '<h2 class="[&>a]:underline" id="a" data-crumb="A > B">Name</h2>',
      expected: `<h2 class="[&>a]:underline" id="a" data-crumb="A > B">${linked('a', 'Name')}</h2>`,
    },
    {
      name: 'a closing heading tag in the heading attributes',
      main: '<h2 id="a" title=">T</h2><b>">Name</h2>',
      expected: `<h2 id="a" title=">T</h2><b>">${linked('a', 'Name')}</h2>`,
    },
    {
      name: 'a closing bracket in a child attribute',
      main: '<h2 id="a">Go <span title="Docs > Install">there</span></h2>',
      expected: `<h2 id="a">${linked('a', 'Go <span title="Docs > Install">there</span>')}</h2>`,
    },
  ];
  for (const { name, main, expected } of cases) {
    await t.test(name, () => {
      assert.equal(linkHeadings(page(main)), page(expected));
    });
  }
});

test('linkHeadings reads from the first main tag to the last closing tag', async (t) => {
  const heading = `<h2 id="a">${linked('a', 'A')}</h2>`;
  const cases = [
    {
      name: 'headings outside main are left alone',
      html: '<header><h2 id="top">Top</h2></header><main id="main"><h2 id="a">A</h2></main><footer><h2 id="x">X</h2></footer>',
      expected: `<header><h2 id="top">Top</h2></header><main id="main">${heading}</main><footer><h2 id="x">X</h2></footer>`,
    },
    {
      name: 'main without attributes',
      html: '<main><h2 id="a">A</h2></main>',
      expected: `<main>${heading}</main>`,
    },
    {
      name: 'an element whose name only starts with main',
      html: '<main-nav><h2 id="m">M</h2></main-nav><main id="main"><h2 id="a">A</h2></main>',
      expected: `<main-nav><h2 id="m">M</h2></main-nav><main id="main">${heading}</main>`,
    },
    {
      name: 'a closing tag in page data does not end main',
      html: '<main id="main"><h2 id="a">A</h2><pre>{"a":"</main>"}</pre><h3 id="b">B</h3></main>',
      expected: `<main id="main">${heading}<pre>{"a":"</main>"}</pre><h3 id="b">${linked('b', 'B')}</h3></main>`,
    },
    {
      name: 'a redirect page',
      html: redirect,
      expected: redirect,
    },
    {
      name: 'a page without main',
      html: '<body><h2 id="a">A</h2></body>',
      expected: '<body><h2 id="a">A</h2></body>',
    },
    {
      name: 'main without a closing tag',
      html: '<body><main id="main"><h2 id="a">A</h2></body>',
      expected: '<body><main id="main"><h2 id="a">A</h2></body>',
    },
    {
      name: 'a closing tag only before main',
      html: '</main><main id="main"><h2 id="a">A</h2>',
      expected: '</main><main id="main"><h2 id="a">A</h2>',
    },
  ];
  for (const { name, html, expected } of cases) {
    await t.test(name, () => assert.equal(linkHeadings(html), expected));
  }
});

test('linkHeadings adds nothing but the link tags', async (t) => {
  const cases = [
    {
      name: 'replacement patterns in page content stay literal',
      main: '<h2 id="a">Costs $\' $&amp; $1 $$ $`</h2><p>Pay $\' $&amp; $1 $$ $` now</p>',
      links: 1,
    },
    {
      name: 'text around several headings',
      main: '<p>Before</p><h2 id="a">A</h2><p>Between &amp; "quoted"</p><h3 id="b">B <em>c</em></h3><p>After</p>',
      links: 2,
    },
  ];
  for (const { name, main, links } of cases) {
    await t.test(name, () => {
      const output = linkHeadings(page(main));
      const opening = /<a class="heading-link" href="#[^"]*">/g;
      assert.equal(output.match(opening).length, links);
      assert.equal(output.match(/<\/a>/g).length, links);
      assert.equal(
        output.replace(opening, '').replaceAll('</a>', ''),
        page(main),
      );
      assert.equal(linkHeadings(output), output);
    });
  }
});

test('linkHeadings rejects headings it cannot link safely', async (t) => {
  const cases = [
    { name: 'empty id', main: '<h2 id="">A</h2>', id: '' },
    { name: 'id with a space', main: '<h2 id="a b">A</h2>', id: 'a b' },
    {
      name: 'id with a double quote',
      main: '<h2 id="a&quot;b">A</h2>',
      id: 'a&quot;b',
    },
    {
      name: 'id with an apostrophe',
      main: '<h2 id="it\'s">A</h2>',
      id: "it's",
    },
    { name: 'id with a hash', main: '<h3 id="a#b">A</h3>', id: 'a#b' },
    {
      name: 'id with an angle bracket',
      main: '<h2 id="a<b">A</h2>',
      id: 'a<b',
    },
    {
      name: 'id with a percent sign',
      main: '<h2 id="a%20b">A</h2>',
      id: 'a%20b',
    },
    { name: 'heading without text', main: '<h2 id="a"></h2>', id: 'a' },
    {
      name: 'heading with markup only',
      main: '<h2 id="a"><svg></svg></h2>',
      id: 'a',
    },
    {
      name: 'heading with only a line break',
      main: '<h2 id="a"> <br> </h2>',
      id: 'a',
    },
    {
      name: 'heading inside a link',
      main: '<a class="card" href="/go/"><h3 id="go">Go</h3></a>',
      id: 'go',
    },
    {
      name: 'closing heading tag inside a child attribute',
      main: '<h2 id="a">Text <span title="</h2><b>">more</span></h2>',
      id: 'a',
    },
    {
      name: 'closing heading tag inside a single-quoted child attribute',
      main: `<h2 id="a">Text <span title='</h2><b>'>more</span></h2>`,
      id: 'a',
    },
    {
      name: 'closing heading tag inside a line break attribute',
      main: '<h2 id="a">Text<br data-x=">" title="</h2><b>">more</h2>',
      id: 'a',
    },
    {
      name: 'closing heading tag inside a comment',
      main: '<h2 id="a">Text<!-- </h2> --></h2>',
      id: 'a',
    },
    {
      name: 'comment in the heading',
      main: '<h2 id="a">Name<!-- note --></h2>',
      id: 'a',
    },
    {
      name: 'attribute after an abruptly closed comment',
      main: '<h2 id="a">Text<!--> <span title="--></h2><b>">more</span></h2>',
      id: 'a',
    },
    {
      name: 'unescaped angle bracket in the text',
      main: '<h2 id="a">a < b</h2>',
      id: 'a',
    },
  ];
  for (const { name, main, id } of cases) {
    await t.test(name, () => {
      assert.throws(
        () => linkHeadings(page(main)),
        (error) => {
          assert(error instanceof Error);
          assert(error.message.includes(`"${id}"`), error.message);
          return true;
        },
      );
    });
  }
});

const build = (t, files) => {
  const dir = mkdtempSync(join(tmpdir(), 'heading-links-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), content);
  }
  return dir;
};

const run = (dir) =>
  headingLinks().hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) });

test('the integration is named heading-links', () => {
  assert.equal(headingLinks().name, 'heading-links');
});

test('the build hook links headings in every page and skips redirects', (t) => {
  const home = page('<h2 id="a">Home</h2>');
  const about = page('<h3 id="b">About</h3>');
  const dir = build(t, {
    'index.html': home,
    'about/index.html': about,
    'frameworks/index.html': redirect,
    'llms.txt': '<h2 id="a">Not html</h2>',
  });
  const read = (file) => readFileSync(join(dir, file), 'utf8');

  run(dir);

  assert.equal(read('index.html'), linkHeadings(home));
  assert.match(read('index.html'), /href="#a"/);
  assert.equal(read('about/index.html'), linkHeadings(about));
  assert.match(read('about/index.html'), /href="#b"/);
  assert.equal(read('frameworks/index.html'), redirect);
  assert.equal(read('llms.txt'), '<h2 id="a">Not html</h2>');
});

test('the build hook names the file when a heading cannot be linked', (t) => {
  const dir = build(t, {
    'index.html': page('<h2 id="a">Home</h2>'),
    'about/index.html': page('<h2 id="a b">About</h2>'),
  });

  assert.throws(() => run(dir), {
    message: /^heading-links: about[\\/]index\.html: .*"a b"/,
  });
});
