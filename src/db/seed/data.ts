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
import { buildEvents } from "./events";
import { buildGroups } from "./groups";
import { buildObservations } from "./observations";
import { BACKGROUND_PLAYERS, PERSONAS } from "./players";
import { VENUES } from "./venues";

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
  const { groups, members } = buildGroups(VENUES, now);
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
