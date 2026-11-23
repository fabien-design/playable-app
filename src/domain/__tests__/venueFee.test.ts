import { accessPills, venueSubtitle } from "../venueText";
import { applyPriceFilter, defaultFee, feeIcon, feeLabel, PRICE_OPTIONS, priceFilterCount, type VenueFee } from "../venueFee";

describe("defaultFee", () => {
  it("maps each Access type to a default fee", () => {
    expect(defaultFee("public")).toBe("free");
    expect(defaultFee("members")).toBe("paid");
    expect(defaultFee("booking")).toBe("unknown");
  });
});

describe("feeLabel and feeIcon", () => {
  it("gives a text label and an icon for each fee", () => {
    expect(feeLabel("free")).toBe("Free");
    expect(feeLabel("paid")).toBe("Paid");
    expect(feeLabel("unknown")).toBe("Fee not known");
    expect(feeIcon("free")).toBe("currency-usd-off");
    expect(feeIcon("paid")).toBe("currency-usd");
    expect(feeIcon("unknown")).toBe("help-circle-outline");
  });
});

describe("price filter", () => {
  const venues: { id: string; fee: VenueFee }[] = [
    { id: "a", fee: "paid" },
    { id: "b", fee: "free" },
    { id: "c", fee: "unknown" },
    { id: "d", fee: "free" },
  ];

  it("lists the options in order", () => {
    expect(PRICE_OPTIONS).toEqual([
      { value: "any", label: "Any price" },
      { value: "free", label: "Free" },
      { value: "paid", label: "Paid" },
    ]);
  });

  it("any keeps everything in the same order", () => {
    expect(applyPriceFilter(venues, "any").map((v) => v.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("free keeps only free Venues, unknown excluded", () => {
    expect(applyPriceFilter(venues, "free").map((v) => v.id)).toEqual(["b", "d"]);
  });

  it("paid keeps only paid Venues", () => {
    expect(applyPriceFilter(venues, "paid").map((v) => v.id)).toEqual(["a"]);
  });

  it("does not mutate the input", () => {
    const copy = venues.map((v) => ({ ...v }));
    applyPriceFilter(venues, "free");
    expect(venues).toEqual(copy);
  });

  it("counts active filters", () => {
    expect(priceFilterCount("any")).toBe(0);
    expect(priceFilterCount("free")).toBe(1);
    expect(priceFilterCount("paid")).toBe(1);
  });
});

describe("venueText with fee", () => {
  it("accessPills no longer says Free", () => {
    expect(accessPills("public")).toEqual(["Public"]);
    expect(accessPills("booking")).toEqual(["Booking required"]);
    expect(accessPills("members")).toEqual(["Members only"]);
  });

  it("venueSubtitle shows the fee", () => {
    const base = { sports: ["basketball"] as const, sportFact: null };
    expect(venueSubtitle({ ...base, accessType: "public", fee: "free" }, 0.4)).toContain("Free");
    const paid = venueSubtitle({ ...base, accessType: "public", fee: "paid" }, 0.4);
    expect(paid).toContain("Paid");
    expect(paid).not.toContain("Free");
    const unknown = venueSubtitle({ ...base, accessType: "booking", fee: "unknown" }, 0.4);
    expect(unknown).toContain("Booking");
    expect(unknown).not.toContain("Free");
  });
});
