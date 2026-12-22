import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeXml,
  gradeForScore,
  loadCatalogBadges,
  parseCatalogBadges,
  renderBadgeSvg,
} from '../src/data/badges.ts';

test('escapeXml escapes special XML characters', () => {
  assert.equal(
    escapeXml(`<a & "b" 'c'>`),
    '&lt;a &amp; &quot;b&quot; &#39;c&#39;&gt;',
  );
});

test('renderBadgeSvg produces a clean accessible SVG', () => {
  const svg = renderBadgeSvg({
    label: 'ANS Readiness',
    value: 'recipe tested',
    accent: '#0f766e',
  });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /<title>ANS Readiness: recipe tested<\/title>/);
  assert.match(svg, /aria-label="ANS Readiness: recipe tested"/);
  assert(!svg.includes('<script'), 'SVG must not include scripts');
});

test('parseCatalogBadges keeps project entries, ignores child entries, and applies evidence labels', () => {
  const badges = parseCatalogBadges({
    version: 'ans-catalog.v1',
    entries: [
      {
        id: 'github:agentnameservice/ans-sdk-go',
        parent: null,
        name: 'ans-sdk-go',
        url: 'https://github.com/agentnameservice/ans-sdk-go',
        description: 'Go SDK.',
        category: 'sdks-and-cli',
        evidence: [],
      },
      {
        id: 'github:agentnameservice/ans-sdk-java:path:examples',
        parent: 'github:agentnameservice/ans-sdk-java',
        name: 'Examples',
        url: 'https://github.com/agentnameservice/ans-sdk-java/tree/main/examples',
        description: 'Examples.',
        category: 'examples-and-recipes',
        evidence: [],
      },
      {
        id: 'github:example/remote-mcp',
        parent: null,
        name: 'remote-mcp',
        url: 'https://github.com/example/remote-mcp',
        description: 'Remote MCP.',
        category: 'examples-and-recipes',
        evidence: [
          {
            type: 'readiness-report',
            url: 'https://github.com/agentnameservice/ans-connectors/tree/main/recipes/remote-mcp/example',
            date: '2026-12-10',
            score: 78,
            labels: ['recipe_tested'],
          },
          {
            type: 'readiness-report',
            url: 'https://github.com/agentnameservice/ans-connectors/tree/main/recipes/remote-mcp/example',
            date: '2026-12-18',
            score: 96,
            grade: 'A',
            labels: ['recipe_tested'],
          },
        ],
      },
      {
        id: 'github:example/partial-mcp',
        parent: null,
        name: 'partial-mcp',
        url: 'https://github.com/example/partial-mcp',
        description: 'Partial score MCP.',
        category: 'examples-and-recipes',
        evidence: [
          {
            type: 'readiness-report',
            date: '2026-12-18',
            score: 82,
            labels: ['recipe_tested'],
          },
        ],
      },
      {
        id: 'github:../escape/repo',
        parent: null,
        name: 'invalid',
        url: 'https://github.com/../escape/repo',
        description: 'Invalid.',
        category: 'examples-and-recipes',
        evidence: [],
      },
    ],
  });

  assert.equal(badges.length, 3);
  assert.deepEqual(badges[0], {
    owner: 'agentnameservice',
    repo: 'ans-sdk-go',
    label: 'Awesome ANS',
    value: 'listed',
    accent: '#334155',
  });
  assert.deepEqual(badges[1], {
    owner: 'example',
    repo: 'remote-mcp',
    label: 'ANS Readiness',
    value: '96/100 (A)',
    accent: '#0f766e',
  });
  assert.deepEqual(badges[2], {
    owner: 'example',
    repo: 'partial-mcp',
    label: 'ANS Readiness',
    value: '82/100 (B)',
    accent: '#1d4ed8',
  });
  assert.equal(gradeForScore(90), 'A');
  assert.equal(gradeForScore(75), 'C');
  assert.equal(gradeForScore(55), 'F');
});

test('loadCatalogBadges rejects on HTTP 503 when syncCatalog is enabled', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response('Service Unavailable', { status: 503 });
  try {
    await assert.rejects(
      () => loadCatalogBadges(true),
      /Catalog fetch failed with HTTP 503/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('loadCatalogBadges rejects when synced catalog has no usable badges', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ version: 'ans-catalog.v1', entries: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  try {
    await assert.rejects(
      () => loadCatalogBadges(true),
      /Catalog contained no usable repository badges/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('loadCatalogBadges uses fallback offline without calling fetch', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error('fetch should not be called offline');
  };
  try {
    const badges = await loadCatalogBadges(false);
    assert.equal(called, false);
    assert.ok(badges.length > 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
