// "Why this question?" line under a Targeted question. Pure: no React, no DB.
import type { FieldStatus } from "./confidence";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Explains why a field is asked, from its status.
 * Never claims a confirmation that does not exist: an Unverified field says so.
 */
export function whyThisQuestion(label: string, status: Pick<FieldStatus, "lastConfirmedAt" | "observationCount">, inProfile: boolean, now: Date): string {
  let base: string;
  if (status.lastConfirmedAt) {
    const days = Math.max(0, Math.floor((now.getTime() - new Date(status.lastConfirmedAt).getTime()) / DAY_MS));
    const ago = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
    base = `${label} was last confirmed ${ago}, one of the least certain details here.`;
  } else if (status.observationCount === 0) {
    base = `No one has reported ${label.toLowerCase()} here yet.`;
  } else {
    base = `No Player has confirmed ${label.toLowerCase()} here recently.`;
  }
  return inProfile ? `${base} It is in your Accessibility profile.` : base;
}
