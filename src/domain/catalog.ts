// The fixed lists of the app: the 12 Accessibility pictograms and the sports.
// Pure data (no React). Icon names are MaterialCommunityIcons glyphs, checked by the tests.

/** A value a Player or a source can state about a fact. */
export type ObservationValue = "yes" | "partial" | "no";

/** The value of one Accessibility pictogram for one Venue. Unverified is never shown as accessible. */
export type PictogramState = ObservationValue | "unverified";

export const PICTOGRAM_STATES: readonly PictogramState[] = ["yes", "partial", "no", "unverified"];

export const PICTOGRAM_STATE_LABELS: Record<PictogramState, string> = {
  yes: "Yes",
  partial: "Partial",
  no: "No",
  unverified: "Unverified",
};

/** One tap answer to a Targeted question. `value: null` is "Not sure": no Points, no observation. */
export type AnswerOption<V extends string = ObservationValue> = { label: string; value: V | null };

export const PICTOGRAM_KEYS = [
  "path",
  "entrance",
  "surface",
  "toilets",
  "changing_rooms",
  "parking",
  "seating",
  "lighting",
  "low_vision",
  "deaf_hoh",
  "sensory",
  "adapted_equipment",
] as const;

export type PictogramKey = (typeof PICTOGRAM_KEYS)[number];

/** A fact about a Venue that observations can be about: one of the 12 pictograms, or the opening hours. */
export type FieldKey = PictogramKey | "hours";

export type Pictogram = {
  key: PictogramKey;
  label: string;
  description: string;
  question: string;
  options: readonly AnswerOption[];
  /** How well a Player can tell this fact after playing (0..1), used to pick Targeted questions. */
  judgeability: number;
  icon: string;
};

const yesPartlyNo = (yes = "Yes", partial = "Partly", no = "No"): readonly AnswerOption[] => [
  { label: yes, value: "yes" },
  { label: partial, value: "partial" },
  { label: no, value: "no" },
  { label: "Not sure", value: null },
];

export const PICTOGRAMS: readonly Pictogram[] = [
  {
    key: "path",
    label: "Accessible route",
    description: "A step-free, firm path at least 3 ft wide from the street or parking to the playing area.",
    question: "Could you get from the street to the playing area without steps?",
    options: yesPartlyNo(),
    judgeability: 1,
    icon: "road-variant",
  },
  {
    key: "entrance",
    label: "Gate & entrance",
    description: "Gates and doors are wide enough for a sports wheelchair and open without a step or a turnstile.",
    question: "Is the gate or entrance wide enough and step-free?",
    options: yesPartlyNo(),
    judgeability: 1,
    icon: "door-open",
  },
  {
    key: "surface",
    label: "Court surface",
    description: "The playing surface is smooth, firm and in good repair: usable in a sports wheelchair.",
    question: "Is the playing surface smooth and in good repair?",
    options: yesPartlyNo(),
    judgeability: 1,
    icon: "layers-triple",
  },
  {
    key: "toilets",
    label: "Accessible restroom",
    description: "An accessible restroom is open on site during opening hours.",
    question: "Was there an accessible restroom open?",
    options: yesPartlyNo(),
    judgeability: 0.8,
    icon: "human-male-female",
  },
  {
    key: "changing_rooms",
    label: "Changing rooms",
    description: "Changing rooms or showers with step-free access and room to transfer.",
    question: "Were the changing rooms step-free and roomy enough?",
    options: yesPartlyNo(),
    judgeability: 0.7,
    icon: "shower-head",
  },
  {
    key: "parking",
    label: "Accessible parking",
    description: "Marked accessible parking spaces close to the entrance.",
    question: "Were there accessible parking spaces close by?",
    options: yesPartlyNo(),
    judgeability: 0.9,
    icon: "alpha-p-box",
  },
  {
    key: "seating",
    label: "Seating space",
    description: "Benches or seating near the playing area, with room for a wheelchair beside them.",
    question: "Was there seating near the playing area?",
    options: yesPartlyNo(),
    judgeability: 1,
    icon: "seat",
  },
  {
    key: "lighting",
    label: "Lighting",
    description: "Lights good enough to play after dark.",
    question: "Was the lighting good enough to play in the evening?",
    options: yesPartlyNo("Good", "A bit dark", "No lights"),
    judgeability: 1,
    icon: "lightbulb-on-outline",
  },
  {
    key: "low_vision",
    label: "Low-vision aids",
    description: "High-contrast lines and edges, tactile guidance or audio cues for low-vision Players.",
    question: "Did you notice high-contrast lines or tactile guidance?",
    options: yesPartlyNo(),
    judgeability: 0.4,
    icon: "human-white-cane",
  },
  {
    key: "deaf_hoh",
    label: "Deaf & hard of hearing",
    description: "Visual signals, written information or staff who sign, for deaf and hard of hearing Players.",
    question: "Were there visual signals or written information for deaf Players?",
    options: yesPartlyNo(),
    judgeability: 0.4,
    icon: "ear-hearing-off",
  },
  {
    key: "sensory",
    label: "Quiet & sensory",
    description: "A calm setting or quiet times, without loud music or crowds all the time.",
    question: "Was the place calm enough, without loud noise?",
    options: yesPartlyNo(),
    judgeability: 1,
    icon: "volume-off",
  },
  {
    key: "adapted_equipment",
    label: "Adaptive equipment",
    description: "Adaptive equipment on site: sports wheelchairs, lowered hoops, boccia sets…",
    question: "Did you see adaptive equipment available?",
    options: yesPartlyNo(),
    judgeability: 0.5,
    icon: "wheelchair-accessibility",
  },
];

/** The Targeted question about opening hours (not a pictogram). "Wrong" records `hours = no`. */
export const HOURS_QUESTION = {
  key: "hours" as const,
  label: "Hours",
  question: "Were the opening hours shown correct?",
  options: [
    { label: "Correct", value: "yes" },
    { label: "Wrong", value: "no" },
    { label: "Not sure", value: null },
  ] as readonly AnswerOption<"yes" | "no">[],
  judgeability: 1,
};

const pictogramByKey = new Map<string, Pictogram>(PICTOGRAMS.map((p) => [p.key, p]));

export function isPictogramKey(key: string): key is PictogramKey {
  return pictogramByKey.has(key);
}

export function getPictogram(key: PictogramKey): Pictogram {
  const p = pictogramByKey.get(key);
  if (!p) throw new Error(`Unknown pictogram: ${key}`);
  return p;
}

// ---- Sports ----

export const SPORT_KEYS = [
  "basketball",
  "tennis",
  "pickleball",
  "soccer",
  "volleyball",
  "running",
  "swimming",
  "skateboarding",
  "fitness",
  "wheelchair_basketball",
  "boccia",
] as const;

export type SportKey = (typeof SPORT_KEYS)[number];

export type Sport = { key: SportKey; label: string; icon: string; adaptive: boolean };

export const SPORTS: readonly Sport[] = [
  { key: "basketball", label: "Basketball", icon: "basketball", adaptive: false },
  { key: "tennis", label: "Tennis", icon: "tennis", adaptive: false },
  { key: "pickleball", label: "Pickleball", icon: "table-tennis", adaptive: false },
  { key: "soccer", label: "Soccer", icon: "soccer", adaptive: false },
  { key: "volleyball", label: "Volleyball", icon: "volleyball", adaptive: false },
  { key: "running", label: "Running", icon: "run", adaptive: false },
  { key: "swimming", label: "Swimming", icon: "swim", adaptive: false },
  { key: "skateboarding", label: "Skateboarding", icon: "skateboard", adaptive: false },
  { key: "fitness", label: "Fitness", icon: "dumbbell", adaptive: false },
  { key: "wheelchair_basketball", label: "Wheelchair basketball", icon: "wheelchair-accessibility", adaptive: true },
  { key: "boccia", label: "Boccia", icon: "circle-multiple", adaptive: true },
];

const sportByKey = new Map<string, Sport>(SPORTS.map((s) => [s.key, s]));

export function isSportKey(key: string): key is SportKey {
  return sportByKey.has(key);
}

export function getSport(key: SportKey): Sport {
  const s = sportByKey.get(key);
  if (!s) throw new Error(`Unknown sport: ${key}`);
  return s;
}
