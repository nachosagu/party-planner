import { describe, expect, it } from "vitest";
import type { VendorType } from "@/lib/vendor-types";
import { matchCustomTypes } from "./match-types";

const florist: VendorType = { id: "florist", name: { es: "Floristería", en: "Florist" }, isBasic: false, isPlace: false, vendors: 2 };
const food: VendorType = { id: "food", name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 };

describe("matchCustomTypes", () => {
  it("lists what people created and leaves out the basic types", () => {
    expect(matchCustomTypes([food, florist], ["Magician"], "")).toEqual({
      types: [florist], pending: ["Magician"], proposal: null,
    });
  });

  it("offers a basic type instead of proposing it again", () => {
    expect(matchCustomTypes([food, florist], [], " cómida ")).toEqual({ types: [food], pending: [], proposal: null });
  });

  it("offers a waiting category instead of proposing it again", () => {
    expect(matchCustomTypes([food, florist], ["Mágico"], "MAGICO")).toEqual({ types: [], pending: ["Mágico"], proposal: null });
  });

  it("proposes any other name", () => {
    expect(matchCustomTypes([food, florist], ["Magician"], "  Photo   booth ")).toEqual({
      types: [], pending: [], proposal: "Photo booth",
    });
  });
});
