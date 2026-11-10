// Rule-based search parser: used when there is no key, no network, a timeout or invalid AI output.
// It only extracts requirements; it never decides whether a Venue is accessible.
import type { PictogramKey, SportKey } from "./catalog";
import { COURT_SPORTS, placeInText, WHEELCHAIR_ACCESSIBLE, type Day, type SearchFilters } from "./search";

// Order matters: "wheelchair basketball" is read before "basketball" and "wheelchair".
const SPORT_WORDS: [SportKey, RegExp][] = [
  ["wheelchair_basketball", /\bwheelchair basketball\b/],
  ["basketball", /\b(basketball|hoops?|b-?ball)\b/],
  ["pickleball", /\bpickle ?ball\b/],
  ["tennis", /\btennis\b/],
  ["soccer", /\b(soccer|futbol|7v7|5v5|11v11)\b/],
  ["volleyball", /\b(volleyball|volley)\b/],
  ["running", /\b(running|run|jog|jogging|track|5k|10k)\b/],
  ["swimming", /\b(swimming|swim|pool|laps?)\b/],
  ["skateboarding", /\b(skate ?board(ing)?|skate ?park|skating|skate)\b/],
  ["fitness", /\b(fitness|workout|outdoor gym|calisthenics|gym)\b/],
  ["boccia", /\b(boccia|bocce)\b/],
];

const A11Y_WORDS: [PictogramKey[], RegExp][] = [
  [WHEELCHAIR_ACCESSIBLE, /\b(wheelchair|accessible|ada)\b/],
  [["path", "entrance"], /\b(step-? ?free|no steps|ramp)\b/],
  [["toilets"], /\b(restrooms?|toilets?|bathrooms?)\b/],
  [["changing_rooms"], /\b(changing rooms?|locker rooms?|showers?)\b/],
  [["parking"], /\bparking\b/],
  [["seating"], /\b(seating|benches|bench|seats?)\b/],
  [["low_vision"], /\b(low[- ]vision|blind|visually impaired)\b/],
  [["deaf_hoh"], /\b(deaf|hard of hearing|asl)\b/],
  [["sensory"], /\b(quiet|calm|sensory)\b/],
  [["adapted_equipment"], /\badaptive equipment\b/],
];

const DAY_WORDS: [Day, RegExp][] = [
  ["today", /\b(today|tonight)\b/],
  ["tomorrow", /\btomorrow\b/],
  ["mon", /\b(monday|mon)\b/],
  ["tue", /\b(tuesday|tue|tues)\b/],
  ["wed", /\b(wednesday|wed)\b/],
  ["thu", /\b(thursday|thu|thurs)\b/],
  ["fri", /\b(friday|fri)\b/],
  ["sat", /\b(saturday|sat)\b/],
  ["sun", /\b(sunday|sun)\b/],
];

/** "after 7 pm", "after 7:30pm", "after 18h", "after 19:00", "after 8" (afternoon assumed). */
function parseAfter(t: string): string | undefined {
  const m = /\b(?:after|from|past)\s+(\d{1,2})(?:[:h.](\d{2}))?\s*(am|pm|h)?\b/.exec(t);
  if (!m) return undefined;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const suffix = m[3];
  if (h > 23 || min > 59) return undefined;
  if (suffix === "pm" && h < 12) h += 12;
  else if (suffix === "am" && h === 12) h = 0;
  else if (!suffix && h >= 1 && h <= 11) h += 12; // "after 8" means the evening
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function parseQuery(sentence: string): SearchFilters {
  let t = ` ${sentence.toLowerCase().replace(/[’']/g, "").replace(/[,;!?]/g, " ").replace(/\s+/g, " ")} `;
  const f: SearchFilters = { sports: [], accessibility: [] };

  for (const [sport, re] of SPORT_WORDS) {
    if (!re.test(t)) continue;
    f.sports.push(sport);
    // "wheelchair basketball" is a sport, not an accessibility requirement.
    if (sport === "wheelchair_basketball") t = t.replace(re, " ");
  }
  if (f.sports.length === 0 && /\bcourts?\b/.test(t)) f.sports.push(...COURT_SPORTS);

  // "accessible restroom" asks for the restroom only, not a whole wheelchair route.
  const a11yText = t.replace(/\baccessible (?=(restroom|toilet|bathroom|parking|changing|locker|seating|entrance|gate|route|path))/g, "");
  for (const [keys, re] of A11Y_WORDS) {
    if (re.test(a11yText)) for (const k of keys) if (!f.accessibility.includes(k)) f.accessibility.push(k);
  }
  // Keep the canonical pictogram order.
  const order = ["path", "entrance", "surface", "toilets", "changing_rooms", "parking", "seating", "lighting", "low_vision", "deaf_hoh", "sensory", "adapted_equipment"];
  f.accessibility.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  if (/\b(lit|lights?|lighting|tonight|floodlights?)\b/.test(t)) f.lit = true;
  if (/\b(open now|right now|now)\b/.test(t)) f.openNow = true;
  const day = DAY_WORDS.find(([, re]) => re.test(t));
  if (day) f.day = day[0];
  const after = parseAfter(t);
  if (after) f.openAfter = after;

  if (/\b(near|close to|around) me\b|\bnearby\b/.test(t)) f.near = "me";
  else if (/\b(near|close to|from|around) (my )?home\b/.test(t)) f.near = "home";
  else if (/\b(near|close to|from|around) (my )?(work|office|the office)\b/.test(t)) f.near = "work";
  if (!f.near) {
    const place = placeInText(t);
    if (place) f.nearPlace = place;
  }

  const within = /\b(?:within|under|less than)\s+(\d+(?:\.\d+)?)\s*(?:miles?|mi)\b/.exec(t);
  if (within) f.maxDistanceMi = Number(within[1]);

  if (/\b(free|no fee)\b/.test(t.replace(/\bstep-? ?free\b/g, " "))) f.freeOnly = true;
  if (/\b(indoors?|inside)\b/.test(t)) f.indoor = true;
  else if (/\b(outdoors?|outside)\b/.test(t)) f.indoor = false;

  if (/\b(pick-? ?up|group|people to play with|someone to play|partners?|join)\b/.test(t)) f.wantsGroup = true;
  if (/\b(beginners?|newbies?|novice|learn)\b/.test(t)) f.beginnerFriendly = true;
  if (/\b(adaptive|para)\b/.test(t) || f.sports.includes("wheelchair_basketball") || f.sports.includes("boccia")) f.adaptive = true;

  return f;
}
