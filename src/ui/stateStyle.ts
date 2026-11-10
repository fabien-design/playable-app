import type { PictogramState } from "@/domain/catalog";

import { colors } from "./tokens";

/** Colors and corner-badge glyph of each Pictogram state. Color is never alone: glyph + text label too. */
export const stateStyle: Record<PictogramState, { color: string; text: string; bg: string; badgeIcon: string }> = {
  yes: { color: colors.yes, text: colors.yesText, bg: colors.yesBg, badgeIcon: "check-bold" },
  partial: { color: colors.partial, text: colors.partialText, bg: colors.partialBg, badgeIcon: "circle-half-full" },
  no: { color: colors.no, text: colors.noText, bg: colors.noBg, badgeIcon: "close-thick" },
  unverified: { color: colors.unverified, text: colors.unverifiedText, bg: colors.unverifiedBg, badgeIcon: "help" },
};
