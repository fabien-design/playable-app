import { computeStatus } from "../confidence";
import { accessPills, cardPictograms, directionsUrl, factShort, groupButtonLabel, statusSourceText, venueSubtitle } from "../venueText";

const NOW = new Date("2026-11-10T14:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe("venue card text", () => {
  it("shortens the sport fact", () => {
    expect(factShort({ label: "Hoops", value: "2 (full court)" })).toBe("2 hoops");
    expect(factShort({ label: "Hoops", value: "1 (half court)" })).toBe("1 hoop");
    expect(factShort({ label: "Courts", value: "4" })).toBe("4 courts");
    expect(factShort({ label: "Field", value: "Full size" })).toBe("Full size");
    expect(factShort(null)).toBeNull();
  });

  it('builds "Basketball · 2 hoops · Free · 0.4 mi"', () => {
    expect(
      venueSubtitle({ sports: ["basketball"], sportFact: { label: "Hoops", value: "2 (full court)" }, accessType: "public", fee: "free" }, 0.37),
    ).toBe("Basketball · 2 hoops · Free · 0.4 mi");
    expect(venueSubtitle({ sports: ["swimming"], sportFact: null, accessType: "booking", fee: "unknown" }, null)).toBe("Swimming · Booking");
  });

  it("labels the Access type", () => {
    expect(accessPills("public")).toEqual(["Public"]);
    expect(accessPills("booking")).toEqual(["Booking required"]);
    expect(accessPills("members")).toEqual(["Members only"]);
  });

  it("shows 6 mini-pictograms, the Player's profile first", () => {
    expect(cardPictograms([])).toEqual(["path", "toilets", "parking", "lighting", "surface", "deaf_hoh"]);
    expect(cardPictograms(["sensory", "toilets"])).toEqual(["sensory", "toilets", "path", "parking", "lighting", "surface"]);
  });
});

describe("statusSourceText", () => {
  it("names who confirmed it, or where the estimate comes from", () => {
    const confirmed = computeStatus([{ field: "path", value: "yes", source: "player", playerId: "a", observedAt: ago(3) }], NOW);
    expect(statusSourceText(confirmed, NOW)).toBe("Confirmed by players 3 days ago");
    const osm = computeStatus(
      [
        { field: "path", value: "yes", source: "osm", observedAt: ago(5) },
        { field: "path", value: "yes", source: "osm", observedAt: ago(6) },
      ],
      NOW,
    );
    expect(statusSourceText(osm, NOW)).toBe("Estimated from OpenStreetMap");
    expect(statusSourceText(computeStatus([], NOW), NOW)).toBe("No information yet");
    const old = computeStatus([{ field: "path", value: "yes", source: "osm", observedAt: ago(230) }], NOW);
    expect(statusSourceText(old, NOW)).toBe("Not enough recent information");
  });
});

describe("directionsUrl", () => {
  const dest = { lat: 42.3612, lng: -71.067, name: "Riverside Park Courts" };
  it("opens Apple Maps on iOS", () => {
    expect(directionsUrl("ios", dest)).toBe("maps://?daddr=42.3612,-71.067&q=Riverside%20Park%20Courts");
  });
  it("opens Google Maps navigation on Android, with a geo: fallback", () => {
    expect(directionsUrl("android", dest)).toBe("google.navigation:q=42.3612,-71.067");
    expect(directionsUrl("android-fallback", dest)).toBe("geo:42.3612,-71.067?q=42.3612,-71.067(Riverside%20Park%20Courts)");
    expect(directionsUrl("web", dest)).toBe("https://www.google.com/maps/dir/?api=1&destination=42.3612,-71.067");
  });
});

describe("groupButtonLabel", () => {
  it('says "Join · 6 PM pick-up" for a pick-up Group today, in New York time', () => {
    expect(groupButtonLabel({ title: "Pick-up basketball", startsAt: "2026-11-10T23:00:00.000Z" })).toBe("Join · 6 PM pick-up");
    expect(groupButtonLabel({ title: "Doubles tennis", startsAt: "2026-11-10T23:30:00.000Z" })).toBe("Join · 6:30 PM");
    expect(groupButtonLabel(null)).toBe("Start a group");
  });
});

describe("groupButtonLabel with the Player's status", () => {
  const g = { title: "Pick-up basketball", startsAt: "2026-11-10T23:00:00.000Z" };
  it("follows Join / Waitlist / Going / Organizer", () => {
    expect(groupButtonLabel(g, "waitlist")).toBe("Waitlist · 6 PM pick-up");
    expect(groupButtonLabel(g, "going")).toBe("Going ✓ · 6 PM pick-up");
    expect(groupButtonLabel(g, "organizer")).toBe("Organizer · 6 PM pick-up");
    expect(groupButtonLabel(g, "closed")).toBe("Start a group");
  });
});
