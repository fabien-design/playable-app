// Builds every seed row for a given "now". Pure: no database, so it is unit tested.
import type {
  NewCharity,
  NewEvent,
  NewGroup,
  NewGroupMember,
  NewObservation,
  NewPlayer,
  NewVenue,
  PointsReason,
} from "../schema";
import { CHARITIES } from "./charities";
import { DEMO_VENUES } from "./demoVenues";
import { buildEvents } from "./events";
import { buildGroups } from "./groups";
import { buildObservations } from "./observations";
import { BACKGROUND_PLAYERS, PERSONAS } from "./players";
import type { SportKey } from "@/domain/catalog";
import { defaultFee } from "@/domain/venueFee";
import type { AccessType, Illustration, VenueFee } from "../schema";
import realFile from "./ai/venues.json";

const ILLUSTRATION: Record<string, Illustration> = {
  basketball: "basketball_court",
  tennis: "tennis_court",
  pickleball: "tennis_court",
  soccer: "field",
  running: "track",
  swimming: "pool",
  fitness: "gym",
};

const HOURS_BY_KIND: Record<string, string[]> = {
  swimming: ["Mo-Fr 06:00-20:00; Sa,Su 08:00-16:00", "Mo-Fr 05:30-21:00; Sa 08:00-17:00; Su 10:00-16:00"],
  basketball: ["Mo-Fr 06:00-21:00; Sa,Su 08:00-18:00", "Mo-Fr 07:00-22:00; Sa 09:00-17:00; Su 10:00-16:00"],
  other: ["Mo-Su 06:00-21:00"],
};

function cityOf(address?: string | null) {
  if (!address || !address.trim()) return "Boston";
  const parts = address.split(",").map((s) => s.trim());
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

const REAL_VENUES: NewVenue[] = realFile.venues.map((r, i) => {
  const x = r as typeof r & { accessType?: AccessType; fee?: VenueFee; indoor?: boolean; surfaceLabel?: string; openingHours?: string };
  const sports = r.sports as SportKey[];
  const first = sports[0];
  const city = cityOf(r.address);
  const isCenter = r.id.startsWith("bcyf-");
  const pool = HOURS_BY_KIND[isCenter ? (first === "swimming" ? "swimming" : "basketball") : "other"];
  return {
    id: r.id,
    name: r.name,
    sports,
    lat: r.lat,
    lng: r.lng,
    city,
    neighborhood: city,
    accessType: x.accessType ?? "public",
    fee: x.fee ?? defaultFee(x.accessType ?? "public"),
    indoor: x.indoor ?? isCenter,
    surfaceLabel: x.surfaceLabel ?? (first === "swimming" ? "Pool" : isCenter ? "Wood" : null),
    sportFact: null,
    openingHours: x.openingHours ?? pool[i % pool.length],
    illustration: ILLUSTRATION[first] ?? "gym",
    isDemo: true,
  };
});

export const VENUES: NewVenue[] = [...REAL_VENUES, ...DEMO_VENUES];

export type LedgerRow = { id: string; playerId: string; delta: number; reason: PointsReason; createdAt: string };

export type SeedData = {
  players: NewPlayer[];
  venues: NewVenue[];
  observations: NewObservation[];
  groups: NewGroup[];
  groupMembers: NewGroupMember[];
  events: NewEvent[];
  charities: NewCharity[];
  pointsLedger: LedgerRow[];
};

/** Points history consistent with each balance: Check-ins (+20) and answers (+10). */
function ledgerFor(player: NewPlayer, now: Date): LedgerRow[] {
  const points = player.points ?? 0;
  const checkins = Math.floor(points / 40);
  const answers = (points - checkins * 20) / 10;
  const rows: LedgerRow[] = [];
  const at = (n: number) => new Date(now.getTime() - (n + 1) * 26 * 3_600_000).toISOString();
  for (let i = 0; i < checkins; i++)
    rows.push({ id: `pts_${player.id}_c${i}`, playerId: player.id, delta: 20, reason: "checkin", createdAt: at(i) });
  for (let i = 0; i < answers; i++)
    rows.push({ id: `pts_${player.id}_a${i}`, playerId: player.id, delta: 10, reason: "answer", createdAt: at(i) });
  return rows;
}

export function buildSeed(now: Date = new Date()): SeedData {
  const players = [...PERSONAS, ...BACKGROUND_PLAYERS];
  const { groups, members } = buildGroups(REAL_VENUES, now);
  return {
    players,
    venues: VENUES,
    observations: buildObservations(VENUES, now),
    groups,
    groupMembers: members,
    events: buildEvents(now),
    charities: CHARITIES,
    pointsLedger: players.flatMap((p) => ledgerFor(p, now)),
  };
}
