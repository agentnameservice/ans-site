#!/usr/bin/env node
// Offline per-file validator for ANS community blog articles.
// Usage: node scripts/validate-blog-article.mjs <path-to-article.md> [--allow-future-dates]

import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseAndValidateArticle } from '../src/data/blog.ts';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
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
  });

  if (article) {
    const assetPaths = [
      ...(article.cover
        ? [{ field: 'cover.src', src: article.cover.src }]
        : []),
      ...[...article.html.matchAll(/<img src="(\/images\/blog\/[^"]+)"/g)].map(
        (m) => ({ field: 'body', src: m[1] }),
      ),
    ];
    for (const asset of assetPaths) {
      const diskPath = join('public', asset.src.slice(1));
      if (!existsSync(diskPath)) {
        issues.push({
          file: filePath,
          field: asset.field,
          reason: `Local image asset "${asset.src}" does not exist under public/.`,
          remedy: 'Commit the local image file under public/images/blog/.',
        });
      } else if (statSync(diskPath).size > MAX_IMAGE_BYTES) {
        issues.push({
          file: filePath,
          field: asset.field,
          reason: `Local image asset "${asset.src}" exceeds the 2 MiB size limit.`,
          remedy: 'Optimize or resize the image below 2 MiB.',
        });
      }
    }
  }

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
