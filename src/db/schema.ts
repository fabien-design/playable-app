// Drizzle schema (SQLite on the device, ADR-0003). Mirrors what a Postgres backend would hold.
// IDs are text, timestamps ISO strings in UTC, arrays JSON text. See docs/DATA.md.
import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import type { FieldKey, ObservationValue, PictogramKey, SportKey } from "@/domain/catalog";
import type { ObservationSource } from "@/domain/confidence";
import type { GroupLevel, MemberStatus } from "@/domain/groups";
import type { NoticeKind } from "@/domain/groupNotices";
import type { SuggestionKind } from "@/domain/venueSuggestions";
import type { VenueFee } from "@/domain/venueFee";
import type { AccessType } from "@/domain/venueText";

export type { AccessType, VenueFee };
export type Illustration = "basketball_court" | "tennis_court" | "field" | "track" | "pool" | "gym";
export type { ObservationSource };
export type CorrectionKind = "hours" | "accessibility" | "outdated";
export type { GroupLevel, MemberStatus };
export type PointsReason = "checkin" | "answer" | "donation";
export type SportFact = { label: string; value: string };

const bool = (name: string) => integer(name, { mode: "boolean" });

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  initials: text("initials").notNull(),
  needs: text("needs", { mode: "json" }).$type<PictogramKey[]>().notNull().default(sql`'[]'`),
  favoriteSports: text("favorite_sports", { mode: "json" }).$type<SportKey[]>().notNull().default(sql`'[]'`),
  homeLat: real("home_lat"),
  homeLng: real("home_lng"),
  workLat: real("work_lat"),
  workLng: real("work_lng"),
  points: integer("points").notNull().default(0),
  isActive: bool("is_active").notNull().default(false),
  premiumSince: text("premium_since"),
});

export const venues = sqliteTable("venues", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sports: text("sports", { mode: "json" }).$type<SportKey[]>().notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  city: text("city").notNull(),
  neighborhood: text("neighborhood").notNull(),
  accessType: text("access_type").$type<AccessType>().notNull(),
  fee: text("fee").$type<VenueFee>().notNull().default("unknown"),
  indoor: bool("indoor").notNull().default(false),
  surfaceLabel: text("surface_label"),
  sportFact: text("sport_fact", { mode: "json" }).$type<SportFact>(),
  openingHours: text("opening_hours"),
  illustration: text("illustration").$type<Illustration>().notNull(),
  isDemo: bool("is_demo").notNull().default(true),
});

export const observations = sqliteTable(
  "observations",
  {
    id: text("id").primaryKey(),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    field: text("field").$type<FieldKey>().notNull(),
    value: text("value").$type<ObservationValue>().notNull(),
    source: text("source").$type<ObservationSource>().notNull(),
    playerId: text("player_id").references(() => players.id, { onDelete: "set null" }),
    checkinId: text("checkin_id").references(() => checkins.id, { onDelete: "set null" }),
    observedAt: text("observed_at").notNull(),
    sourceUrl: text("source_url"),
    sourceName: text("source_name"),
    quote: text("quote"),
  },
  (t) => [index("observations_venue_field_idx").on(t.venueId, t.field)],
);

export const checkins = sqliteTable(
  "checkins",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    askedFields: text("asked_fields", { mode: "json" }).$type<FieldKey[]>().notNull(),
    answeredFields: text("answered_fields", { mode: "json" }).$type<FieldKey[]>().notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("checkins_player_venue_idx").on(t.playerId, t.venueId)],
);

export const corrections = sqliteTable("corrections", {
  id: text("id").primaryKey(),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id, { onDelete: "cascade" }),
  kind: text("kind").$type<CorrectionKind>().notNull(),
  field: text("field").$type<FieldKey>(),
  proposedValue: text("proposed_value").$type<ObservationValue>(),
  note: text("note"),
  createdAt: text("created_at").notNull(),
});

export const groups = sqliteTable(
  "groups",
  {
    id: text("id").primaryKey(),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    organizerId: text("organizer_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    sport: text("sport").$type<SportKey>().notNull(),
    title: text("title").notNull(),
    startsAt: text("starts_at").notNull(),
    durationMin: integer("duration_min").notNull(),
    capacity: integer("capacity").notNull(),
    level: text("level").$type<GroupLevel>().notNull().default("all"),
    beginnerFriendly: bool("beginner_friendly").notNull().default(false),
    adaptive: bool("adaptive").notNull().default(false),
    cancelled: bool("cancelled").notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("groups_venue_starts_idx").on(t.venueId, t.startsAt)],
);

export const groupMembers = sqliteTable(
  "group_members",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    status: text("status").$type<MemberStatus>().notNull(),
    joinedAt: text("joined_at").notNull(),
  },
  (t) => [uniqueIndex("group_members_group_player_uq").on(t.groupId, t.playerId)],
);

/** A Player's report about a Group (unsafe behavior, not a public place…), for a moderator. */
export const groupReports = sqliteTable("group_reports", {
  id: text("id").primaryKey(),
  groupId: text("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  note: text("note"),
  createdAt: text("created_at").notNull(),
});

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  sport: text("sport").$type<SportKey>().notNull(),
  startsAt: text("starts_at").notNull(),
  organizerName: text("organizer_name").notNull(),
  sourceName: text("source_name").notNull(),
  sourceUrl: text("source_url").notNull(),
  foundAt: text("found_at").notNull(),
  adaptive: bool("adaptive").notNull().default(false),
  beginnerFriendly: bool("beginner_friendly").notNull().default(false),
});

export const pointsLedger = sqliteTable("points_ledger", {
  id: text("id").primaryKey(),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: text("reason").$type<PointsReason>().notNull(),
  createdAt: text("created_at").notNull(),
});

export const charities = sqliteTable("charities", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  cause: text("cause").notNull(),
  description: text("description").notNull(),
});

export const sponsors = sqliteTable("sponsors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").$type<"adaptive" | "health" | "equipment">().notNull(),
  donationBudgetUsd: integer("donation_budget_usd").notNull(),
  donatedUsd: integer("donated_usd").notNull().default(0),
});

export const featuredListings = sqliteTable("featured_listings", {
  id: text("id").primaryKey(),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id, { onDelete: "cascade" }),
  sponsorId: text("sponsor_id")
    .notNull()
    .references(() => sponsors.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
});

export const sponsoredCards = sqliteTable("sponsored_cards", {
  id: text("id").primaryKey(),
  sponsorId: text("sponsor_id")
    .notNull()
    .references(() => sponsors.id, { onDelete: "cascade" }),
  sport: text("sport"),
  title: text("title").notNull(),
  body: text("body").notNull(),
});

export const affiliateOffers = sqliteTable("affiliate_offers", {
  id: text("id").primaryKey(),
  sport: text("sport").notNull(),
  shop: text("shop").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
});

export const donations = sqliteTable("donations", {
  id: text("id").primaryKey(),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  charityId: text("charity_id")
    .notNull()
    .references(() => charities.id, { onDelete: "cascade" }),
  points: integer("points").notNull(),
  amountUsd: integer("amount_usd").notNull(),
  sponsorName: text("sponsor_name").notNull(),
  sponsorId: text("sponsor_id").references(() => sponsors.id),
  createdAt: text("created_at").notNull(),
});

/** Something that changed in a Group, told to one Player (ADR-0025). Kept on the phone, read in Notices. */
export const notices = sqliteTable(
  "notices",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    groupId: text("group_id").references(() => groups.id, { onDelete: "set null" }),
    venueId: text("venue_id"),
    kind: text("kind").$type<NoticeKind>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    read: bool("read").notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("notices_player_created_idx").on(t.playerId, t.createdAt)],
);

/** A Player's suggestion for a Venue: a link (official page, club, listing) or a better pin spot. Shown at once on this phone. */
export const venueSuggestions = sqliteTable(
  "venue_suggestions",
  {
    id: text("id").primaryKey(),
    venueId: text("venue_id").notNull(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    kind: text("kind").$type<SuggestionKind>().notNull(),
    url: text("url"),
    label: text("label"),
    lat: real("lat"),
    lng: real("lng"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("venue_suggestions_venue_idx").on(t.venueId)],
);

export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;
export type Venue = typeof venues.$inferSelect;
export type NewVenue = typeof venues.$inferInsert;
export type Observation = typeof observations.$inferSelect;
export type NewObservation = typeof observations.$inferInsert;
export type Checkin = typeof checkins.$inferSelect;
export type Correction = typeof corrections.$inferSelect;
export type Group = typeof groups.$inferSelect;
export type NewGroup = typeof groups.$inferInsert;
export type GroupMember = typeof groupMembers.$inferSelect;
export type NewGroupMember = typeof groupMembers.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type PointsLedgerRow = typeof pointsLedger.$inferSelect;
export type Charity = typeof charities.$inferSelect;
export type NewCharity = typeof charities.$inferInsert;
export type Donation = typeof donations.$inferSelect;
export type GroupReport = typeof groupReports.$inferSelect;
export type Sponsor = typeof sponsors.$inferSelect;
export type NewSponsor = typeof sponsors.$inferInsert;
export type FeaturedListing = typeof featuredListings.$inferSelect;
export type SponsoredCard = typeof sponsoredCards.$inferSelect;
export type AffiliateOffer = typeof affiliateOffers.$inferSelect;
export type Notice = typeof notices.$inferSelect;
export type VenueSuggestion = typeof venueSuggestions.$inferSelect;
