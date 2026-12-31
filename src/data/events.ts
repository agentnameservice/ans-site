export type EventType = 'kickoff' | 'workshop' | 'meeting' | 'community';
export type EventState = 'upcoming' | 'in-progress' | 'past';
export type EventLifecycleStatus = 'scheduled' | 'canceled' | 'postponed';

export interface EventImage {
  src: string;
  alt: string;
}

export interface EventSpeaker {
  id: string;
  name: string;
  role: string;
  organization: string;
  bio: string;
  url?: string;
  portrait?: EventImage;
}

export interface EventSession {
  id: string;
  title: string;
  format: string;
  abstract?: string;
  start: string;
  end: string;
  speakerIds?: string[];
  moderatorIds?: string[];
  approved?: boolean;
}

export interface EventResource {
  label: string;
  url: string;
  kind: 'recording' | 'slides' | 'repo' | 'transcript' | 'other';
  description?: string;
}

export interface ParticipationOpportunity {
  title: string;
  summary: string;
  url: string;
  ctaLabel: string;
  deadline: string;
  deadlineLabel: string;
}

export interface CommunityEvent {
  id: string;
  slug?: string;
  published?: boolean;
  lifecycleStatus?: EventLifecycleStatus;
  title: string;
  subtitle?: string;
  summary: string;
  start: string;
  end: string;
  timeZone: string;
  location: string;
  price: string;
  hosts?: string[];
  registration: string;
  watchUrl?: string;
  type: EventType;
  image?: EventImage;
  takeaways?: string[];
  participationOpportunity?: ParticipationOpportunity;
  speakers?: EventSpeaker[];
  sessions?: EventSession[];
  resources?: EventResource[];
  recording?: string;
}

export interface ClassifiedEvents {
  featured: CommunityEvent | null;
  featuredState: Exclude<EventState, 'past'> | null;
  upcoming: CommunityEvent[];
  inProgress: CommunityEvent[];
  past: CommunityEvent[];
}

const SAFE_ID_RE = /^[a-z0-9-]+$/;

function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function eventSlug(event: CommunityEvent): string {
  return event.slug ?? event.id;
}

export function eventPath(event: CommunityEvent): string {
  return `events/${eventSlug(event)}/`;
}

export function getPublishedEvents(
  events: readonly CommunityEvent[],
): CommunityEvent[] {
  return events.filter((event) => event.published !== false);
}

export function speakerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function validateEvents(events: readonly CommunityEvent[]): void {
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  for (const event of events) {
    if (!SAFE_ID_RE.test(event.id)) {
      throw new Error(`Invalid event id "${event.id}"`);
    }
    if (seenIds.has(event.id)) {
      throw new Error(`Duplicate event id "${event.id}"`);
    }
    seenIds.add(event.id);

    const slug = eventSlug(event);
    if (!SAFE_ID_RE.test(slug)) {
      throw new Error(`Invalid event slug "${slug}"`);
    }
    if (seenSlugs.has(slug)) {
      throw new Error(`Duplicate event slug "${slug}"`);
    }
    seenSlugs.add(slug);

    const startMs = Date.parse(event.start);
    const endMs = Date.parse(event.end);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      throw new Error(`Invalid timestamps for event "${event.id}"`);
    }
    if (endMs <= startMs) {
      throw new Error(`Event "${event.id}" end must be after start`);
    }
    if (!isSafeHttpsUrl(event.registration)) {
      throw new Error(
        `Event "${event.id}" registration URL must be a valid https URL`,
      );
    }
    if (event.watchUrl !== undefined && !isSafeHttpsUrl(event.watchUrl)) {
      throw new Error(`Event "${event.id}" watchUrl must be a valid https URL`);
    }
    if (event.recording !== undefined && !isSafeHttpsUrl(event.recording)) {
      throw new Error(
        `Event "${event.id}" recording URL must be a valid https URL`,
      );
    }
    if (event.participationOpportunity) {
      const opp = event.participationOpportunity;
      if (!isSafeHttpsUrl(opp.url)) {
        throw new Error(
          `Event "${event.id}" participationOpportunity URL must be https`,
        );
      }
      if (!Number.isFinite(Date.parse(opp.deadline))) {
        throw new Error(
          `Event "${event.id}" participationOpportunity deadline is invalid`,
        );
      }
    }

    const speakerIds = new Set<string>();
    for (const speaker of event.speakers ?? []) {
      if (!SAFE_ID_RE.test(speaker.id)) {
        throw new Error(
          `Event "${event.id}" has invalid speaker id "${speaker.id}"`,
        );
      }
      if (speakerIds.has(speaker.id)) {
        throw new Error(
          `Event "${event.id}" has duplicate speaker id "${speaker.id}"`,
        );
      }
      speakerIds.add(speaker.id);
      if (speaker.url !== undefined && !isSafeHttpsUrl(speaker.url)) {
        throw new Error(
          `Speaker "${speaker.id}" URL must be a valid https URL`,
        );
      }
      if (speaker.portrait && !speaker.portrait.alt.trim()) {
        throw new Error(`Speaker "${speaker.id}" portrait requires alt text`);
      }
    }

    const sessionIds = new Set<string>();
    const approvedSessions: { id: string; startMs: number; endMs: number }[] =
      [];
    for (const session of event.sessions ?? []) {
      if (!SAFE_ID_RE.test(session.id)) {
        throw new Error(
          `Event "${event.id}" has invalid session id "${session.id}"`,
        );
      }
      if (sessionIds.has(session.id)) {
        throw new Error(
          `Event "${event.id}" has duplicate session id "${session.id}"`,
        );
      }
      sessionIds.add(session.id);

      const sStart = Date.parse(session.start);
      const sEnd = Date.parse(session.end);
      if (!Number.isFinite(sStart) || !Number.isFinite(sEnd)) {
        throw new Error(`Session "${session.id}" has invalid timestamps`);
      }
      if (sEnd <= sStart) {
        throw new Error(`Session "${session.id}" end must be after start`);
      }
      if (sStart < startMs || sEnd > endMs) {
        throw new Error(
          `Session "${session.id}" falls outside event "${event.id}" time range`,
        );
      }
      for (const sid of [
        ...(session.speakerIds ?? []),
        ...(session.moderatorIds ?? []),
      ]) {
        if (!speakerIds.has(sid)) {
          throw new Error(
            `Session "${session.id}" references unknown speaker "${sid}"`,
          );
        }
      }
      if (session.approved !== false) {
        approvedSessions.push({ id: session.id, startMs: sStart, endMs: sEnd });
      }
    }

    approvedSessions.sort((a, b) => a.startMs - b.startMs);
    for (let i = 1; i < approvedSessions.length; i++) {
      if (approvedSessions[i].startMs < approvedSessions[i - 1].endMs) {
        throw new Error(
          `Event "${event.id}" has overlapping sessions "${approvedSessions[i - 1].id}" and "${approvedSessions[i].id}"`,
        );
      }
    }

    for (const res of event.resources ?? []) {
      if (!isSafeHttpsUrl(res.url)) {
        throw new Error(
          `Event "${event.id}" resource "${res.label}" URL must be https`,
        );
      }
    }
  }
}

export function getEventState(
  event: CommunityEvent,
  now: Date = new Date(),
): EventState {
  const nowMs = now.getTime();
  const startMs = Date.parse(event.start);
  const endMs = Date.parse(event.end);
  if (nowMs < startMs) return 'upcoming';
  if (nowMs < endMs) return 'in-progress';
  return 'past';
}

export function isParticipationOpen(
  event: CommunityEvent,
  now: Date = new Date(),
): boolean {
  if (
    !event.participationOpportunity ||
    event.lifecycleStatus === 'canceled' ||
    event.lifecycleStatus === 'postponed'
  ) {
    return false;
  }
  return now.getTime() < Date.parse(event.participationOpportunity.deadline);
}

export function classifyEvents(
  events: readonly CommunityEvent[],
  now: Date = new Date(),
): ClassifiedEvents {
  validateEvents(events);
  const published = getPublishedEvents(events);

  const upcoming: CommunityEvent[] = [];
  const inProgress: CommunityEvent[] = [];
  const past: CommunityEvent[] = [];

  for (const event of published) {
    const state = getEventState(event, now);
    if (event.lifecycleStatus === 'canceled') {
      past.push(event);
    } else if (state === 'upcoming') {
      upcoming.push(event);
    } else if (state === 'in-progress') {
      inProgress.push(event);
    } else {
      past.push(event);
    }
  }

  upcoming.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  inProgress.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  past.sort((a, b) => Date.parse(b.start) - Date.parse(a.start));

  const activeUpcoming = upcoming.filter(
    (e) => e.lifecycleStatus !== 'postponed',
  );

  if (inProgress.length > 0) {
    return {
      featured: inProgress[0],
      featuredState: 'in-progress',
      upcoming,
      inProgress,
      past,
    };
  }
  if (activeUpcoming.length > 0) {
    return {
      featured: activeUpcoming[0],
      featuredState: 'upcoming',
      upcoming,
      inProgress,
      past,
    };
  }
  return {
    featured: null,
    featuredState: null,
    upcoming,
    inProgress,
    past,
  };
}

function formatHour(
  date: Date,
  timeZone: string,
): {
  hour: number;
  minute: number;
  period: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const period = (
    parts.find((p) => p.type === 'dayPeriod')?.value ?? ''
  ).toUpperCase();
  return { hour, minute, period };
}

function formatClock(
  clock: { hour: number; minute: number; period: string },
  includePeriod: boolean,
): string {
  if (clock.hour === 12 && clock.minute === 0 && clock.period === 'PM') {
    return 'Noon';
  }
  const time =
    clock.minute === 0
      ? `${clock.hour}`
      : `${clock.hour}:${String(clock.minute).padStart(2, '0')}`;
  return includePeriod ? `${time} ${clock.period}` : time;
}

function shortZoneLabel(date: Date, timeZone: string): string {
  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    })
      .formatToParts(date)
      .find((p) => p.type === 'timeZoneName')?.value ?? timeZone
  );
}

export function formatEventSchedule(event: CommunityEvent): string {
  const startDate = new Date(event.start);
  const endDate = new Date(event.end);
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: event.timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(startDate);

  const startClock = formatHour(startDate, event.timeZone);
  const endClock = formatHour(endDate, event.timeZone);
  const samePeriod = startClock.period === endClock.period;
  const startText = formatClock(startClock, !samePeriod);
  const endText = formatClock(endClock, true);
  const zoneLabel = shortZoneLabel(startDate, event.timeZone);

  return `${day} · ${startText}–${endText} ${zoneLabel}`;
}

export function formatSessionTimeRange(
  session: Pick<EventSession, 'start' | 'end'>,
  timeZone: string,
): string {
  const startDate = new Date(session.start);
  const endDate = new Date(session.end);
  const startClock = formatHour(startDate, timeZone);
  const endClock = formatHour(endDate, timeZone);
  const samePeriod = startClock.period === endClock.period;
  return `${formatClock(startClock, !samePeriod)}–${formatClock(endClock, true)} ${shortZoneLabel(startDate, timeZone)}`;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export function getCountdownParts(
  targetIso: string,
  now: Date = new Date(),
): CountdownParts {
  const diff = Math.max(0, Date.parse(targetIso) - now.getTime());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalMs: diff };
}

export function withEventUtm(
  rawUrl: string,
  campaign: string,
  content: string,
): string {
  const parsed = new URL(rawUrl);
  parsed.searchParams.set('utm_source', 'ansinfo');
  parsed.searchParams.set('utm_medium', 'website');
  parsed.searchParams.set('utm_campaign', campaign);
  parsed.searchParams.set('utm_content', content);
  return parsed.toString();
}

export function buildEventJsonLd(
  event: CommunityEvent,
  canonicalUrl: string,
): Record<string, unknown> {
  const statusMap: Record<EventLifecycleStatus, string> = {
    scheduled: 'https://schema.org/EventScheduled',
    canceled: 'https://schema.org/EventCancelled',
    postponed: 'https://schema.org/EventPostponed',
  };
  const status = statusMap[event.lifecycleStatus ?? 'scheduled'];
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.summary,
    startDate: event.start,
    endDate: event.end,
    eventStatus: status,
    eventAttendanceMode:
      event.location.toLowerCase() === 'online'
        ? 'https://schema.org/OnlineEventAttendanceMode'
        : 'https://schema.org/OfflineEventAttendanceMode',
    location:
      event.location.toLowerCase() === 'online'
        ? { '@type': 'VirtualLocation', url: canonicalUrl }
        : { '@type': 'Place', name: event.location },
    isAccessibleForFree: event.price.toLowerCase() === 'free',
    url: canonicalUrl,
  };
  if (event.hosts && event.hosts.length > 0) {
    ld.organizer = event.hosts.map((name) => ({
      '@type': 'Organization',
      name,
    }));
  }
  const approvedSpeakers = (event.speakers ?? []).filter((s) =>
    (event.sessions ?? []).some(
      (sess) =>
        sess.approved !== false &&
        (sess.speakerIds?.includes(s.id) || sess.moderatorIds?.includes(s.id)),
    ),
  );
  if (approvedSpeakers.length > 0) {
    ld.performer = approvedSpeakers.map((s) => ({
      '@type': 'Person',
      name: s.name,
    }));
  }
  return ld;
}

export const communityEvents: readonly CommunityEvent[] = [
  {
    id: 'ans-community-kickoff-2027',
    published: true,
    lifecycleStatus: 'scheduled',
    title: 'ANS Community Kickoff',
    summary:
      'Join the first ANS community gathering. Meet the people behind Agent Name Service and find out how to use ANS in your project or make your first contribution.',
    start: '2027-01-13T17:00:00.000Z',
    end: '2027-01-13T19:00:00.000Z',
    timeZone: 'America/New_York',
    location: 'Online',
    price: 'Free',
    hosts: ['GoDaddy', 'Hashgraph Online'],
    registration: 'https://luma.com/6jvq9h3z',
    type: 'kickoff',
    takeaways: [
      'How Agent Name Service (ANS) binds verifiable agent identity, DNS discovery, and transparency logs together.',
      'How to run an ANS reference implementation locally and verify agent identities in your own project.',
      'Where to find open specifications, connector recipes, and first contribution paths across the ANS repositories.',
    ],
    participationOpportunity: {
      title: 'Bring Your Use Case',
      summary:
        'Have an agent identity or discovery scenario you want to explore with the community? Share it ahead of the kickoff (separate from event registration).',
      url: 'https://hol.org/ans/use-case',
      ctaLabel: 'Share a use case',
      deadline: '2027-01-09T05:00:00.000Z',
      deadlineLabel: 'Friday, January 8, 2027 at 11:59 PM EST',
    },
  },
];

validateEvents(communityEvents);
