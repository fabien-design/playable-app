// Sponsored content: featured listings, sponsored cards, affiliate offers.
import { eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

import { db } from "@/db/client";
import { affiliateOffers, featuredListings, sponsoredCards, sponsors } from "@/db/schema";
import type { AffiliateOffer, SponsoredCard } from "@/db/schema";
import { pickSponsoredCard } from "@/domain/sponsored";

export type FeaturedListing = { venueId: string; label: string; sponsorName: string };

const featuredQuery = () =>
  db
    .select({ id: featuredListings.id, venueId: featuredListings.venueId, label: featuredListings.label, sponsorName: sponsors.name })
    .from(featuredListings)
    .innerJoin(sponsors, eq(featuredListings.sponsorId, sponsors.id));

function pickFeatured(
  rows: { id: string; venueId: string; label: string; sponsorName: string }[],
  venueIds: string[],
): FeaturedListing | null {
  const r = [...rows].sort((a, b) => a.id.localeCompare(b.id)).find((x) => venueIds.includes(x.venueId));
  return r ? { venueId: r.venueId, label: r.label, sponsorName: r.sponsorName } : null;
}

export function getFeaturedFor(venueIds: string[]): FeaturedListing | null {
  return pickFeatured(featuredQuery().all(), venueIds);
}

export function useFeaturedFor(venueIds: string[]): FeaturedListing | null {
  const { data } = useLiveQuery(featuredQuery());
  return pickFeatured(data, venueIds);
}

export function getSponsoredCard(sport: string | null): SponsoredCard | null {
  return pickSponsoredCard(db.select().from(sponsoredCards).all(), sport);
}

export function useSponsoredCard(sport: string | null): SponsoredCard | null {
  const { data } = useLiveQuery(db.select().from(sponsoredCards));
  return pickSponsoredCard(data, sport);
}

export function getAffiliateOffer(sport: string): AffiliateOffer | null {
  return db.select().from(affiliateOffers).where(eq(affiliateOffers.sport, sport)).get() ?? null;
}

export function useAffiliateOffer(sport: string): AffiliateOffer | null {
  const { data } = useLiveQuery(db.select().from(affiliateOffers).where(eq(affiliateOffers.sport, sport)), [sport]);
  return data[0] ?? null;
}
