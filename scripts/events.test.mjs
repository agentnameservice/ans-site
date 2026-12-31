import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEventJsonLd,
  classifyEvents,
  communityEvents,
  formatEventSchedule,
  getCountdownParts,
  getEventState,
  getPublishedEvents,
  isParticipationOpen,
  speakerInitials,
  validateEvents,
  withEventUtm,
} from '../src/data/events.ts';

const kickoff = communityEvents[0];

test('kickoff transitions cleanly at Jan 13 16:59, 17:00, 18:59, and 19:00 UTC', () => {
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T16:59:59Z')),
    'upcoming',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T17:00:00Z')),
    'in-progress',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T18:59:59Z')),
    'in-progress',
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-13T19:00:00Z')),
    'past',
  );
});

test('Bring Your Use Case cutoff hides at Jan 9, 2027 05:00 UTC while registration remains separate', () => {
  assert.equal(
    isParticipationOpen(kickoff, new Date('2027-01-09T04:59:59Z')),
    true,
  );
  assert.equal(
    isParticipationOpen(kickoff, new Date('2027-01-09T05:00:00Z')),
    false,
  );
  assert.equal(
    getEventState(kickoff, new Date('2027-01-09T05:00:00Z')),
    'upcoming',
  );
});

test('formats kickoff in EST and respects daylight saving for summer fixtures', () => {
  const winterSchedule = formatEventSchedule(kickoff);
  assert.match(winterSchedule, /Wednesday, January 13, 2027/);
  assert.match(winterSchedule, /Noon–2 PM EST/);

  const summerFixture = {
    ...kickoff,
    id: 'summer-workshop-2027',
    start: '2027-07-14T16:00:00.000Z',
    end: '2027-07-14T18:00:00.000Z',
    timeZone: 'America/New_York',
  };
  assert.match(formatEventSchedule(summerFixture), /Noon–2 PM EDT/);

  const tokyoFixture = {
    ...kickoff,
    id: 'tokyo-workshop-2027',
    start: '2027-07-14T05:00:00.000Z',
    end: '2027-07-14T07:00:00.000Z',
    timeZone: 'Asia/Tokyo',
  };
  assert.match(formatEventSchedule(tokyoFixture), /2–4 PM/);
});

test('getCountdownParts clamps negative values to zero', () => {
  const exact = getCountdownParts(
    '2027-01-13T17:00:00.000Z',
    new Date('2027-01-12T15:30:15.000Z'),
  );
  assert.equal(exact.days, 1);
  assert.equal(exact.hours, 1);
  assert.equal(exact.minutes, 29);
  assert.equal(exact.seconds, 45);

  const past = getCountdownParts(
    '2027-01-13T17:00:00.000Z',
    new Date('2027-01-13T18:00:00.000Z'),
  );
  assert.equal(past.totalMs, 0);
  assert.equal(past.days, 0);
  assert.equal(past.seconds, 0);
});

test('draft exclusion, canceled events, speaker initials, and Event JSON-LD', () => {
  const draft = { ...kickoff, id: 'draft-event', published: false };
  const canceled = {
    ...kickoff,
    id: 'canceled-event',
    lifecycleStatus: 'canceled',
  };
  assert.equal(getPublishedEvents([kickoff, draft]).length, 1);

  const classified = classifyEvents(
    [kickoff, draft, canceled],
    new Date('2027-01-01T00:00:00Z'),
  );
  assert.equal(classified.featured?.id, kickoff.id);
  assert.equal(classified.past.length, 1);
  assert.equal(classified.past[0].id, 'canceled-event');
  assert.equal(
    isParticipationOpen(canceled, new Date('2027-01-01T00:00:00Z')),
    false,
  );

  assert.equal(speakerInitials('Ada Lovelace'), 'AL');
  assert.equal(speakerInitials('Grace Murray Hopper'), 'GH');

  const ld = buildEventJsonLd(
    kickoff,
    'https://ansinfo.ai/events/ans-community-kickoff-2027/',
  );
  assert.equal(ld['@type'], 'Event');
  assert.equal(ld.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(ld.isAccessibleForFree, true);
});

test('validateEvents rejects duplicate slugs, bad dates, unknown speakers, and overlapping sessions', () => {
  assert.throws(() => validateEvents([kickoff, { ...kickoff }]));
  assert.throws(() => validateEvents([{ ...kickoff, end: kickoff.start }]));
  assert.throws(() =>
    validateEvents([
      {
        ...kickoff,
        sessions: [
          {
            id: 's1',
            title: 'Opening',
            format: 'Talk',
            start: '2027-01-13T17:00:00.000Z',
            end: '2027-01-13T17:30:00.000Z',
            speakerIds: ['missing-speaker'],
          },
        ],
      },
    ]),
  );
  assert.throws(() =>
    validateEvents([
      {
        ...kickoff,
        sessions: [
          {
            id: 's1',
            title: 'Demo A',
            format: 'Demo',
            start: '2027-01-13T17:15:00.000Z',
            end: '2027-01-13T17:30:00.000Z',
          },
          {
            id: 's2',
            title: 'Demo B',
            format: 'Demo',
            start: '2027-01-13T17:20:00.000Z',
            end: '2027-01-13T17:40:00.000Z',
          },
        ],
      },
    ]),
  );
});

test('withEventUtm attaches ANS UTM parameters cleanly and preserves existing params', () => {
  const tagged = withEventUtm(
    'https://luma.com/6jvq9h3z?ref=existing',
    'ans-community-kickoff-2027',
    'event-detail-primary',
  );
  const parsed = new URL(tagged);
  assert.equal(parsed.searchParams.get('ref'), 'existing');
  assert.equal(parsed.searchParams.get('utm_source'), 'ansinfo');
  assert.equal(parsed.searchParams.get('utm_medium'), 'website');
  assert.equal(
    parsed.searchParams.get('utm_campaign'),
    'ans-community-kickoff-2027',
  );
  assert.equal(parsed.searchParams.get('utm_content'), 'event-detail-primary');
});
