// Example Sponsors, featured listings, sponsored cards and affiliate offers: all fictional.
import type { NewSponsor } from "../schema";
import * as schema from "../schema";

export const SPONSOR_ROWS: NewSponsor[] = [
  { id: "sponsor_rolling", name: "Rolling Forward Gear (example)", kind: "adaptive", donationBudgetUsd: 500, donatedUsd: 0 },
  { id: "sponsor_northpoint", name: "Northpoint Health (example)", kind: "health", donationBudgetUsd: 400, donatedUsd: 0 },
  { id: "sponsor_fieldline", name: "Fieldline Equipment (example)", kind: "equipment", donationBudgetUsd: 300, donatedUsd: 0 },
];

export const FEATURED_LISTINGS: (typeof schema.featuredListings.$inferInsert)[] = [
  { id: "featured_1", venueId: "waldstein-playground", sponsorId: "sponsor_fieldline", label: "Court supplies by Fieldline Equipment (example)" },
];

export const SPONSORED_CARDS: (typeof schema.sponsoredCards.$inferInsert)[] = [
  { id: "card_generic", sponsorId: "sponsor_northpoint", sport: null, title: "Stay active, stay well", body: "Northpoint Health (example) backs free movement sessions for every Player." },
  { id: "card_basketball", sponsorId: "sponsor_fieldline", sport: "basketball", title: "Ready for a pickup game?", body: "Fieldline Equipment (example) donates a ball to a court near you for every Check-in." },
];

export const AFFILIATE_OFFERS: (typeof schema.affiliateOffers.$inferInsert)[] = [
  { id: "offer_basketball", sport: "basketball", shop: "Hoop Shop (example)", title: "Indoor/outdoor basketball", body: "A durable ball for any court surface." },
  { id: "offer_swimming", sport: "swimming", shop: "Lane Line (example)", title: "Training goggles", body: "Anti-fog goggles for lap swimming." },
];
