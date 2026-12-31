import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProfileLinksExport,
  getPublishedProfiles,
  implementationProfiles,
  validateProfiles,
} from '../src/data/profiles.ts';

test('implementationProfiles ships 10 distinct valid published profiles', () => {
  validateProfiles(implementationProfiles);
  const published = getPublishedProfiles(implementationProfiles);
  assert.equal(published.length, 10);
  assert.equal(new Set(published.map((p) => p.slug)).size, 10);
});

test('buildProfileLinksExport produces valid ans-profile-links.v1 and excludes drafts', () => {
  const draft = {
    ...implementationProfiles[0],
    slug: 'unpublished-draft',
    published: false,
  };
  const exported = buildProfileLinksExport(
    [...implementationProfiles, draft],
    (path) => `https://ansinfo.ai/${path}`,
  );
  assert.equal(exported.version, 'ans-profile-links.v1');
  assert.equal(exported.profiles.length, 10);
  assert.ok(!exported.profiles.some((p) => p.slug === 'unpublished-draft'));
  for (const entry of exported.profiles) {
    assert.match(
      entry.url,
      /^https:\/\/ansinfo\.ai\/implementations\/[a-z0-9-]+\/$/,
    );
    assert.equal(entry.setupUrl, `${entry.url}#setup`);
  }
});

test('validateProfiles rejects duplicate slugs, bad SHAs, non-HTTPS URLs, and invalid catalog IDs', () => {
  assert.throws(() =>
    validateProfiles([implementationProfiles[0], implementationProfiles[0]]),
  );
  assert.throws(() =>
    validateProfiles([
      { ...implementationProfiles[0], slug: 'bad-sha', pinnedRevision: 'main' },
    ]),
  );
  assert.throws(() =>
    validateProfiles([
      {
        ...implementationProfiles[0],
        slug: 'bad-url',
        sourceUrl: 'http://example.com/repo',
      },
    ]),
  );
  assert.throws(() =>
    validateProfiles([
      {
        ...implementationProfiles[0],
        slug: 'bad-cat',
        catalogId: 'invalid-id',
      },
    ]),
  );
});
