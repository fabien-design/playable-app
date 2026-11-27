// Text shown on the venue card and Venue sheet. Pure, US English.
import { getSport, type PictogramKey, type SportKey } from "./catalog";
import type { FieldStatus } from "./confidence";
import { formatMiles } from "./distance";
import { formatTime } from "./hours";
import { nyParts } from "./time";
import { feeLabel, type VenueFee } from "./venueFee";

export type AccessType = "public" | "booking" | "members";
type SportFact = { label: string; value: string } | null | undefined;

/** "2 (full court)" + "Hoops" → "2 hoops"; non-numeric values are kept as is. */
export function factShort(fact: SportFact): string | null {
  if (!fact) return null;
  const n = /^(\d+)\b/.exec(fact.value);
  if (!n) return fact.value;
  const label = fact.label.toLowerCase();
  return `${n[1]} ${n[1] === "1" ? label.replace(/s$/, "") : label}`;
}

const ACCESS_SHORT: Record<AccessType, string> = { public: "Public", booking: "Booking", members: "Members only" };

export function accessPills(access: AccessType): string[] {
  if (access === "public") return ["Public"];
  if (access === "booking") return ["Booking required"];
  return ["Members only"];
}

/** "Basketball · 2 hoops · Free · 0.4 mi" */
export function venueSubtitle(
  v: { sports: readonly SportKey[]; sportFact: SportFact; accessType: AccessType; fee: VenueFee },
  distanceMi: number | null,
): string {
  return [getSport(v.sports[0]).label, factShort(v.sportFact), v.fee === "unknown" ? ACCESS_SHORT[v.accessType] : feeLabel(v.fee), distanceMi === null ? null : formatMiles(distanceMi)]
    .filter(Boolean)
    .join(" · ");
}

/** Pictograms on the venue card when the Player has no profile (mockup order). */
const CARD_DEFAULT: readonly PictogramKey[] = ["path", "toilets", "parking", "lighting", "surface", "deaf_hoh", "entrance", "seating"];

/** 6 mini-pictograms: the Player's Accessibility profile first, then the most important ones. */
export function cardPictograms(needs: readonly PictogramKey[], count = 6): PictogramKey[] {
  const out: PictogramKey[] = [];
  for (const k of [...needs, ...CARD_DEFAULT]) if (!out.includes(k)) out.push(k);
  return out.slice(0, count);
}

const SOURCE_NAME: Record<string, string> = {
  osm: "OpenStreetMap",
  city: "city data",
  demo: "demo data",
  correction: "a Player's correction",
};

const daysText = (days: number) => (days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/** Line under a pictogram's state in its detail sheet. */
export function statusSourceText(s: FieldStatus, now: Date): string {
  if (s.observationCount === 0) return "No information yet";
  if (s.state === "unverified") return "Not enough recent information";
  if (s.verified && s.lastConfirmedAt) {
    const days = Math.floor((now.getTime() - new Date(s.lastConfirmedAt).getTime()) / 86_400_000);
    return `Confirmed by players ${daysText(days)}`;
  }
  if (s.topSource === "ai") return s.topSourceName ? `Estimated by AI from ${s.topSourceName}` : "Estimated by AI";
  return `Estimated from ${SOURCE_NAME[s.topSource ?? ""] ?? "other sources"}`;
}

export type DirectionsTarget = "ios" | "android" | "android-fallback" | "web";

/** Native maps URL with the Venue as destination. */
export function directionsUrl(target: DirectionsTarget, dest: { lat: number; lng: number; name: string }): string {
  const ll = `${dest.lat},${dest.lng}`;
  const name = encodeURIComponent(dest.name);
  switch (target) {
    case "ios":
      return `maps://?daddr=${ll}&q=${name}`;
    case "android":
      return `google.navigation:q=${ll}`;
    case "android-fallback":
      return `geo:${ll}?q=${ll}(${name})`;
    case "web":
      return `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
  }
}

/** Venue card button: "Join · 6 PM pick-up" when a Group is on today, else "Start a group". */
export function groupButtonLabel(
  group: { title: string; startsAt: string } | null,
  button: "join" | "waitlist" | "going" | "onWaitlist" | "organizer" | "closed" = "join",
): string {
  if (!group || button === "closed") return "Start a group";
  const p = nyParts(new Date(group.startsAt));
  const time = formatTime(p.hour * 60 + p.minute);
  const what = /^pick-up/i.test(group.title) ? `${time} pick-up` : time;
  switch (button) {
    case "join":
      return `Join · ${what}`;
    case "waitlist":
      return `Waitlist · ${what}`;
    case "going":
      return `Going ✓ · ${what}`;
    case "onWaitlist":
      return `On Waitlist · ${what}`;
    case "organizer":
      return `Organizer · ${what}`;
  }
}

/** The shown hours are in doubt: Players or a Correction said they're wrong, or the evidence is contradictory. */
export function hoursMayBeWrong(hours: FieldStatus): boolean {
  return hours.state === "no" || (hours.state === "unverified" && hours.observationCount > 0);
}

export const HOURS_DOUBT_TEXT = "Hours may be wrong";
