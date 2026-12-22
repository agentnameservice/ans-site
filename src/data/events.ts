export type EventType = 'kickoff' | 'workshop' | 'meeting' | 'community';
export type EventState = 'upcoming' | 'in-progress' | 'past';

export interface EventImage {
  src: string;
  alt: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  subtitle?: string;
  summary: string;
  start: string;
  end: string;
  timeZone: string;
  location: string;
  price: string;
  registration: string;
  type: EventType;
  image?: EventImage;
  speakers?: string[];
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
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateEvents(events: readonly CommunityEvent[]): void {
  const seen = new Set<string>();
  for (const event of events) {
    if (!SAFE_ID_RE.test(event.id)) {
      throw new Error(`Invalid event id "${event.id}"`);
    }
    if (seen.has(event.id)) {
      throw new Error(`Duplicate event id "${event.id}"`);
    }
    seen.add(event.id);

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
    if (event.recording !== undefined && !isSafeHttpsUrl(event.recording)) {
      throw new Error(
        `Event "${event.id}" recording URL must be a valid https URL`,
      );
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

export function classifyEvents(
  events: readonly CommunityEvent[],
  now: Date = new Date(),
): ClassifiedEvents {
  validateEvents(events);

  const upcoming: CommunityEvent[] = [];
  const inProgress: CommunityEvent[] = [];
  const past: CommunityEvent[] = [];

  for (const event of events) {
    const state = getEventState(event, now);
    if (state === 'upcoming') upcoming.push(event);
    else if (state === 'in-progress') inProgress.push(event);
    else past.push(event);
  }

  upcoming.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  inProgress.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  past.sort((a, b) => Date.parse(b.start) - Date.parse(a.start));

  if (inProgress.length > 0) {
    return {
      featured: inProgress[0],
      featuredState: 'in-progress',
      upcoming,
      inProgress,
      past,
    };
  }
  if (upcoming.length > 0) {
    return {
      featured: upcoming[0],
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

  const zoneLabel =
    event.timeZone === 'America/New_York'
      ? 'ET'
      : (new Intl.DateTimeFormat('en-US', {
          timeZone: event.timeZone,
          timeZoneName: 'short',
        })
          .formatToParts(startDate)
          .find((p) => p.type === 'timeZoneName')?.value ?? event.timeZone);

  return `${day} · ${startText}–${endText} ${zoneLabel}`;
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

export const communityEvents: readonly CommunityEvent[] = [
  {
    id: 'ans-community-kickoff-2027',
    title: 'ANS Community Kickoff',
    subtitle: 'Verifiable identity and trust for AI agents',
    summary:
      'Join the first ANS community gathering. Meet the people behind Agent Name Service and find out how to use ANS in your project or make your first contribution.',
    start: '2027-01-13T17:00:00.000Z',
    end: '2027-01-13T19:00:00.000Z',
    timeZone: 'America/New_York',
    location: 'Online',
    price: 'Free',
    registration: 'https://luma.com/6jvq9h3z',
    type: 'kickoff',
  },
];

validateEvents(communityEvents);
