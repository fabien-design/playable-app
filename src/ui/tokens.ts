// Design tokens from docs/DESIGN.md. Sampled from the mockups, adjusted for WCAG AA text contrast.

export const colors = {
  navy900: "#0B2A45", // Venue sheet header background
  navy700: "#1E5C8D", // primary buttons, active chips, pins, active tab
  navy100: "#E4EDF5", // light pills ("Basketball", "Free", "Public")
  ink: "#1C2432", // titles and body text
  inkMuted: "#5B6878", // secondary text
  line: "#E3E8EE", // separators, card borders
  surface: "#FFFFFF", // cards
  canvas: "#F3F7FA", // screen background
  water: "#B9D8ED", // map water (Android map style)
  park: "#DCEBDD", // map parks

  // State colors: `x` for icons and borders, `xText` for any text on `xBg` (all ≥ 4.5:1)
  yes: "#2F7A4D",
  yesText: "#2F7A4D",
  yesBg: "#E4F1E8",
  partial: "#C96A1B",
  partialText: "#9A4E12",
  partialBg: "#FBEBDD",
  no: "#A54536",
  noText: "#A54536",
  noBg: "#F6E1DD",
  unverified: "#8A96A3",
  unverifiedText: "#5F6B78",
  unverifiedBg: "#EEF1F4",

  accent: "#D37325", // selected / top pin
  points: "#B7791F", // points star

  // Component-specific values named in DESIGN.md
  mutedButton: "#BAC8D3", // Waitlist button fill
  segmentTrack: "#E9EEF3", // SegmentedControl track
  white: "#FFFFFF",
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const shadow = {
  card: {
    shadowColor: "#0B2A45",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
} as const;

// Type scale (size / line height). System font, so nothing to load. Dynamic Type stays on (no allowFontScaling={false}).
export const type = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: "700" },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: "700" },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "400" },
  small: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" },
} as const;

/** Minimum touch target (pt), from CLAUDE.md accessibility rules. */
export const minTouch = 44;
