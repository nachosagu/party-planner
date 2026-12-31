import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VendorType } from "@/lib/vendor-types";
import type { VendorIdea } from "@/lib/vendors";
import { renderInEnglish } from "@/test-render";
import { IdeaSearch } from "./idea-search";

vi.mock("@/app/events/actions", () => ({ addFromCategory: vi.fn() }));

const types: ReadonlyArray<VendorType> = [
  { id: "place", name: { es: "Lugar", en: "Place" }, isBasic: false, isPlace: true, vendors: 20 },
  { id: "food", name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 },
];
const venue: VendorIdea = {
  offerId: "offer", vendorId: "hall", vendorName: "Retiro Hall", typeId: "place", name: "Retiro Hall", city: "Madrid",
  currency: "EUR", priceFrom: null, pricing: null, source: "community", promotedUntil: null, recommendations: 0,
};
const nothing = async (): Promise<void> => {};

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) =>
    Response.json(url.startsWith("/api/vendor-types") ? { types } : { ideas: [venue] }),
  );
  renderInEnglish(
    <IdeaSearch
      eventId="party" items={[]} pending={[]} party={{ currency: "EUR", expected_guests: null }} hasPlace={false}
      addItem={nothing} setPlace={nothing}
    />,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("IdeaSearch venues", () => {
  it("has a single way to look for places", async () => {
    expect(await screen.findByRole("button", { name: "Food" })).toBeTruthy();

    expect(screen.getByRole("button", { name: "Places" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Place" })).toBeNull();
  });

  it("does not repeat a vendor that is the idea itself", async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Add Retiro Hall" }));

    expect(await screen.findByText("Added Retiro Hall")).toBeTruthy();
    expect(screen.getAllByText("Retiro Hall")).toHaveLength(1);
  });
});
