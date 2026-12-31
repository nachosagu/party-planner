import { describe, expect, it } from "vitest";
import type { AgreedItemRow } from "@/lib/database.types";
import { venueLoss } from "./venue-loss";

const rent: AgreedItemRow = {
  id: "rent", event_id: "party", item_id: "hall", description: "Rent", quantity: 1, price: null, pricing: null, deposit: 0, created_at: "",
};

describe("venueLoss", () => {
  it("is nothing for a venue nobody has touched", () => {
    expect(venueLoss({ price: null, agreed: [] }, false)).toBe("nothing");
  });

  it("counts a price, also a free one, and items", () => {
    expect(venueLoss({ price: 0, agreed: [] }, false)).toBe("details");
    expect(venueLoss({ price: null, agreed: [rent] }, false)).toBe("details");
  });

  it("puts payments first", () => {
    expect(venueLoss({ price: 300, agreed: [rent] }, true)).toBe("payments");
  });
});
