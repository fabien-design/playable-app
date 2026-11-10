// Fictional demo Players. Alex is the active persona; Maya has an Accessibility profile.
import type { NewPlayer } from "../schema";

// Home/work spots are real Boston-area coordinates, people are fictional.
export const ALEX_ID = "player_alex";
export const MAYA_ID = "player_maya";

const base = { homeLat: null, homeLng: null, workLat: null, workLng: null, isActive: false } as const;

export const PERSONAS: NewPlayer[] = [
  {
    ...base,
    id: ALEX_ID,
    name: "Alex",
    initials: "AK",
    needs: [],
    favoriteSports: ["basketball", "soccer"],
    homeLat: 42.3505,
    homeLng: -71.1054, // near campus (Kenmore)
    workLat: 42.3554,
    workLng: -71.0605, // downtown
    points: 460,
    isActive: true,
  },
  {
    ...base,
    id: MAYA_ID,
    name: "Maya",
    initials: "MJ",
    needs: ["path", "entrance", "surface", "toilets"],
    favoriteSports: ["wheelchair_basketball", "tennis"],
    homeLat: 42.3317,
    homeLng: -71.0702, // South End
    workLat: 42.3626,
    workLng: -71.0843, // Kendall Square
    points: 120,
  },
];

/** Background Players: Group members and authors of Confirmations. */
export const BACKGROUND_PLAYERS: NewPlayer[] = [
  ["jordan", "Jordan", "JR"],
  ["sam", "Sam", "SL"],
  ["priya", "Priya", "PR"],
  ["luis", "Luis", "LM"],
  ["chen", "Chen", "CW"],
  ["fatou", "Fatou", "FD"],
  ["noah", "Noah", "NB"],
  ["grace", "Grace", "GO"],
  ["ava", "Ava", "AT"],
  ["diego", "Diego", "DR"],
  ["hana", "Hana", "HS"],
  ["marcus", "Marcus", "MB"],
  ["zoe", "Zoe", "ZK"],
  ["omar", "Omar", "OH"],
].map(([key, name, initials], i) => ({
  ...base,
  id: `player_${key}`,
  name,
  initials,
  needs: [],
  favoriteSports: [],
  points: 40 + ((i * 70) % 300),
}));

export const BACKGROUND_IDS = BACKGROUND_PLAYERS.map((p) => p.id);
