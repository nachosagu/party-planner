import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/events/agreed-item-actions";
import type { AgreedItemRow } from "@/lib/database.types";
import { mockDialogs } from "@/test-dialog";
import { renderInEnglish } from "@/test-render";
import { readAgreedItem } from "@/utils/agreed-items";
import { IdeaItems } from "./idea-items";

vi.mock("@/app/events/agreed-item-actions", () => ({
  addAgreedItem: vi.fn(async () => undefined),
  editAgreedItem: vi.fn(async () => undefined),
  removeAgreedItem: vi.fn(async () => undefined),
}));

const tables: AgreedItemRow = {
  id: "tables", event_id: "party", item_id: "catering", description: "Table rental", quantity: 4, price: 200, pricing: null,
  deposit: 500, created_at: "",
};
const dessert: AgreedItemRow = { ...tables, id: "dessert", description: "Dessert", quantity: 1, price: null, deposit: 0 };
const buffet: AgreedItemRow = {
  ...dessert, id: "buffet", description: "Buffet", pricing: { kind: "guest", adult: 120, kid: 60 },
};
const hall: AgreedItemRow = {
  ...dessert, id: "hall", description: "Hall", pricing: { kind: "range", ranges: [{ from: 1, to: 60, price: 900 }] },
};

interface Setup {
  readonly agreed?: ReadonlyArray<AgreedItemRow>;
  readonly guests?: number | null;
  readonly estimate?: number | null;
}

function setup({ agreed = [], guests = 50, estimate = null }: Setup = {}): void {
  renderInEnglish(
    <IdeaItems
      idea={{ id: "catering", eventId: "party", label: "Catering" }}
      currency="MXN"
      guests={{ expected_guests: guests, expected_kids: guests === null ? 0 : 10 }}
      agreed={agreed}
      estimate={estimate}
      actions={<button type="button">Remove Catering</button>}
    />,
  );
}

const open = (): void => {
  fireEvent.click(screen.getByRole("button", { name: "Edit items for Catering" }));
};
const dialog = () => within(screen.getByRole("dialog", { name: "Items for Catering" }));
const click = (name: string): void => {
  fireEvent.click(dialog().getByRole("button", { name }));
};
const type = (label: string, value: string): void => {
  fireEvent.change(dialog().getByLabelText(label), { target: { value } });
};
const row = (name: string): string =>
  screen.getAllByRole("listitem").find((item) => item.textContent?.includes(name))?.textContent ?? "";
const sent = (mock: typeof actions.addAgreedItem) => readAgreedItem(vi.mocked(mock).mock.calls[0]![2]);

beforeEach(() => {
  vi.clearAllMocks();
  mockDialogs();
});
afterEach(cleanup);

describe("the card", () => {
  it("shows the quantity and price of every item, and the total", () => {
    setup({ agreed: [tables, buffet, hall, dessert] });

    expect(row("Table rental")).toContain("4 × $200.00");
    expect(row("Table rental")).toContain("$800.00");
    expect(row("Buffet")).toContain("40 adults × $120.00 + 10 kids × $60.00");
    expect(row("Buffet")).toContain("$5,400.00");
    expect(row("Hall")).toContain("50 guests");
    expect(row("Hall")).toContain("$900.00");
    expect(row("Dessert")).toContain("No price yet");
    expect(screen.getByText("4 items")).toBeDefined();
    expect(screen.getByLabelText("Total for Catering").textContent).toBe("$7,100.00");
    expect(screen.getByText("1 without a price · $500.00 deposit")).toBeDefined();
  });

  it("has nothing to edit but the button that opens it", () => {
    setup({ agreed: [tables] });

    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("asks for the guests, or tells that no price fits them", () => {
    setup({ agreed: [buffet], guests: null });
    expect(row("Buffet")).toContain("Enter how many people you expect");
    cleanup();

    setup({ agreed: [hall], guests: 61 });
    expect(row("Hall")).toContain("No price for 61 people");
  });

  it("shows the estimate while there are no items", () => {
    setup({ estimate: 3000 });

    expect(screen.getByText("No items yet")).toBeDefined();
    expect(screen.getByLabelText("Total for Catering").textContent).toBe("$3,000.00");
  });
});

describe("the modal", () => {
  it("opens on the full form when there are no items, and says what it costs", async () => {
    setup();
    open();

    type("Description", "Buffet");
    fireEvent.click(dialog().getByLabelText("Per guest"));
    type("Price per adult (MXN)", "120");
    type("Price per kid (MXN)", "60");

    expect(dialog().getByRole("status").textContent).toBe("40 adults × $120.00 + 10 kids × $60.00 = $5,400.00");
    expect(dialog().queryByLabelText("Quantity")).toBeNull();
    click("Save item");
    await waitFor(() => expect(actions.addAgreedItem).toHaveBeenCalledOnce());
    expect(vi.mocked(actions.addAgreedItem).mock.calls[0]?.slice(0, 2)).toEqual(["party", "catering"]);
    expect(sent(actions.addAgreedItem)).toEqual({
      description: "Buffet", price: null, quantity: 1, pricing: { kind: "guest", adult: 120, kid: 60 }, deposit: 0,
    });
  });

  it("goes back to the list after saving, ready to add another", async () => {
    setup();
    open();
    type("Description", "Tacos");
    type("Price of each one (MXN)", "100");
    click("One more");

    expect(dialog().getByRole("status").textContent).toBe("2 × $100.00 = $200.00");
    click("Save item");

    await waitFor(() => expect(dialog().queryByLabelText("Description")).toBeNull());
    expect(sent(actions.addAgreedItem)).toMatchObject({ price: 100, quantity: 2 });
    click("Add item");
    expect(dialog().getByLabelText<HTMLInputElement>("Description").value).toBe("");
  });

  it("saves prices by group size", async () => {
    setup();
    open();
    type("Description", "Hall");
    fireEvent.click(dialog().getByLabelText("By group size"));
    type("From (people)", "25");
    type("To (people)", "50");
    type("Price for the group", "400");

    expect(dialog().getByRole("status").textContent).toBe("50 guests = $400.00");
    click("Save item");
    await waitFor(() => expect(actions.addAgreedItem).toHaveBeenCalledOnce());
    expect(sent(actions.addAgreedItem)).toMatchObject({ pricing: { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }] } });
  });

  it("edits an item starting from what was saved", async () => {
    setup({ agreed: [tables, buffet] });
    open();
    click("Edit Buffet");
    expect(dialog().getByLabelText<HTMLInputElement>("Price per adult (MXN)").value).toBe("120");
    expect(dialog().getByRole("button", { name: "Remove Buffet" })).toBeDefined();
    expect(dialog().queryByRole("button", { name: "Remove Catering" })).toBeNull();

    type("Price per kid (MXN)", "");
    expect(dialog().getByRole("status").textContent).toBe("50 guests × $120.00 = $6,000.00");
    click("Save item");

    await waitFor(() => expect(actions.editAgreedItem).toHaveBeenCalledOnce());
    const [id, form] = vi.mocked(actions.editAgreedItem).mock.calls[0]!;
    expect(id).toBe("buffet");
    expect(readAgreedItem(form)).toMatchObject({ pricing: { kind: "guest", adult: 120, kid: null } });
  });

  it("changes a quantity only when it is saved", async () => {
    setup({ agreed: [tables] });
    open();
    click("Edit Table rental");
    type("Quantity", "6");
    click("Cancel");
    expect(actions.editAgreedItem).not.toHaveBeenCalled();

    click("Edit Table rental");
    expect(dialog().getByLabelText<HTMLInputElement>("Quantity").value).toBe("4");
    click("One fewer");
    click("Save item");
    await waitFor(() => expect(actions.editAgreedItem).toHaveBeenCalledOnce());
    expect(readAgreedItem(vi.mocked(actions.editAgreedItem).mock.calls[0]![1])).toMatchObject({ quantity: 3, deposit: 500 });
  });

  it("keeps what was typed when it can't be saved", async () => {
    vi.mocked(actions.addAgreedItem).mockRejectedValueOnce(new Error("offline"));
    setup();
    open();
    type("Description", "Tacos");
    click("Save item");

    expect((await dialog().findByRole("alert")).textContent).toBe("The item wasn’t saved. Try again.");
    expect(dialog().getByLabelText<HTMLInputElement>("Description").value).toBe("Tacos");
  });

  it("refuses group sizes that make no sense", () => {
    setup();
    open();
    type("Description", "Hall");
    fireEvent.click(dialog().getByLabelText("By group size"));
    type("From (people)", "50");
    type("To (people)", "25");
    type("Price for the group", "400");
    click("Save item");

    expect(dialog().getByRole("alert").textContent).toContain("Each group size must end after it starts");
    expect(actions.addAgreedItem).not.toHaveBeenCalled();
  });

  it("closes with Done, and offers to remove the idea", () => {
    setup({ agreed: [tables] });
    open();
    expect(dialog().getByRole("button", { name: "Remove Catering" })).toBeDefined();

    click("Done");

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
