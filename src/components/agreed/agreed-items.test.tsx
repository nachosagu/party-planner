import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AgreedItemRow } from "@/lib/database.types";
import { mockDialogs } from "@/test-dialog";
import { renderInEnglish } from "@/test-render";
import { AgreedItems } from "./agreed-items";

vi.mock("@/app/events/agreed-item-actions", () => ({
  addAgreedItem: vi.fn(), editAgreedItem: vi.fn(), removeAgreedItem: vi.fn(),
}));

const tacos: AgreedItemRow = {
  id: "tacos", event_id: "party", item_id: "catering", description: "Tacos", quantity: 40, price: 100, pricing: null, deposit: 0,
  created_at: "",
};

function setup(agreed: ReadonlyArray<AgreedItemRow>): void {
  renderInEnglish(
    <AgreedItems
      idea={{ id: "catering", eventId: "party", label: "Catering" }}
      currency="MXN"
      guests={{ expected_guests: null, expected_kids: 0 }}
      agreed={agreed}
    />,
  );
}

beforeEach(mockDialogs);
afterEach(cleanup);

it("lists the items with their total, and opens the modal to change them", () => {
  setup([tacos]);
  expect(screen.getByRole("listitem").textContent).toContain("40 × $100.00");
  expect(screen.getByLabelText("Total for Catering").textContent).toBe("$4,000.00");

  fireEvent.click(screen.getByRole("button", { name: "Edit items for Catering" }));

  expect(screen.getByRole("button", { name: "Edit Tacos" })).toBeDefined();
});

it("leaves the total to the price next to it while there are no items", () => {
  setup([]);

  expect(screen.queryByLabelText("Total for Catering")).toBeNull();
  expect(screen.getByRole("button", { name: "Edit items for Catering" })).toBeDefined();
});
