#!/usr/bin/env node
// Offline per-file validator for ANS community blog articles.
// Usage: node scripts/validate-blog-article.mjs <path-to-article.md> [--allow-future-dates]

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseAndValidateArticle } from '../src/data/blog.ts';

const args = process.argv.slice(2);
const allowFutureDates = args.includes('--allow-future-dates');
const files = args.filter((a) => !a.startsWith('--'));

if (files.length === 0) {
  console.error(
    'Usage: node scripts/validate-blog-article.mjs <path-to-article.md> [--allow-future-dates]',
  );
  process.exit(2);
}

let failed = false;
for (const filePath of files) {
  let raw;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch (err) {
    console.error(`${filePath} · file · Unable to read file (${err.message}).`);
    failed = true;
    continue;
  }

  const { article, issues } = parseAndValidateArticle(raw, basename(filePath), {
    sourcePath: filePath,
    allowFutureDates,
    publicDir: 'public',
  });

  if (issues.length > 0 || !article) {
    failed = true;
    for (const issue of issues) {
      console.error(
        `${issue.file} · ${issue.field} · INVALID — ${issue.reason} Fix: ${issue.remedy}`,
      );
    }
  } else {
    console.log(
      `OK ${filePath} (slug=${article.slug}, category=${article.category}, projects=${article.projects.join(',')})`,
    );
  }
}

process.exit(failed ? 1 : 0);
