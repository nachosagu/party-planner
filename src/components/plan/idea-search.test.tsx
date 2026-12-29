import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ItemCategory } from "@/lib/database.types";
import { IdeaSearch } from "./idea-search";

type AddItem = (category: ItemCategory, name: string) => Promise<void>;

const noSave = async (): Promise<void> => {};
const search = (text: string): void => {
  fireEvent.change(screen.getByRole("searchbox", { name: "Search ideas" }), { target: { value: text } });
};
const button = (name: string | RegExp): HTMLElement | null => screen.queryByRole("button", { name });

afterEach(cleanup);

describe("IdeaSearch", () => {
  it("suggests food, snacks and entertainment before anything is typed", () => {
    render(<IdeaSearch items={[]} hasPlace={false} addItem={noSave} setPlace={noSave} />);

    expect(screen.getByRole("list", { name: "Food" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Snacks" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Entertainment" })).toBeTruthy();
  });

  it("adds an idea found by searching and announces it", async () => {
    const addItem = vi.fn<AddItem>().mockResolvedValue();
    render(<IdeaSearch items={[]} hasPlace={false} addItem={addItem} setPlace={noSave} />);

    search("karaoke");
    expect(button("Add Pizza")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add Karaoke" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Added Karaoke"));
    expect(addItem).toHaveBeenCalledWith("entertainment", "Karaoke");
  });

  it("finds ideas by a related word", () => {
    render(<IdeaSearch items={[]} hasPlace={false} addItem={noSave} setPlace={noSave} />);

    search("music");

    expect(button("Add Karaoke")).toBeTruthy();
  });

  it("shows only the chosen category", () => {
    render(<IdeaSearch items={[]} hasPlace={false} addItem={noSave} setPlace={noSave} />);

    fireEvent.click(screen.getByRole("button", { name: "Snacks" }));

    expect(screen.getByRole("button", { name: "Snacks" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("list").map((list) => list.getAttribute("aria-label"))).toEqual(["Snacks"]);
  });

  it("stops suggesting what is already in the plan", () => {
    render(<IdeaSearch items={[{ category: "food", name: "Pizza" }]} hasPlace={false} addItem={noSave} setPlace={noSave} />);

    search("pizza");

    expect(button(/Pizza/i)).toBeTruthy(); // only the place search
    expect(button("Add Pizza")).toBeNull();
    expect(button("Add “pizza” to Food")).toBeNull();
    expect(screen.getByText("Already in your plan.")).toBeTruthy();
  });

  it("adds something of your own to the category you choose, then clears the search", async () => {
    const addItem = vi.fn<AddItem>().mockResolvedValue();
    render(<IdeaSearch items={[]} hasPlace={false} addItem={addItem} setPlace={noSave} />);

    search("  Fire eater ");
    fireEvent.click(screen.getByRole("button", { name: "Add “Fire eater” to Entertainment" }));

    await waitFor(() => expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe(""));
    expect(addItem).toHaveBeenCalledWith("entertainment", "Fire eater");
  });

  // Next.js hides visited pages with <Activity> instead of unmounting them.
  it("starts fresh when the page is opened again", async () => {
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <IdeaSearch items={[]} hasPlace={false} addItem={noSave} setPlace={noSave} />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    fireEvent.click(screen.getByRole("button", { name: "Entertainment" }));
    search("karaoke");
    fireEvent.click(screen.getByRole("button", { name: "Add Karaoke" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Added Karaoke"));

    rerender(page("hidden"));
    rerender(page("visible"));

    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("");
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("offers places only while the party has none", () => {
    const { rerender } = render(<IdeaSearch items={[]} hasPlace={false} addItem={noSave} setPlace={noSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    expect(screen.getByRole("combobox", { name: "Place" })).toBeTruthy();

    rerender(<IdeaSearch items={[]} hasPlace addItem={noSave} setPlace={noSave} />);

    expect(button("Places")).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Place" })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search ideas" })).toBeTruthy();
  });
});
