import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addFromCategory } from "@/app/events/actions";
import type { VendorType } from "@/lib/vendor-types";
import { renderInEnglish } from "@/test-render";
import { OwnIdeaButtons } from "./own-idea-buttons";

vi.mock("@/app/events/actions", () => ({ addFromCategory: vi.fn() }));

const food: VendorType = { id: "food", name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 };
const custom = (n: number): VendorType => ({ id: `c${n}`, name: { es: `Propia ${n}`, en: `Custom ${n}` }, isBasic: false, isPlace: false, vendors: 9 - n });
const TYPES = [custom(1), food, custom(2), custom(3), custom(4)];

const addToType = vi.fn<(typeId: string) => Promise<void>>();
const onAdded = vi.fn<(name: string) => void>();

function setup(props: { readonly pending?: ReadonlyArray<string>; readonly onlyTypeId?: string | null } = {}): void {
  renderInEnglish(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OwnIdeaButtons
        eventId="party" name="Karaoke" types={TYPES} pending={[]} onlyTypeId={null} addToType={addToType} onAdded={onAdded}
        {...props}
      />
    </QueryClientProvider>,
  );
}
const button = (name: string): HTMLElement => screen.getByRole("button", { name });
const labels = (): ReadonlyArray<string | null> => screen.getAllByRole("button").map((control) => control.textContent);
const sent = (): Record<string, unknown> =>
  Object.fromEntries(vi.mocked(addFromCategory).mock.calls[0]?.[1] ?? new FormData());
const openForm = (): void => {
  fireEvent.click(button("Add “Karaoke” to another category…"));
};
const choose = async (text: string, option: string): Promise<void> => {
  fireEvent.change(screen.getByRole("combobox", { name: "Category" }), { target: { value: text } });
  fireEvent.click(await screen.findByRole("option", { name: option }));
};

beforeEach(() => {
  addToType.mockReset().mockResolvedValue();
  onAdded.mockReset();
  vi.mocked(addFromCategory).mockReset().mockResolvedValue("added");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ types: TYPES })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("OwnIdeaButtons", () => {
  it("offers at most four custom categories, the waiting ones first", () => {
    setup({ pending: ["Magician"] });

    expect(labels()).toEqual([
      "Add “Karaoke” to Food",
      "Add “Karaoke” to Magician",
      "Add “Karaoke” to Custom 1",
      "Add “Karaoke” to Custom 2",
      "Add “Karaoke” to Custom 3",
      "Add “Karaoke” to another category…",
    ]);
  });

  it("offers only the type being looked at", () => {
    setup({ pending: ["Magician"], onlyTypeId: "c2" });

    expect(labels()).toEqual(["Add “Karaoke” to Custom 2"]);
  });

  it("adds to an approved category with one tap", async () => {
    setup();

    fireEvent.click(button("Add “Karaoke” to Custom 1"));

    await waitFor(() => expect(addToType).toHaveBeenCalledWith("c1"));
  });

  it("adds to a waiting category with one tap", async () => {
    setup({ pending: ["Magician"] });

    fireEvent.click(button("Add “Karaoke” to Magician"));

    await waitFor(() => expect(onAdded).toHaveBeenCalledWith("Karaoke"));
    expect(vi.mocked(addFromCategory).mock.calls[0]?.[0]).toBe("party");
    expect(sent()).toEqual({ name: "Karaoke", proposed_type: "Magician" });
  });

  it("proposes a new category and says that a moderator will review it", async () => {
    setup();
    openForm();
    await choose("Magician", "Propose “Magician”");
    expect(screen.getByText(/A moderator will review “Magician”/)).toBeTruthy();

    fireEvent.click(button("Add to category"));

    await waitFor(() => expect(onAdded).toHaveBeenCalledWith("Karaoke"));
    expect(sent()).toEqual({ name: "Karaoke", type_id: "", proposed_type: "Magician" });
  });

  it("asks for a category before saving", async () => {
    setup();
    openForm();

    fireEvent.click(button("Add to category"));

    expect((await screen.findByRole("alert")).textContent).toBe("Choose a category from the list, or propose yours.");
    expect(addFromCategory).not.toHaveBeenCalled();
  });

  it.each([
    ["is already there", () => Promise.resolve("repeated" as const), "That idea is already in this category."],
    ["can't be saved", () => Promise.reject(new Error("offline")), "The idea wasn’t saved. Try again."],
  ])("keeps the chosen category when the idea %s", async (_, result, message) => {
    vi.mocked(addFromCategory).mockImplementation(result);
    setup();
    openForm();
    await choose("custom 4", "Custom 4");

    fireEvent.click(button("Add to category"));

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveProperty("value", "Custom 4");
    expect(onAdded).not.toHaveBeenCalled();
  });

  it("goes back to the buttons when cancelled", () => {
    setup();
    openForm();

    fireEvent.click(button("Cancel"));

    expect(screen.queryByRole("combobox", { name: "Category" })).toBeNull();
    expect(button("Add “Karaoke” to another category…")).toBeTruthy();
  });
});
