import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/events/agreed-item-actions";
import type { AgreedItemRow } from "@/lib/database.types";
import { renderInEnglish } from "@/test-render";
import { readAgreedItem } from "@/utils/agreed-items";
import { AgreedItems } from "./agreed-items";

vi.mock("@/app/events/agreed-item-actions", () => ({
  addAgreedItem: vi.fn(async () => undefined),
  editAgreedItem: vi.fn(async () => undefined),
  removeAgreedItem: vi.fn(async () => undefined),
}));

const tables: AgreedItemRow = {
  id: "agreed-0", event_id: "party", item_id: "catering", description: "Table rental", price: 800, deposit: 500, created_at: "",
};

function setup(agreed: ReadonlyArray<AgreedItemRow> = []): void {
  renderInEnglish(
    <QueryClientProvider client={new QueryClient()}>
      <AgreedItems item={{ id: "catering", eventId: "party", label: "Catering" }} currency="MXN" agreed={agreed} />
    </QueryClientProvider>,
  );
}

// The section starts folded, which jsdom reports as hidden.
const button = (name: string): HTMLElement => screen.getByRole("button", { name, hidden: true });
const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("AgreedItems", () => {
  it("adds any description with its price, and closes the form", async () => {
    setup();

    fireEvent.click(button("Add item"));
    type("Description", "Tacos for 50");
    type("Price (MXN)", "4000");
    fireEvent.click(button("Save item"));

    await waitFor(() => expect(actions.addAgreedItem).toHaveBeenCalledOnce());
    const [eventId, itemId, form] = vi.mocked(actions.addAgreedItem).mock.calls[0]!;
    expect([eventId, itemId]).toEqual(["party", "catering"]);
    expect(readAgreedItem(form)).toEqual({ description: "Tacos for 50", price: 4000, deposit: 0 });
    await waitFor(() => expect(screen.queryByLabelText("Description")).toBeNull());
  });

  it("asks for the deposit only when there is one, and requires it", () => {
    setup();
    fireEvent.click(button("Add item"));
    type("Description", "Tables");
    type("Price (MXN)", "800");
    expect(screen.queryByLabelText("Security deposit (MXN)")).toBeNull();

    fireEvent.click(screen.getByLabelText("Requires a security deposit"));
    fireEvent.submit(screen.getByLabelText("Security deposit (MXN)").closest("form")!);

    expect(screen.getByRole("alert", { hidden: true }).textContent).toBe("Check the description and the amounts.");
    expect(actions.addAgreedItem).not.toHaveBeenCalled();
  });

  it("keeps what was typed when it can't be saved", async () => {
    vi.mocked(actions.addAgreedItem).mockRejectedValueOnce(new Error("offline"));
    setup();
    fireEvent.click(button("Add item"));
    type("Description", "Tacos");
    type("Price (MXN)", "4000");

    fireEvent.click(button("Save item"));

    expect((await screen.findByRole("alert", { hidden: true })).textContent).toBe("The item wasn’t saved. Try again.");
    expect(screen.getByLabelText("Description")).toHaveProperty("value", "Tacos");
    expect(screen.getByLabelText("Price (MXN)")).toHaveProperty("value", "4000");
  });

  it("sums prices and deposits apart", () => {
    setup([tables, { ...tables, id: "agreed-1", description: "Tacos", price: 4000, deposit: 0 }]);

    expect(screen.getByText("$4,800.00 · $500.00 deposit")).toBeDefined();
  });

  it("adds an item whose price isn't known yet", async () => {
    setup();
    fireEvent.click(button("Add item"));
    type("Description", "Dessert table");

    fireEvent.click(button("Save item"));

    await waitFor(() => expect(actions.addAgreedItem).toHaveBeenCalledOnce());
    const form = vi.mocked(actions.addAgreedItem).mock.calls[0]![2];
    expect(readAgreedItem(form)).toEqual({ description: "Dessert table", price: null, deposit: 0 });
  });

  it("tells a missing price from a free item", () => {
    setup([
      { ...tables, deposit: 0 },
      { ...tables, id: "agreed-1", description: "Tacos", price: null, deposit: 0 },
      { ...tables, id: "agreed-2", description: "Candles", price: 0, deposit: 0 },
    ]);

    const rows = screen.getAllByRole("listitem", { hidden: true }).map((row) => row.textContent);
    expect(rows[1]).toContain("No price yet");
    expect(rows[2]).toContain("$0.00");
    expect(screen.getByText("$800.00 · 1 without a price")).toBeDefined();
  });

  it("edits an item and takes its deposit away", async () => {
    setup([tables]);

    fireEvent.click(button("Edit Table rental"));
    expect(screen.getByLabelText("Security deposit (MXN)")).toHaveProperty("value", "500");
    type("Price (MXN)", "900");
    fireEvent.click(screen.getByLabelText("Requires a security deposit"));
    fireEvent.click(button("Save item"));

    await waitFor(() => expect(actions.editAgreedItem).toHaveBeenCalledOnce());
    const [id, form] = vi.mocked(actions.editAgreedItem).mock.calls[0]!;
    expect(id).toBe("agreed-0");
    expect(readAgreedItem(form)).toEqual({ description: "Table rental", price: 900, deposit: 0 });
    await waitFor(() => expect(screen.queryByLabelText("Description")).toBeNull());
  });
});
