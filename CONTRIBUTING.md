# Contributing

Contributions to the ANS website are welcome. Follow the project's
[Code of Conduct](https://github.com/agentnameservice/ans-spec/blob/main/CODE_OF_CONDUCT.md).

## Making changes

1. Follow the development instructions in [README.md](README.md).
2. Create a branch and make a focused change. Most written content lives in
   `src/pages/*.md`.
3. Run `npm run verify`. Check layout changes at desktop and mobile widths and
   confirm keyboard navigation works.
4. Open a pull request describing the change and its validation. Include
   screenshots for visual changes and disclose AI assistance when applicable.

Keep protocol descriptions aligned with the canonical specifications and
governance summaries aligned with the project records. Integration listings
should link to public source and documentation and identify research previews
and examples accurately.

Readers can link to a section heading. A heading with an `id` becomes a link
to itself when the site is built, so give each new `h2` on an `.astro` page a
short `id`. A Markdown heading takes its `id` from its text, so rewording it
changes its address. To keep the old address, write the heading as HTML with
the old `id`, for example `<h2 id="use-cases">Where ANS fits</h2>`.

## Submitting a community blog article

Original developer articles live as plain Markdown files under
`src/content/blog/<lowercase-slug>.md`. Use `templates/community-article.md` as
a starting point and read the full guide at `/blog/submit/`.

1. Pick a descriptive lowercase slug (`[a-z0-9]+(-[a-z0-9]+)*`). Titles can be
   edited later without changing the published URL.
2. Include required frontmatter (`title`, `summary`, `date`, `author`,
   `category`, `contributions`, `projects`) and cite verifiable evidence for the
   chosen category. Proposed category rules are documented on `/blog/submit/`.
3. Validate locally before opening a pull request:
   ```sh
   node scripts/validate-blog-article.mjs src/content/blog/<your-slug>.md
   npm run verify
   ```
4. Sign off commits with `git commit -s` and open a pull request against `main`.
   Every article PR runs offline validation plus the read-only
   `ANS article evidence` check.

### Reviewer checklist for community articles

- Confirm `ANS article evidence` passed (`VERIFIED` or `REVIEW REQUIRED` for an
  allowed manual route) on the latest commit SHA. Never merge while `PENDING`,
  `INVALID`, or `UNAVAILABLE`.
- Verify authorship, public affiliation, and conflicts of interest. Do not
  equate GitHub username matching with authorship.
- Reproduce documented technical steps at the cited revision and confirm local
  fixtures are never represented as live public ANS registrations.
- Check neutrality, public citations, image permissions/alt text, and licensing.
- To remove a published article, delete `src/content/blog/<slug>.md` and any
  dedicated images under `public/images/blog/` through a reviewed PR.

## Submitting news

The News page lists news about the ANS and Trust Index open source projects.
An item qualifies when its subject is one of the following:

- The ANS or Trust Index specifications, or a repository in the
  [agentnameservice GitHub organization](https://github.com/agentnameservice),
  including releases and reference implementation milestones. Tag each item
  with the projects it covers: `ANS`, `Trust Index`, or both.
- A project announcement, such as a Linux Foundation press release or a
  governance decision.
- An integration between ANS and another open source project or open
  standard, for example a directory, gateway, or discovery specification that
  verifies ANS identities. Tag these items `Interoperability`.

General AI-agent or industry news does not qualify, and neither does a company
or product announcement that mentions ANS in passing. A vendor article
qualifies only when ANS itself is its subject.

To suggest an item, open an issue in this repository with the link. To add one,
append an entry to `src/data/news.ts` with the published title, date, source,
`kind` (`Press release` or `Blog post`), `projects` (`ANS`, `Trust Index`, or
both), and any `topics`. Write a two-sentence summary that states what the
item reports, in neutral language. Keep the summary vendor neutral: the
`source` field names the publisher, so make the post or its authors the
subject, described by role only when the byline supports it, and leave company
names out unless the item is about those organizations, as a press release
listing its supporters is. The page sorts items newest first and
builds a filter page for every kind, project, and topic in use. Add a new
project or topic to the `Project` or `Topic` type before using it.

## Developer Certificate of Origin

Sign off each commit to certify the [Developer Certificate of Origin](DCO):

```sh
git commit -s
```

## Security reports

Follow the [ANS security policy](https://github.com/agentnameservice/ans-spec/blob/main/SECURITY.md)
for suspected vulnerabilities. Do not include vulnerability details in a public issue.
