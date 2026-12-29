import { describe, expect, it } from "vitest";
import { placePromoted } from "./place-promoted";

const NOW = new Date("2027-01-10T12:00:00Z");

interface Result {
  readonly id: string;
  readonly promotedUntil: string | null;
}

const regular = (count: number): Result[] => Array.from({ length: count }, (_, i) => ({ id: `r${i + 1}`, promotedUntil: null }));
const promoted = (id: string, promotedUntil = "2027-02-01T00:00:00Z"): Result => ({ id, promotedUntil });
const order = (results: ReadonlyArray<Result>): string => placePromoted(results, NOW).map(({ id }) => id).join(" ");

describe("placePromoted", () => {
  it("keeps the order when nobody is promoted", () => {
    expect(order(regular(7))).toBe("r1 r2 r3 r4 r5 r6 r7");
  });

  it("shows the only promoted result first, wherever it was found", () => {
    expect(order([...regular(6), promoted("p1")])).toBe("p1 r1 r2 r3 r4 r5 r6");
  });

  it("shows one promoted result first and one after every 5 regular ones", () => {
    expect(order([promoted("p1"), promoted("p2"), promoted("p3"), ...regular(12)])).toBe(
      "p1 r1 r2 r3 r4 r5 p2 r6 r7 r8 r9 r10 p3 r11 r12",
    );
  });

  it("still shows every promoted result when there are few regular ones", () => {
    expect(order([promoted("p1"), promoted("p2"), ...regular(3)])).toBe("p1 r1 r2 r3 p2");
    expect(order([promoted("p1"), promoted("p2")])).toBe("p1 p2");
  });

  it("treats a result whose promotion has ended as a regular one", () => {
    expect(order([...regular(2), promoted("old", "2027-01-10T11:59:59Z")])).toBe("r1 r2 old");
  });

  it("returns nothing when nothing was found", () => {
    expect(order([])).toBe("");
  });
});
