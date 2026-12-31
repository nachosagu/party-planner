import { describe, expect, it } from "vitest";
import { placeCity } from "./place-city";

const part = (longText: string, ...types: string[]) => ({ longText, types });

describe("placeCity", () => {
  it("is the locality", () => {
    expect(placeCity([part("Centro", "sublocality"), part("Madrid", "locality", "political"), part("España", "country")])).toBe("Madrid");
  });

  it("falls back to the closest larger area", () => {
    expect(placeCity([part("España", "country"), part("Jalisco", "administrative_area_level_1")])).toBe("Jalisco");
    expect(placeCity([part("Kent", "administrative_area_level_2"), part("Hythe", "postal_town")])).toBe("Hythe");
  });

  it("is empty when Google says nothing useful", () => {
    expect(placeCity([part("28013", "postal_code"), {}])).toBe("");
    expect(placeCity(undefined)).toBe("");
  });
});
