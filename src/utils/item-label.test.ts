import { describe, expect, it } from "vitest";
import { partyEn } from "@/i18n/messages/party.en";
import { labelWithVendor } from "./item-label";

describe("labelWithVendor", () => {
  it("names the vendor", () => {
    expect(labelWithVendor("Pizza", "Luigi’s", partyEn)).toBe("Pizza from Luigi’s");
  });

  it("does not repeat a vendor that is the idea itself", () => {
    expect(labelWithVendor("Retiro Hall", "Retiro Hall", partyEn)).toBe("Retiro Hall");
    expect(labelWithVendor("retiro hall", "Retiro Hall", partyEn)).toBe("retiro hall");
  });

  it("leaves a missing vendor out", () => {
    expect(labelWithVendor("Pizza", "", partyEn)).toBe("Pizza");
  });
});
