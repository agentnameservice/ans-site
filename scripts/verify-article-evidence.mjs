#!/usr/bin/env node
// Read-only live GitHub evidence verifier for ANS community blog article PRs.
// States: VERIFIED | REVIEW REQUIRED | PENDING | INVALID | UNAVAILABLE
// Blocking states: PENDING, INVALID, UNAVAILABLE.

import { appendFileSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseAndValidateArticle,
  parseGitHubPrUrl,
  parseGitHubRepoUrl,
} from '../src/data/blog.ts';

const GITHUB_API_ORIGIN = 'https://api.github.com';
const BLOCKING_STATES = new Set(['PENDING', 'INVALID', 'UNAVAILABLE']);

export function createGitHubClient({
  token = process.env.GITHUB_TOKEN || '',
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
} = {}) {
  async function requestJson(path) {
    if (!path.startsWith('/')) {
      throw new Error(`Invalid GitHub API path: ${path}`);
    }
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ans-site-article-evidence',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetchImpl(`${GITHUB_API_ORIGIN}${path}`, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 404) return { status: 404, data: null };
      if (res.status === 403 || res.status === 429 || res.status >= 500) {
        return {
          status: res.status,
          unavailable: true,
          error: `GitHub API returned HTTP ${res.status}`,
        };
      }
      if (!res.ok) {
        return {
          status: res.status,
          unavailable: true,
          error: `Unexpected GitHub API HTTP ${res.status}`,
        };
      }
      const data = await res.json();
      return { status: res.status, data };
    } catch (err) {
      return {
        status: 0,
        unavailable: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async function requestPaginated(path, maxPages = 10) {
    const all = [];
    for (let page = 1; page <= maxPages; page++) {
      const sep = path.includes('?') ? '&' : '?';
      const res = await requestJson(`${path}${sep}per_page=100&page=${page}`);
      if (res.unavailable || !Array.isArray(res.data)) return res;
      all.push(...res.data);
      if (res.data.length < 100) return { status: 200, data: all };
    }
    return {
      status: 200,
      unavailable: true,
      error: `Paginated response exceeded ${maxPages * 100} items; diff incomplete`,
    };
  }

  return {
    getPull: (owner, repo, number) =>
      requestJson(`/repos/${owner}/${repo}/pulls/${number}`),
    getPullFiles: (owner, repo, number) =>
      requestPaginated(`/repos/${owner}/${repo}/pulls/${number}/files`),
    getRepo: (owner, repo) => requestJson(`/repos/${owner}/${repo}`),
    getCommit: (owner, repo, sha) =>
      requestJson(`/repos/${owner}/${repo}/commits/${sha}`),
  };
}

function isQualifyingConnectorFile(filename) {
  return (
    /^recipes\/.+\/(?:ans\.json|ans\.yaml)$/.test(filename) &&
    !filename.startsWith('templates/') &&
    !filename.startsWith('fixtures/')
  );
}

function isQualifyingAwesomeAnsFile(filename) {
  return filename === 'README.md' || filename === 'catalog.json';
}

export async function verifyArticleEvidence({
  rawContent,
  fileName,
  sourcePath = fileName,
  client,
  today,
  allowFutureDates = false,
  publicDir,
}) {
  const { article, issues } = parseAndValidateArticle(rawContent, fileName, {
    sourcePath,
    today,
    allowFutureDates,
    publicDir,
  });

  if (issues.length > 0 || !article) {
    const first = issues[0];
    return {
      file: sourcePath,
      category: 'unknown',
      state: 'INVALID',
      field: first?.field ?? 'frontmatter',
      reason: first?.reason ?? 'Article failed offline schema validation.',
      nextStep: first?.remedy ?? 'Fix the validation error and push again.',
      issues,
      notes: [],
    };
  }

  const notes = [];
  let sawReviewRequired = false;

  // 1. Verify implementation repository & commit if present
  if (article.implementation) {
    const parsedRepo = parseGitHubRepoUrl(article.implementation.repository);
    if (!parsedRepo) {
      return {
        file: sourcePath,
        category: article.category,
        state: 'INVALID',
        field: 'implementation.repository',
        reason: 'Implementation repository must be a public github.com URL.',
        nextStep: 'Provide https://github.com/<owner>/<repo>.',
        issues: [],
        notes,
      };
    }

    const repoRes = await client.getRepo(parsedRepo.owner, parsedRepo.repo);
    if (repoRes.unavailable) {
      return {
        file: sourcePath,
        category: article.category,
        state: 'UNAVAILABLE',
        field: 'implementation.repository',
        reason: repoRes.error,
        nextStep:
          'Retry the ANS article evidence check when GitHub API is available.',
        issues: [],
        notes,
      };
    }
    if (repoRes.status === 404 || !repoRes.data || repoRes.data.private) {
      return {
        file: sourcePath,
        category: article.category,
        state: 'INVALID',
        field: 'implementation.repository',
        reason: `Public GitHub repository ${parsedRepo.owner}/${parsedRepo.repo} was not found.`,
        nextStep:
          'Ensure the implementation repository is public and the URL is exact.',
        issues: [],
        notes,
      };
    }

    const commitRes = await client.getCommit(
      parsedRepo.owner,
      parsedRepo.repo,
      article.implementation.ref,
    );
    if (commitRes.unavailable) {
      return {
        file: sourcePath,
        category: article.category,
        state: 'UNAVAILABLE',
        field: 'implementation.ref',
        reason: commitRes.error,
        nextStep:
          'Retry the ANS article evidence check when GitHub API is available.',
        issues: [],
        notes,
      };
    }
    if (commitRes.status === 404 || !commitRes.data?.sha) {
      return {
        file: sourcePath,
        category: article.category,
        state: 'INVALID',
        field: 'implementation.ref',
        reason: `Commit ${article.implementation.ref} does not exist in ${parsedRepo.owner}/${parsedRepo.repo}.`,
        nextStep:
          'Pin a real 40-character commit SHA present in the public repository.',
        issues: [],
        notes,
      };
    }
    notes.push(
      `Verified public repo ${parsedRepo.owner}/${parsedRepo.repo}@${article.implementation.ref.slice(0, 7)}. Reviewer should run the documented example at this commit.`,
    );
  }

  // 2. Verify each contribution entry
  for (let idx = 0; idx < article.contributions.length; idx++) {
    const entry = article.contributions[idx];
    const field = `contributions[${idx}].url`;

    if (
      entry.type === 'connector' ||
      entry.type === 'catalog-listing' ||
      entry.type === 'ans-pr'
    ) {
      const prRef = parseGitHubPrUrl(entry.url || '');
      if (!prRef) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'INVALID',
          field,
          reason: `Malformed GitHub PR URL "${entry.url}".`,
          nextStep: 'Use https://github.com/<owner>/<repo>/pull/<number>.',
          issues: [],
          notes,
        };
      }

      const prRes = await client.getPull(prRef.owner, prRef.repo, prRef.number);
      if (prRes.unavailable) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'UNAVAILABLE',
          field,
          reason: prRes.error,
          nextStep:
            'Retry the ANS article evidence check when GitHub API is available.',
          issues: [],
          notes,
        };
      }
      if (prRes.status === 404 || !prRes.data) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'INVALID',
          field,
          reason: `Pull request ${prRef.owner}/${prRef.repo}#${prRef.number} was not found.`,
          nextStep: 'Provide a valid public pull request URL.',
          issues: [],
          notes,
        };
      }

      const pr = prRes.data;
      const baseFull = pr.base?.repo?.full_name || '';
      if (
        baseFull.toLowerCase() !== `${prRef.owner}/${prRef.repo}`.toLowerCase()
      ) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'INVALID',
          field,
          reason: `PR base repository "${baseFull}" does not match "${prRef.owner}/${prRef.repo}".`,
          nextStep:
            'Link a pull request targeting the official upstream repository.',
          issues: [],
          notes,
        };
      }

      if (pr.state === 'open') {
        return {
          file: sourcePath,
          category: article.category,
          state: 'PENDING',
          field,
          reason: `Qualifying PR ${baseFull}#${prRef.number} is still open.`,
          nextStep: `Keep this article PR open and rerun ANS article evidence after ${baseFull}#${prRef.number} merges.`,
          issues: [],
          notes,
        };
      }

      if (!pr.merged_at) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'INVALID',
          field,
          reason: `PR ${baseFull}#${prRef.number} was closed without being merged.`,
          nextStep: 'Link a merged qualifying pull request.',
          issues: [],
          notes,
        };
      }

      const filesRes = await client.getPullFiles(
        prRef.owner,
        prRef.repo,
        prRef.number,
      );
      if (filesRes.unavailable || !Array.isArray(filesRes.data)) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'UNAVAILABLE',
          field,
          reason: filesRes.error || 'Unable to inspect PR changed files.',
          nextStep:
            'Retry the ANS article evidence check when GitHub API is available.',
          issues: [],
          notes,
        };
      }

      const changedFiles = filesRes.data.map((f) => f.filename);
      if (entry.type === 'connector') {
        if (!changedFiles.some(isQualifyingConnectorFile)) {
          return {
            file: sourcePath,
            category: article.category,
            state: 'INVALID',
            field,
            reason: `Merged PR ${baseFull}#${prRef.number} did not add or update a recipe manifest under recipes/ (ans.json or ans.yaml).`,
            nextStep:
              'Link a merged PR that adds or materially improves a connector recipe under recipes/.',
            issues: [],
            notes,
          };
        }
      } else if (entry.type === 'catalog-listing') {
        if (!changedFiles.some(isQualifyingAwesomeAnsFile)) {
          return {
            file: sourcePath,
            category: article.category,
            state: 'INVALID',
            field,
            reason: `Merged PR ${baseFull}#${prRef.number} did not modify README.md or catalog.json in awesome-ans.`,
            nextStep:
              'Link a merged PR that adds a qualifying project listing to awesome-ans.',
            issues: [],
            notes,
          };
        }
      } else if (entry.type === 'ans-pr' && changedFiles.length === 0) {
        return {
          file: sourcePath,
          category: article.category,
          state: 'INVALID',
          field,
          reason: `Merged PR ${baseFull}#${prRef.number} has no changed files.`,
          nextStep: 'Link a substantive merged ANS contribution.',
          issues: [],
          notes,
        };
      }

      const prAuthor = pr.user?.login || 'unknown';
      notes.push(
        `Verified merged PR ${baseFull}#${prRef.number} (PR author: @${prAuthor}, merge commit: ${(pr.merge_commit_sha || '').slice(0, 7)}). Reviewer must confirm authorship/team relationship ("${entry.relationship}") and substance.`,
      );
    } else if (
      entry.type === 'inline-example' ||
      entry.type === 'original-analysis' ||
      entry.type === 'proposal' ||
      entry.type === 'project-record' ||
      entry.type === 'authorization'
    ) {
      sawReviewRequired = true;
      notes.push(
        `Manual verification required for ${entry.type} (${entry.section || entry.url || entry.mode}): "${entry.relationship}".`,
      );
    }
  }

  if (article.readinessReport) {
    notes.push(
      `Optional readinessReport provided (${article.readinessReport}): reviewer should confirm the report matches the cited repository, commit, and evidence scope without inferring live identity from local fixtures.`,
    );
  }

  const finalState = sawReviewRequired ? 'REVIEW REQUIRED' : 'VERIFIED';
  return {
    file: sourcePath,
    category: article.category,
    state: finalState,
    field: 'contributions',
    reason:
      finalState === 'VERIFIED'
        ? 'All machine-verifiable contribution facts passed. Editorial and reproducibility review still required.'
        : 'Offline checks passed for an allowed manual review route. Formal reviewer confirmation required before merge.',
    nextStep:
      finalState === 'VERIFIED'
        ? 'Maintainer should confirm authorship, reproduce the example, and complete the editorial checklist.'
        : 'Maintainer should verify the cited section, source, or authorization before approval.',
    issues: [],
    notes,
  };
}

export async function verifyChangedArticles({
  files,
  readFile = (p) => readFileSync(p, 'utf8'),
  client,
  today,
  allowFutureDates = false,
  publicDir,
}) {
  const articleFiles = files.filter(
    (f) =>
      /^src\/content\/blog\/[^/]+\.md$/.test(f) && !f.endsWith('/README.md'),
  );

  if (articleFiles.length === 0) {
    return {
      ok: true,
      noOp: true,
      results: [],
      summary:
        '### ANS article evidence\n\nNo added or modified articles under `src/content/blog/`. Explicit no-op pass.\n',
    };
  }

  const results = [];
  for (const filePath of articleFiles) {
    const rawContent = readFile(filePath);
    const res = await verifyArticleEvidence({
      rawContent,
      fileName: basename(filePath),
      sourcePath: filePath,
      client,
      today,
      allowFutureDates,
      publicDir,
    });
    results.push(res);
  }

  const blocked = results.some((r) => BLOCKING_STATES.has(r.state));
  const rows = results.map(
    (r) =>
      `| \`${r.file}\` | \`${r.category}\` | **${r.state}** | ${r.reason} | ${r.nextStep} |`,
  );
  const summary = [
    '### ANS article evidence',
    '',
    '| Article | Category | State | Reason | Next step |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');

  return { ok: !blocked, noOp: false, results, summary };
}

// CLI entrypoint
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const allowFutureDates = args.includes('--allow-future-dates');
  const files = args.filter((a) => !a.startsWith('--'));
  const client = createGitHubClient();

  const report = await verifyChangedArticles({
    files,
    client,
    allowFutureDates,
    publicDir: 'public',
  });

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.summary);
  }

  if (report.noOp) {
    console.log(
      'ANS article evidence: no blog articles changed (explicit no-op pass).',
    );
    process.exit(0);
  }

  for (const r of report.results) {
    const line = `${r.file} · ${r.field} · ${r.state} — ${r.reason} ${r.nextStep}`;
    if (BLOCKING_STATES.has(r.state)) {
      console.error(`::error file=${r.file}::${line}`);
    } else {
      console.log(`::notice file=${r.file}::${line}`);
    }
    for (const note of r.notes) {
      console.log(`  note: ${note}`);
    }
  }

  process.exit(report.ok ? 0 : 1);
}
