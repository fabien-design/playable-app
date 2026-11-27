export const PREMIUM = { priceUsd: 34.99, period: "year" } as const;

export function formatPremiumPrice(): string {
  return `$${PREMIUM.priceUsd.toFixed(2)}/${PREMIUM.period}`;
}

/** "$2.91/month": the yearly price spread over 12 months, rounded down to the cent. */
export function formatMonthlyEquivalent(): string {
  const cents = Math.floor((PREMIUM.priceUsd * 100) / 12);
  return "$" + (cents / 100).toFixed(2) + "/month";
}

export type PremiumFeature = "noAds" | "advancedFilters" | "bookingHelp" | "groupTools" | "alerts";
export const PREMIUM_FEATURES: readonly PremiumFeature[] = [
  "noAds",
  "advancedFilters",
  "bookingHelp",
  "groupTools",
  "alerts",
];

export type FreeFeature =
  | "map"
  | "search"
  | "pictograms"
  | "accessibleChip"
  | "groups"
  | "checkin"
  | "correction"
  | "give";
export const FREE_FEATURES: readonly FreeFeature[] = [
  "map",
  "search",
  "pictograms",
  "accessibleChip",
  "groups",
  "checkin",
  "correction",
  "give",
];

export type PlayerLike = { premiumSince: string | null };

export function isPremium(player: PlayerLike | null): boolean {
  return player !== null && typeof player.premiumSince === "string";
}

export function canUse(feature: PremiumFeature | FreeFeature, player: PlayerLike | null): boolean {
  if ((PREMIUM_FEATURES as readonly string[]).includes(feature)) return isPremium(player);
  return true;
}
