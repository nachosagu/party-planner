import { describe, expect, it } from "vitest";
import type { VendorType } from "@/lib/vendor-types";
import { groupByType } from "./group-by-type";

const food: VendorType = { id: "food", name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 };
const magician = { id: "proposal-1", name: "Magician" };

describe("groupByType", () => {
  it("puts waiting categories after the approved ones and before untyped items", () => {
    const untyped = { type_id: null, proposal_id: null };
    const waiting = { type_id: null, proposal_id: "proposal-1" };
    const typed = { type_id: "food", proposal_id: null };

    expect(groupByType([untyped, waiting, typed], [food], [magician])).toEqual([
      { type: food, proposal: null, items: [typed] },
      { type: null, proposal: magician, items: [waiting] },
      { type: null, proposal: null, items: [untyped] },
    ]);
  });

  it("uses the approved type once a proposal has one, and none when it was rejected", () => {
    const approved = { type_id: "food", proposal_id: "proposal-1" };
    const rejected = { type_id: null, proposal_id: "proposal-2" };

    expect(groupByType([rejected, approved], [food], [magician])).toEqual([
      { type: food, proposal: null, items: [approved] },
      { type: null, proposal: null, items: [rejected] },
    ]);
  });
});
