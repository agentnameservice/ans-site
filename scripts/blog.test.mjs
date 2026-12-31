import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import {
  loadBlogArticlesFromRecord,
  parseAndValidateArticle,
} from '../src/data/blog.ts';
import {
  verifyArticleEvidence,
  verifyChangedArticles,
} from './verify-article-evidence.mjs';

const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);

const VALID_TUTORIAL = `---
title: "What a local ANS check can verify"
summary: "A developer runs an identity check against a local fixture and explains what it proves."
date: "2026-12-20"
author: "Example Contributor"
category: technical-tutorial
contributions:
  - type: inline-example
    section: "What the example tests"
    relationship: "I wrote and tested the local exercise in this section."
affiliation: "Example Project"
projects: ["ANS"]
---

## What the example tests

Run the local verification fixture and inspect the output.
`;

const VALID_SPOTLIGHT = `---
title: "Connecting an MCP gateway to ANS"
summary: "Walkthrough of a pinned MCP gateway integration verified with the ANS Go SDK."
date: "2026-12-20"
author: "Jane Developer"
affiliation: "Gateway Team"
category: integration-spotlight
contributions:
  - type: connector
    url: "https://github.com/agentnameservice/ans-connectors/pull/42"
    relationship: "Our team maintains the gateway recipe."
implementation:
  repository: "https://github.com/example-org/mcp-gateway"
  ref: "${SHA_A}"
projects: ["ANS", "Trust Index"]
topics: ["Interoperability"]
---

## Setup

Install dependencies and run the pinned revision.
`;

function mockClient(overrides = {}) {
  return {
    async getPull(owner, repo, number) {
      if (overrides.getPull) return overrides.getPull(owner, repo, number);
      return {
        status: 200,
        data: {
          state: 'closed',
          merged_at: '2026-12-19T10:00:00Z',
          merge_commit_sha: SHA_B,
          user: { login: 'team-maintainer' },
          base: { repo: { full_name: `${owner}/${repo}` } },
        },
      };
    },
    async getPullFiles(owner, repo, number) {
      if (overrides.getPullFiles)
        return overrides.getPullFiles(owner, repo, number);
      return {
        status: 200,
        data: [{ filename: 'recipes/remote-mcp/gateway/ans.json' }],
      };
    },
    async getRepo(owner, repo) {
      if (overrides.getRepo) return overrides.getRepo(owner, repo);
      return {
        status: 200,
        data: { full_name: `${owner}/${repo}`, private: false },
      };
    },
    async getCommit(owner, repo, sha) {
      if (overrides.getCommit) return overrides.getCommit(owner, repo, sha);
      return { status: 200, data: { sha } };
    },
  };
}

test('offline schema accepts valid first-time tutorial and spotlight', () => {
  const tut = parseAndValidateArticle(VALID_TUTORIAL, 'local-ans-check.md', {
    today: '2026-12-27',
  });
  assert.equal(tut.issues.length, 0);
  assert.equal(tut.article?.slug, 'local-ans-check');
  assert.equal(tut.article?.headings[0]?.id, 'what-the-example-tests');

  const spot = parseAndValidateArticle(VALID_SPOTLIGHT, 'mcp-gateway.md', {
    today: '2026-12-27',
  });
  assert.equal(spot.issues.length, 0);
  assert.equal(spot.article?.implementation?.ref, SHA_A);
});

test('offline schema rejects invalid dates, future dates, reserved slugs, unknown keys, raw HTML, and missing sections', () => {
  const future = parseAndValidateArticle(
    VALID_TUTORIAL.replace('2026-12-20', '2029-01-01'),
    'future-post.md',
    { today: '2026-12-27' },
  );
  assert.ok(future.issues.some((i) => i.field === 'date'));

  const badDate = parseAndValidateArticle(
    VALID_TUTORIAL.replace('2026-12-20', '2026-02-30'),
    'bad-date.md',
    { today: '2026-12-27' },
  );
  assert.ok(badDate.issues.some((i) => i.field === 'date'));

  const reserved = parseAndValidateArticle(VALID_TUTORIAL, 'submit.md', {
    today: '2026-12-27',
  });
  assert.ok(reserved.issues.some((i) => i.field === 'filename'));

  const secretOverride = parseAndValidateArticle(
    VALID_TUTORIAL.replace(
      'projects: ["ANS"]',
      'projects: ["ANS"]\nverified: true',
    ),
    'override.md',
    { today: '2026-12-27' },
  );
  assert.ok(secretOverride.issues.some((i) => i.field === 'verified'));

  const rawHtml = parseAndValidateArticle(
    VALID_TUTORIAL + '\n<script>alert(1)</script>\n',
    'xss.md',
    { today: '2026-12-27' },
  );
  assert.ok(rawHtml.issues.some((i) => i.field === 'body'));

  const missingSection = parseAndValidateArticle(
    VALID_TUTORIAL.replace('## What the example tests', '## Something else'),
    'missing-sec.md',
    { today: '2026-12-27' },
  );
  assert.ok(
    missingSection.issues.some((i) => i.field === 'contributions[0].section'),
  );
});

test('loadBlogArticlesFromRecord handles empty set and deterministic newest-first sorting', () => {
  assert.deepEqual(loadBlogArticlesFromRecord({}, { today: '2026-12-27' }), []);

  const loaded = loadBlogArticlesFromRecord(
    {
      '../content/blog/older-post.md': VALID_TUTORIAL.replace(
        '2026-12-20',
        '2026-12-10',
      ),
      '../content/blog/newer-post.md': VALID_TUTORIAL,
    },
    { today: '2026-12-27' },
  );
  assert.deepEqual(
    loaded.map((a) => a.slug),
    ['newer-post', 'older-post'],
  );
});

test('evidence gate: integration-spotlight with merged connector & pinned commit -> VERIFIED', async () => {
  const res = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'mcp-gateway.md',
    client: mockClient(),
    today: '2026-12-27',
  });
  assert.equal(res.state, 'VERIFIED');
  assert.ok(res.notes.some((n) => n.includes('team-maintainer')));
});

test('evidence gate: integration-spotlight with listing only (no implementation) -> INVALID', async () => {
  const noImpl = `---
title: "Listing only spotlight"
summary: "Missing implementation block."
date: "2026-12-20"
author: "Dev"
category: integration-spotlight
contributions:
  - type: catalog-listing
    url: "https://github.com/agentnameservice/awesome-ans/pull/10"
    relationship: "Added listing."
projects: ["ANS"]
---

## Overview

Body text.
`;
  const res = await verifyArticleEvidence({
    rawContent: noImpl,
    fileName: 'listing-only.md',
    client: mockClient(),
    today: '2026-12-27',
  });
  assert.equal(res.state, 'INVALID');
  assert.equal(res.field, 'implementation');
});

test('evidence gate: open PR -> PENDING, rerun after merge -> VERIFIED', async () => {
  let merged = false;
  const client = mockClient({
    getPull: async (owner, repo) => ({
      status: 200,
      data: {
        state: merged ? 'closed' : 'open',
        merged_at: merged ? '2026-12-21T12:00:00Z' : null,
        merge_commit_sha: merged ? SHA_B : null,
        user: { login: 'dev' },
        base: { repo: { full_name: `${owner}/${repo}` } },
      },
    }),
  });

  const pending = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client,
    today: '2026-12-27',
  });
  assert.equal(pending.state, 'PENDING');

  merged = true;
  const verified = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client,
    today: '2026-12-27',
  });
  assert.equal(verified.state, 'VERIFIED');
});

test('evidence gate: closed unmerged PR, unrelated files, missing commit -> INVALID', async () => {
  const closed = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client: mockClient({
      getPull: async (owner, repo) => ({
        status: 200,
        data: {
          state: 'closed',
          merged_at: null,
          user: { login: 'dev' },
          base: { repo: { full_name: `${owner}/${repo}` } },
        },
      }),
    }),
    today: '2026-12-27',
  });
  assert.equal(closed.state, 'INVALID');

  const unrelated = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client: mockClient({
      getPullFiles: async () => ({
        status: 200,
        data: [{ filename: 'README.md' }],
      }),
    }),
    today: '2026-12-27',
  });
  assert.equal(unrelated.state, 'INVALID');

  const missingCommit = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client: mockClient({
      getCommit: async () => ({ status: 404, data: null }),
    }),
    today: '2026-12-27',
  });
  assert.equal(missingCommit.state, 'INVALID');
});

test('evidence gate: first-time tutorial with inline exercise -> REVIEW REQUIRED', async () => {
  const res = await verifyArticleEvidence({
    rawContent: VALID_TUTORIAL,
    fileName: 'local-ans-check.md',
    client: mockClient(),
    today: '2026-12-27',
  });
  assert.equal(res.state, 'REVIEW REQUIRED');
});

test('evidence gate: API rate limit / outage -> UNAVAILABLE (blocking)', async () => {
  const res = await verifyArticleEvidence({
    rawContent: VALID_SPOTLIGHT,
    fileName: 'gateway.md',
    client: mockClient({
      getPull: async () => ({
        status: 429,
        unavailable: true,
        error: 'GitHub API returned HTTP 429',
      }),
    }),
    today: '2026-12-27',
  });
  assert.equal(res.state, 'UNAVAILABLE');
});

test('evidence gate: unrelated PR is explicit no-op; mixed articles block on failing item', async () => {
  const noop = await verifyChangedArticles({
    files: ['src/pages/about.md', 'README.md'],
    client: mockClient(),
    today: '2026-12-27',
  });
  assert.equal(noop.ok, true);
  assert.equal(noop.noOp, true);

  const mixed = await verifyChangedArticles({
    files: ['src/content/blog/good.md', 'src/content/blog/bad.md'],
    readFile: (p) =>
      p.endsWith('good.md')
        ? VALID_TUTORIAL
        : VALID_TUTORIAL.replace('## What the example tests', '## Wrong'),
    client: mockClient(),
    today: '2026-12-27',
  });
  assert.equal(mixed.ok, false);
  assert.equal(mixed.results[0].state, 'REVIEW REQUIRED');
  assert.equal(mixed.results[1].state, 'INVALID');
});

test('verify-article-evidence CLI runs cleanly when invoked via relative path', () => {
  const out = execFileSync(
    process.execPath,
    ['../scripts/verify-article-evidence.mjs', 'README.md'],
    { cwd: 'src', encoding: 'utf8' },
  );
  assert.match(out, /explicit no-op pass/);
});
