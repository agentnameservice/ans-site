import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyEvents,
  communityEvents,
  formatEventSchedule,
  getCountdownParts,
  getEventState,
  validateEvents,
  withEventUtm,
} from '../src/data/events.ts';

const kickoff = communityEvents[0];

test('kickoff matches confirmed public schedule', () => {
  assert.equal(communityEvents.length, 1);
  assert.equal(kickoff.id, 'ans-community-kickoff-2027');
  assert.equal(kickoff.start, '2027-01-13T17:00:00.000Z');
  assert.equal(kickoff.end, '2027-01-13T19:00:00.000Z');
  assert.equal(kickoff.timeZone, 'America/New_York');
  assert.equal(kickoff.registration, 'https://luma.com/6jvq9h3z');
  assert.equal(
    formatEventSchedule(kickoff),
    'Wednesday, January 13, 2027 · Noon–2 PM ET',
  );
});

test('time boundaries transition cleanly at 16:59:59Z, 17:00:00Z, and 19:00:00Z', () => {
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T16:59:59.000Z')),
    'upcoming',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T17:00:00.000Z')),
    'in-progress',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T18:59:59.000Z')),
    'in-progress',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T19:00:00.000Z')),
    'past',
  );
});

test('classifyEvents removes featured event once ended and keeps past archive', () => {
  const before = classifyEvents(
    communityEvents,
    new Date('2027-01-13T16:59:59.000Z'),
  );
  assert.equal(before.featured?.id, kickoff.id);
  assert.equal(before.featuredState, 'upcoming');
  assert.equal(before.past.length, 0);

  const during = classifyEvents(
    communityEvents,
    new Date('2027-01-13T17:00:00.000Z'),
  );
  assert.equal(during.featured?.id, kickoff.id);
  assert.equal(during.featuredState, 'in-progress');
  assert.equal(during.past.length, 0);

  const after = classifyEvents(
    communityEvents,
    new Date('2027-01-13T19:00:00.000Z'),
  );
  assert.equal(after.featured, null);
  assert.equal(after.featuredState, null);
  assert.equal(after.upcoming.length, 0);
  assert.equal(after.past.length, 1);
});

test('classifyEvents handles empty list, missing optional fields, and ordering', () => {
  const empty = classifyEvents([], new Date('2027-01-01T00:00:00.000Z'));
  assert.equal(empty.featured, null);
  assert.equal(empty.upcoming.length, 0);
  assert.equal(empty.past.length, 0);

  const fixtures = [
    {
      id: 'later-event',
      title: 'Later session',
      summary: 'Second future session.',
      start: '2027-03-10T17:00:00.000Z',
      end: '2027-03-10T18:00:00.000Z',
      timeZone: 'America/New_York',
      location: 'Online',
      price: 'Free',
      registration: 'https://example.org/later',
      type: 'workshop',
    },
    {
      id: 'sooner-event',
      title: 'Sooner session',
      summary: 'First future session.',
      start: '2027-02-10T17:00:00.000Z',
      end: '2027-02-10T18:00:00.000Z',
      timeZone: 'America/New_York',
      location: 'Online',
      price: 'Free',
      registration: 'https://example.org/sooner',
      type: 'meeting',
    },
    {
      id: 'older-past',
      title: 'Older past session',
      summary: 'Older past.',
      start: '2026-10-01T17:00:00.000Z',
      end: '2026-10-01T18:00:00.000Z',
      timeZone: 'America/New_York',
      location: 'Online',
      price: 'Free',
      registration: 'https://example.org/old',
      type: 'community',
    },
    {
      id: 'newer-past',
      title: 'Newer past session',
      summary: 'Newer past.',
      start: '2026-11-01T17:00:00.000Z',
      end: '2026-11-01T18:00:00.000Z',
      timeZone: 'America/New_York',
      location: 'Online',
      price: 'Free',
      registration: 'https://example.org/new',
      type: 'community',
      recording: 'https://example.org/recording',
    },
  ];

  const classified = classifyEvents(
    fixtures,
    new Date('2027-01-01T00:00:00.000Z'),
  );
  assert.equal(classified.featured?.id, 'sooner-event');
  assert.deepEqual(
    classified.upcoming.map((e) => e.id),
    ['sooner-event', 'later-event'],
  );
  assert.deepEqual(
    classified.past.map((e) => e.id),
    ['newer-past', 'older-past'],
  );
});

test('validateEvents rejects duplicate IDs, non-HTTPS URLs, and invalid ranges', () => {
  assert.throws(() => validateEvents([kickoff, kickoff]), /Duplicate event id/);
  assert.throws(
    () =>
      validateEvents([
        { ...kickoff, id: 'bad-url', registration: 'http://luma.com/6jvq9h3z' },
      ]),
    /https URL/,
  );
  assert.throws(
    () =>
      validateEvents([
        { ...kickoff, id: 'bad-range', end: '2027-01-13T17:00:00.000Z' },
      ]),
    /end must be after start/,
  );
  assert.throws(
    () => validateEvents([{ ...kickoff, id: 'bad-time', start: 'not-a-date' }]),
    /Invalid timestamps/,
  );
});

test('getCountdownParts computes days, hours, minutes, seconds and clamps at zero', () => {
  const before = getCountdownParts(
    '2027-01-13T17:00:00.000Z',
    new Date('2027-01-11T14:29:15.000Z'),
  );
  assert.equal(before.days, 2);
  assert.equal(before.hours, 2);
  assert.equal(before.minutes, 30);
  assert.equal(before.seconds, 45);

  const past = getCountdownParts(
    '2027-01-13T17:00:00.000Z',
    new Date('2027-01-13T19:00:00.000Z'),
  );
  assert.equal(past.days, 0);
  assert.equal(past.hours, 0);
  assert.equal(past.minutes, 0);
  assert.equal(past.seconds, 0);
  assert.equal(past.totalMs, 0);
});

test('withEventUtm appends ANS-owned UTM parameters to external event URLs', () => {
  const tagged = withEventUtm(
    'https://luma.com/6jvq9h3z',
    'ans-community-kickoff-2027',
    'community-featured',
  );
  assert.equal(
    tagged,
    'https://luma.com/6jvq9h3z?utm_source=ansinfo&utm_medium=website&utm_campaign=ans-community-kickoff-2027&utm_content=community-featured',
  );
});
