import { fireEvent, render, screen } from "@testing-library/react-native";

import { EvidenceList } from "@/ui/components/EvidenceList";

jest.mock("@/db/client", () => ({ db: {} }));
jest.mock("drizzle-orm/expo-sqlite", () => ({ useLiveQuery: () => ({ data: [] }) }));

const now = new Date("2026-11-12T15:00:00Z");

type Item = {
  source: "player" | "manager" | "osm" | "city" | "ai" | "demo" | "correction";
  value: "yes" | "partial" | "no";
  observedAt: string;
  sourceName?: string | null;
  sourceUrl?: string | null;
  quote?: string | null;
};

const base = { observedAt: "2026-11-12T15:00:00Z" };

async function renderItems(items: Item[], onOpenSource = jest.fn()) {
  await render(<EvidenceList items={items} now={now} onOpenSource={onOpenSource} />);
  return onOpenSource;
}

describe("EvidenceList", () => {
  it("renders an AI row with source name and date", async () => {
    await renderItems([
      { ...base, source: "ai", value: "yes", sourceName: "Town Parks Page", sourceUrl: "https://x.test/a" },
    ]);
    expect(screen.getByText("AI read Town Parks Page · Nov 12, 2026")).toBeTruthy();
  });

  it("shows the AI quote inside quotation marks", async () => {
    await renderItems([
      { ...base, source: "ai", value: "yes", sourceName: "Town Parks Page", quote: "Ramp at main gate" },
    ]);
    expect(screen.getByText("“Ramp at main gate”")).toBeTruthy();
  });

  it("exposes an Open source button labelled with the source name", async () => {
    await renderItems([
      { ...base, source: "ai", value: "yes", sourceName: "Town Parks Page", sourceUrl: "https://x.test/a" },
    ]);
    const button = screen.getByLabelText("Open source: Town Parks Page");
    expect(button.props.accessibilityRole).toBe("button");
    expect(screen.getByText("Open source")).toBeTruthy();
  });

  it("calls onOpenSource with the source URL when pressed", async () => {
    const onOpen = await renderItems([
      { ...base, source: "ai", value: "yes", sourceName: "Town Parks Page", sourceUrl: "https://x.test/a" },
    ]);
    fireEvent.press(screen.getByLabelText("Open source: Town Parks Page"));
    expect(onOpen).toHaveBeenCalledWith("https://x.test/a");
  });

  it("renders no Open source button when sourceUrl is missing", async () => {
    await renderItems([{ ...base, source: "ai", value: "yes", sourceName: "Town Parks Page" }]);
    expect(screen.queryByText("Open source")).toBeNull();
  });

  it("labels a player row as confirmed by a player", async () => {
    await renderItems([{ ...base, source: "player", value: "yes" }]);
    expect(screen.getByText("Confirmed by a player · Nov 12, 2026")).toBeTruthy();
  });

  it("labels a manager row as confirmed by a player", async () => {
    await renderItems([{ ...base, source: "manager", value: "yes" }]);
    expect(screen.getByText("Confirmed by a player · Nov 12, 2026")).toBeTruthy();
  });

  it("labels a correction row as reported by a player", async () => {
    await renderItems([{ ...base, source: "correction", value: "no" }]);
    expect(screen.getByText("Reported by a player · Nov 12, 2026")).toBeTruthy();
  });

  it("labels a demo row as not real data", async () => {
    await renderItems([{ ...base, source: "demo", value: "yes" }]);
    expect(screen.getByText("Demo estimate (not real data)")).toBeTruthy();
  });

  it("labels an osm row as OpenStreetMap", async () => {
    await renderItems([{ ...base, source: "osm", value: "yes" }]);
    expect(screen.getByText("OpenStreetMap · Nov 12, 2026")).toBeTruthy();
  });

  it("labels a city row as City data", async () => {
    await renderItems([{ ...base, source: "city", value: "yes" }]);
    expect(screen.getByText("City data · Nov 12, 2026")).toBeTruthy();
  });

  it("states a yes value in words", async () => {
    await renderItems([{ ...base, source: "player", value: "yes" }]);
    expect(screen.getByText("Yes")).toBeTruthy();
  });

  it("states a partial value in words", async () => {
    await renderItems([{ ...base, source: "player", value: "partial" }]);
    expect(screen.getByText("Partial")).toBeTruthy();
  });

  it("states a no value in words", async () => {
    await renderItems([{ ...base, source: "player", value: "no" }]);
    expect(screen.getByText("No")).toBeTruthy();
  });

  it("renders an empty state when there are no items", async () => {
    await renderItems([]);
    expect(screen.getByText("No information yet")).toBeTruthy();
  });
});

describe("data hook module @/data/evidence", () => {
  it("exports useFieldEvidence as a function", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@/data/evidence");
    expect(typeof mod.useFieldEvidence).toBe("function");
  });
});
