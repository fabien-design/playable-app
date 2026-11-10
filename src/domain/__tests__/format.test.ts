import { confirmationText, pictogramStateSpoken, pictogramStateText } from "../format";

describe("confirmationText", () => {
  it("says Not confirmed yet without confirmations", () => {
    expect(confirmationText(null, 0)).toBe("Not confirmed yet");
    expect(confirmationText(3, 0)).toBe("Not confirmed yet");
  });

  it("formats days and players", () => {
    expect(confirmationText(3, 4)).toBe("Confirmed 3 days ago by 4 players");
    expect(confirmationText(1, 1)).toBe("Confirmed yesterday by 1 player");
    expect(confirmationText(0, 2)).toBe("Confirmed today by 2 players");
  });
});

describe("pictogramStateText", () => {
  it("labels every state, and an unconfirmed Yes as estimated", () => {
    expect(pictogramStateText("yes")).toBe("Yes");
    expect(pictogramStateText("yes", { estimated: true })).toBe("Yes (estimated)");
    expect(pictogramStateText("partial")).toBe("Partial");
    expect(pictogramStateText("no")).toBe("No");
    expect(pictogramStateText("unverified")).toBe("Unverified");
    expect(pictogramStateText("unverified", { estimated: true })).toBe("Unverified");
  });
});

describe("pictogramStateSpoken", () => {
  it('reads Unverified as "Not verified"', () => {
    expect(pictogramStateSpoken("unverified")).toBe("Not verified");
    expect(pictogramStateSpoken("yes", { estimated: true })).toBe("Yes (estimated)");
    expect(pictogramStateSpoken("partial")).toBe("Partial");
  });
});
