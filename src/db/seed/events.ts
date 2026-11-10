// Events "found online by the AI" (mock data, ADR-0003). Organizers and sources are fictional.
import { addDaysNY, daysAgo, nyToUtc } from "@/domain/time";

import type { NewEvent } from "../schema";

type EventSpec = Omit<NewEvent, "startsAt" | "foundAt"> & { dayOffset: number; hour: number; foundDaysAgo: number };

const SPECS: EventSpec[] = [
  {
    id: "event_adaptive_tennis_clinic",
    venueId: "venue_harborview_tennis",
    title: "Adaptive tennis clinic (free)",
    sport: "tennis",
    organizerName: "Open Court Adaptive Club",
    sourceName: "City parks events page (demo)",
    sourceUrl: "https://example.org/parks/adaptive-tennis-clinic",
    adaptive: true,
    beginnerFriendly: true,
    dayOffset: 4,
    hour: 10,
    foundDaysAgo: 2,
  },
  {
    id: "event_saturday_5k",
    venueId: "venue_arborway_field",
    title: "Saturday 5K group run",
    sport: "running",
    organizerName: "Pond Loop Runners",
    sourceName: "Running club website (demo)",
    sourceUrl: "https://example.org/runners/saturday-5k",
    adaptive: false,
    beginnerFriendly: true,
    dayOffset: 4,
    hour: 8,
    foundDaysAgo: 1,
  },
  {
    id: "event_open_pickleball_night",
    venueId: "venue_kendall_pickleball",
    title: "Open pickleball night",
    sport: "pickleball",
    organizerName: "Kendall Paddle Collective",
    sourceName: "Community calendar (demo)",
    sourceUrl: "https://example.org/calendar/open-pickleball-night",
    adaptive: false,
    beginnerFriendly: true,
    dayOffset: 2,
    hour: 19,
    foundDaysAgo: 3,
  },
  {
    id: "event_boccia_open_session",
    venueId: "venue_adaptive_hall",
    title: "Boccia open session",
    sport: "boccia",
    organizerName: "Bayside Adaptive Sports",
    sourceName: "Adaptive sports newsletter (demo)",
    sourceUrl: "https://example.org/newsletter/boccia-open-session",
    adaptive: true,
    beginnerFriendly: true,
    dayOffset: 3,
    hour: 14,
    foundDaysAgo: 4,
  },
  {
    id: "event_learn_to_swim",
    venueId: "venue_back_bay_pool",
    title: "Learn-to-swim for adults",
    sport: "swimming",
    organizerName: "Back Bay Swim Society",
    sourceName: "City parks events page (demo)",
    sourceUrl: "https://example.org/parks/learn-to-swim",
    adaptive: false,
    beginnerFriendly: true,
    dayOffset: 6,
    hour: 18,
    foundDaysAgo: 5,
  },
  {
    id: "event_skate_jam",
    venueId: "venue_assembly_skate",
    title: "Beginner skate jam",
    sport: "skateboarding",
    organizerName: "Mystic Skate Crew",
    sourceName: "Neighborhood forum (demo)",
    sourceUrl: "https://example.org/forum/beginner-skate-jam",
    adaptive: false,
    beginnerFriendly: true,
    dayOffset: 5,
    hour: 16,
    foundDaysAgo: 2,
  },
  {
    id: "event_wheelchair_basketball_tryout",
    venueId: "venue_community_gym",
    title: "Wheelchair basketball open practice",
    sport: "wheelchair_basketball",
    organizerName: "South End Rollers",
    sourceName: "Adaptive sports newsletter (demo)",
    sourceUrl: "https://example.org/newsletter/wheelchair-open-practice",
    adaptive: true,
    beginnerFriendly: true,
    dayOffset: 8,
    hour: 18,
    foundDaysAgo: 1,
  },
];

export function buildEvents(now: Date): NewEvent[] {
  return SPECS.map(({ dayOffset, hour, foundDaysAgo, ...e }) => {
    const d = addDaysNY(now, dayOffset);
    return {
      ...e,
      startsAt: nyToUtc(d.year, d.month, d.day, hour).toISOString(),
      foundAt: daysAgo(now, foundDaysAgo).toISOString(),
    };
  });
}
