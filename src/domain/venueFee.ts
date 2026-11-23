// Venue Fee and the Price filter. Pure TypeScript.
import type { AccessType } from "./venueText";

export type VenueFee = "free" | "paid" | "unknown";
export type PriceFilter = "any" | "free" | "paid";

export function defaultFee(access: AccessType): VenueFee {
  return access === "public" ? "free" : access === "members" ? "paid" : "unknown";
}

const LABEL: Record<VenueFee, string> = { free: "Free", paid: "Paid", unknown: "Fee not known" };
const ICON: Record<VenueFee, string> = { free: "currency-usd-off", paid: "currency-usd", unknown: "help-circle-outline" };

export const feeLabel = (fee: VenueFee): string => LABEL[fee];
export const feeIcon = (fee: VenueFee): string => ICON[fee];

export const PRICE_OPTIONS: readonly { value: PriceFilter; label: string }[] = [
  { value: "any", label: "Any price" },
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
];

export function applyPriceFilter<T extends { fee: VenueFee }>(venues: readonly T[], filter: PriceFilter): T[] {
  return filter === "any" ? [...venues] : venues.filter((v) => v.fee === filter);
}

export const priceFilterCount = (filter: PriceFilter): number => (filter === "any" ? 0 : 1);
