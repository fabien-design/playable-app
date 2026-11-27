import { parseHours } from "@/domain/hours";

import {
  BACKUP_PAGE_EXTRACTION,
  BACKUP_PHOTO_EXTRACTION,
  BACKUP_VOICE_SENTENCE,
  noVenues,
  withBackup,
} from "../backup";
import { parseExtraction } from "../extraction";
import { AiError } from "../gemini";
import { clearAiLog, getAiLog } from "../log";

// Text printed on the demo photo, assets/demo/riverside-park-sign.jpg.
const SIGN = `RIVERSIDE PARK TENNIS COURTS
Hours: Mon-Fri 6:00 AM - 10:00 PM, Sat-Sun 7:00 AM - 9:00 PM
Accessibility:
wheelchair-accessible entrance
accessible restroom
paved path from parking
court lighting
benches with backrest
Lights are turned on at dusk`;

beforeEach(() => clearAiLog());

describe("backup data", () => {
  it("photo backup matches the demo sign and passes the normal extraction checks", () => {
    const parsed = parseExtraction(BACKUP_PHOTO_EXTRACTION, SIGN);
    expect(parsed).toEqual(BACKUP_PHOTO_EXTRACTION);
    const v = parsed.venues[0];
    expect(v.name).toBe("Riverside Park Tennis Courts");
    expect(v.sports).toEqual(["tennis"]);
    expect(v.facts.map((f) => f.field).sort()).toEqual(["entrance", "lighting", "path", "seating", "toilets"]);
  });

  it("backup opening hours are readable", () => {
    for (const x of [BACKUP_PHOTO_EXTRACTION, BACKUP_PAGE_EXTRACTION]) {
      expect(parseHours(x.venues[0].openingHours!).kind).not.toBe("unknown");
    }
  });

  it("page backup keeps its venue and event through the extraction checks", () => {
    const text = BACKUP_PAGE_EXTRACTION.venues[0].facts.map((f) => f.quote).join("\n");
    expect(parseExtraction(BACKUP_PAGE_EXTRACTION, text)).toEqual(BACKUP_PAGE_EXTRACTION);
  });
});

describe("withBackup", () => {
  it("returns the AI answer when it works, without logging a backup", async () => {
    const real = { venues: [{ name: "X", sports: [], facts: [], events: [] }] };
    await expect(withBackup("t", async () => real, BACKUP_PAGE_EXTRACTION, noVenues)).resolves.toBe(real);
    expect(getAiLog()).toHaveLength(0);
  });

  it.each([
    ["an AI error", async () => Promise.reject(new AiError("timeout"))],
    ["a network error", async () => Promise.reject(new TypeError("Network request failed"))],
    ["an empty answer", async () => ({ venues: [] })],
    ["null", async () => null],
  ])("uses the backup on %s and logs it", async (_, job) => {
    const out = await withBackup("extract image", job, BACKUP_PHOTO_EXTRACTION, noVenues);
    expect(out).toEqual(BACKUP_PHOTO_EXTRACTION);
    expect(out).not.toBe(BACKUP_PHOTO_EXTRACTION);
    const [entry] = getAiLog();
    expect(entry).toMatchObject({ kind: "ai-call", outcome: "backup", sentence: "extract image" });
  });

  it("voice backup replaces an empty transcription", async () => {
    await expect(withBackup("transcribe voice", async () => "  ", BACKUP_VOICE_SENTENCE, (s) => !s.trim())).resolves.toBe(
      BACKUP_VOICE_SENTENCE,
    );
  });
});
