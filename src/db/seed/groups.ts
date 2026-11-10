// About 25 Groups over the next 10 days. "Today" and "tomorrow" are New York dates at seed time.
import type { SportKey } from "@/domain/catalog";
import { addDaysNY, nyParts, nyToUtc } from "@/domain/time";

import type { GroupLevel, NewGroup, NewGroupMember, NewVenue } from "../schema";
import { BACKGROUND_IDS } from "./players";
import { COMMUNITY_GYM_ID, EASTSIDE_TURF_ID, RIVERSIDE_ID } from "./venues";

type GroupSpec = {
  id: string;
  venueId: string;
  sport: SportKey;
  title: string;
  dayOffset: number;
  hour: number;
  minute?: number;
  durationMin: number;
  capacity: number;
  going: number;
  level?: GroupLevel;
  beginnerFriendly?: boolean;
  adaptive?: boolean;
};

/** Days from today (New York) to the next Saturday; never today, so the card reads "Sat". */
export function daysUntilSaturday(now: Date): number {
  const wd = nyParts(now).weekday;
  const d = (6 - wd + 7) % 7;
  return d === 0 ? 7 : d;
}

const TITLES: Record<SportKey, string> = {
  basketball: "Pick-up basketball",
  tennis: "Doubles tennis",
  pickleball: "Open pickleball",
  soccer: "Pick-up soccer",
  volleyball: "Beach volleyball",
  running: "Track intervals",
  swimming: "Lap swim meetup",
  skateboarding: "Skate session",
  fitness: "Outdoor circuit",
  wheelchair_basketball: "Wheelchair basketball",
  boccia: "Boccia social",
};

const CAPACITY: Record<SportKey, number> = {
  basketball: 10,
  tennis: 4,
  pickleball: 8,
  soccer: 14,
  volleyball: 8,
  running: 12,
  swimming: 6,
  skateboarding: 10,
  fitness: 12,
  wheelchair_basketball: 10,
  boccia: 8,
};

const LEVELS: GroupLevel[] = ["all", "beginner", "level1", "level2", "level3"];
const HOURS_TODAY = [18, 19, 20];
const HOURS_LATER = [7, 10, 12, 17, 18, 19];

function specs(venues: NewVenue[], now: Date): GroupSpec[] {
  const fixed: GroupSpec[] = [
    {
      id: "group_riverside_pickup",
      venueId: RIVERSIDE_ID,
      sport: "basketball",
      title: "Pick-up basketball",
      dayOffset: 0,
      hour: 18,
      durationMin: 90,
      capacity: 10,
      going: 7,
      beginnerFriendly: true,
    },
    {
      id: "group_community_gym_wheelchair",
      venueId: COMMUNITY_GYM_ID,
      sport: "wheelchair_basketball",
      title: "Wheelchair basketball",
      dayOffset: daysUntilSaturday(now),
      hour: 10,
      durationMin: 120,
      capacity: 12,
      going: 9,
      adaptive: true,
    },
    {
      id: "group_eastside_soccer",
      venueId: EASTSIDE_TURF_ID,
      sport: "soccer",
      title: "Soccer 7v7",
      dayOffset: 1,
      hour: 19,
      durationMin: 90,
      capacity: 14,
      going: 14, // full: Join becomes Waitlist
      level: "level2",
    },
  ];

  // 22 more, spread over the other Venues and the next 10 days (deterministic).
  const others = venues.filter((v) => ![RIVERSIDE_ID, COMMUNITY_GYM_ID, EASTSIDE_TURF_ID].includes(v.id));
  const generated: GroupSpec[] = [];
  for (let i = 0; i < 22; i++) {
    const venue = others[(i * 7) % others.length];
    const sport = venue.sports[i % venue.sports.length];
    const dayOffset = i % 10;
    const hours = dayOffset === 0 ? HOURS_TODAY : HOURS_LATER;
    const capacity = CAPACITY[sport];
    const full = i % 6 === 5;
    const adaptive = sport === "wheelchair_basketball" || sport === "boccia";
    const level = adaptive ? "all" : LEVELS[i % LEVELS.length];
    generated.push({
      id: `group_${i + 1}_${venue.id.replace("venue_", "")}`,
      venueId: venue.id,
      sport,
      title: TITLES[sport],
      dayOffset,
      hour: hours[i % hours.length],
      minute: i % 3 === 0 ? 30 : 0,
      durationMin: [60, 90, 120][i % 3],
      capacity,
      going: full ? capacity : 1 + ((i * 5) % (capacity - 1)),
      level,
      beginnerFriendly: level === "beginner" || (level === "all" && i % 2 === 0),
      adaptive,
    });
  }
  return [...fixed, ...generated];
}

export function buildGroups(venues: NewVenue[], now: Date): { groups: NewGroup[]; members: NewGroupMember[] } {
  const groups: NewGroup[] = [];
  const members: NewGroupMember[] = [];
  const createdAt = new Date(now.getTime() - 2 * 86_400_000).toISOString();

  specs(venues, now).forEach((s, gi) => {
    const date = addDaysNY(now, s.dayOffset);
    const startsAt = nyToUtc(date.year, date.month, date.day, s.hour, s.minute ?? 0).toISOString();
    // Background Players only, so Alex and Maya can still Join in the demo.
    const going = Array.from({ length: s.going }, (_, k) => BACKGROUND_IDS[(gi * 3 + k) % BACKGROUND_IDS.length]);
    groups.push({
      id: s.id,
      venueId: s.venueId,
      organizerId: going[0],
      sport: s.sport,
      title: s.title,
      startsAt,
      durationMin: s.durationMin,
      capacity: s.capacity,
      level: s.level ?? "all",
      beginnerFriendly: s.beginnerFriendly ?? false,
      adaptive: s.adaptive ?? false,
      cancelled: false,
      createdAt,
    });
    going.forEach((playerId, k) =>
      members.push({
        id: `gm_${s.id}_${playerId}`,
        groupId: s.id,
        playerId,
        status: "going",
        joinedAt: new Date(now.getTime() - (48 - k) * 3_600_000).toISOString(),
      }),
    );
  });

  return { groups, members };
}
