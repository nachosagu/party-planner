import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Activity, type ComponentProps, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addFromCategory } from "@/app/events/actions";
import { LanguageProvider } from "@/i18n/client";
import type { Pricing } from "@/utils/pricing";
import { IdeaSearch } from "./idea-search";

vi.mock("@/app/events/actions", () => ({ addFromCategory: vi.fn() }));

const LUIGI = "11111111-1111-4111-8111-111111111111";
const MARIO = "22222222-2222-4222-8222-222222222222";
const STAR = "33333333-3333-4333-8333-333333333333";

const [FOOD, SNACKS, FUN] = [1, 2, 3].map((n) => `f0000000-0000-4000-8000-00000000000${n}`) as [string, string, string];

const offer = (vendorId: string, vendorName: string, typeId: string, name: string) => ({
  offerId: vendorId.replace(/^./, "a"),
  vendorId,
  vendorName,
  typeId,
  name,
  city: "Madrid",
  currency: "EUR",
  priceFrom: null as number | null,
  pricing: null as Pricing | null,
  source: "community",
  promotedUntil: null as string | null,
  recommendations: 0,
});

const pizza = { ...offer(LUIGI, "Luigi’s", FOOD, "Pizza"), priceFrom: 80, recommendations: 3 };
const otherPizza = { ...offer(MARIO, "Mario’s", FOOD, "Pizza"), source: "store", recommendations: 1 };
const karaoke = { ...offer(STAR, "Star Sound", FUN, "Karaoke"), promotedUntil: "2999-01-01T00:00:00Z" };

const PHOTOS = "99999999-9999-4999-8999-999999999999";
/** Approved types, the most used first. */
const VENDOR_TYPES = [
  { id: PHOTOS, name: { es: "Fotógrafo", en: "Photographer" }, isBasic: false, isPlace: false, vendors: 9 },
  { id: FOOD, name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 },
  { id: SNACKS, name: { es: "Aperitivos", en: "Snacks" }, isBasic: true, isPlace: false, vendors: 2 },
  { id: FUN, name: { es: "Entretenimiento", en: "Entertainment" }, isBasic: true, isPlace: false, vendors: 1 },
];

const fetchVendors = vi.fn<typeof fetch>();
const respond = (ideas: ReadonlyArray<unknown>): void => {
  fetchVendors.mockImplementation(async (input) =>
    Response.json(String(input).startsWith("/api/vendor-types") ? { types: VENDOR_TYPES } : { ideas }),
  );
};
/** The search parameters of the last request to the vendor catalogue. */
const lastSearch = (): URLSearchParams => {
  const urls = fetchVendors.mock.calls.map(([input]) => new URL(String(input), "http://localhost"));
  return urls.findLast(({ pathname }) => pathname === "/api/vendors")?.searchParams ?? new URLSearchParams();
};

type Props = ComponentProps<typeof IdeaSearch>;
const noSave = async (): Promise<void> => {};

function ideaSearch(props: Partial<Props> = {}): ReactElement {
  return (
    <IdeaSearch
      eventId="party" items={[]} pending={[]} party={{ currency: "EUR", expected_guests: null }} hasPlace={false}
      addItem={noSave} setPlace={noSave} {...props}
    />
  );
}

function renderWithQueries(ui: ReactElement): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(ui, { wrapper: ({ children }) => (
      <LanguageProvider language="en">
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </LanguageProvider>
    ) });
}

const search = (text: string): void => {
  fireEvent.change(screen.getByRole("searchbox", { name: "Search ideas" }), { target: { value: text } });
};
const button = (name: string | RegExp): HTMLElement | null => screen.queryByRole("button", { name });

beforeEach(() => {
  fetchVendors.mockReset();
  respond([karaoke, pizza, otherPizza]);
  vi.stubGlobal("fetch", fetchVendors);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("IdeaSearch", () => {
  it("suggests only what real vendors offer, in the order received", async () => {
    renderWithQueries(ideaSearch());

    const add = await screen.findAllByRole("button", { name: /^Add .+ from / });

    expect(add.map((control) => control.getAttribute("aria-label"))).toEqual([
      "Add Karaoke from Star Sound",
      "Add Pizza from Luigi’s",
      "Add Pizza from Mario’s",
    ]);
    expect(button("Add Tacos")).toBeNull();
  });

  it("shows who added each vendor, how often it is recommended, and which ones are promoted", async () => {
    renderWithQueries(ideaSearch());

    await screen.findByRole("button", { name: "Add Pizza from Luigi’s" });
    const [star, luigi, mario] = screen.getAllByRole("listitem").map((item) => item.textContent ?? "");

    expect(star).toContain("Promoted");
    expect(luigi).toContain("Community");
    expect(luigi).toContain("3 recommendations");
    expect(luigi).toContain("Madrid");
    expect(luigi).toContain("From €80.00");
    expect(luigi).not.toContain("Promoted");
    expect(mario).toContain("Store");
    expect(mario).toContain("1 recommendation");
  });

  it("shows each kind of price, and what it comes to for the party", async () => {
    respond([
      { ...pizza, pricing: { kind: "person", price: 12 }, priceFrom: null },
      { ...otherPizza, pricing: { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }, { from: 51, to: 100, price: 700 }] } },
      { ...karaoke, pricing: { kind: "item", price: 90 } },
    ]);
    renderWithQueries(ideaSearch({ party: { currency: "EUR", expected_guests: 60 } }));

    await screen.findByRole("button", { name: "Add Pizza from Luigi’s" });
    const [luigi, mario, star] = screen.getAllByRole("listitem").map((item) => item.textContent ?? "");

    expect(luigi).toContain("€12.00 per person");
    expect(luigi).toContain("€720.00 for 60 people");
    expect(mario).toContain("25–50 people: €400.00");
    expect(mario).toContain("€700.00 for 60 people");
    expect(star).toContain("€90.00 each");
    expect(star).not.toContain("for 60 people");
  });

  it("asks the catalogue for the typed text and the chosen type", async () => {
    renderWithQueries(ideaSearch());

    fireEvent.click(await screen.findByRole("button", { name: "Snacks" }));
    search("cheese madrid");

    await waitFor(() => expect(lastSearch().get("q")).toBe("cheese madrid"));
    expect(lastSearch().get("type")).toBe(SNACKS);
    expect(screen.getByRole("button", { name: "Snacks" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("filters by the types that moderators approved", async () => {
    renderWithQueries(ideaSearch());

    fireEvent.click(await screen.findByRole("button", { name: "Photographer" }));

    await waitFor(() => expect(lastSearch().get("type")).toBe(PHOTOS));
    expect(screen.getByRole("button", { name: "Photographer" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("offers the basic types first and then what people created for something of your own", async () => {
    renderWithQueries(ideaSearch({ pending: ["Magician"] }));
    await screen.findByRole("button", { name: "Photographer" });

    search("Tortilla");

    expect(screen.getAllByRole("button", { name: /“Tortilla” to / }).map((control) => control.textContent)).toEqual([
      "Add “Tortilla” to Food",
      "Add “Tortilla” to Snacks",
      "Add “Tortilla” to Entertainment",
      "Add “Tortilla” to Magician",
      "Add “Tortilla” to Photographer",
      "Add “Tortilla” to another category…",
    ]);
  });

  it("adds a vendor's offer and announces it", async () => {
    const addItem = vi.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue();
    renderWithQueries(ideaSearch({ addItem }));

    fireEvent.click(await screen.findByRole("button", { name: "Add Pizza from Luigi’s" }));

    expect(await screen.findByText("Added Pizza from Luigi’s")).toBeTruthy();
    expect(addItem).toHaveBeenCalledWith(FOOD, "Pizza", LUIGI);
  });

  it("stops suggesting what is in the plan, but still offers the same thing from another vendor", async () => {
    const planned = { type_id: FOOD, name: "Pizza", vendor_id: LUIGI };
    renderWithQueries(ideaSearch({ items: [planned] }));

    expect(await screen.findByRole("button", { name: "Add Pizza from Mario’s" })).toBeTruthy();
    expect(button("Add Pizza from Luigi’s")).toBeNull();
  });

  it("says when everything that was found is already in the plan", async () => {
    respond([pizza]);
    renderWithQueries(ideaSearch({ items: [{ type_id: FOOD, name: "Pizza", vendor_id: LUIGI }] }));

    expect(await screen.findByText("Already in your plan.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Ideas" })).toBeNull();
  });

  it("says when no vendor was found and offers to add one", async () => {
    respond([]);
    renderWithQueries(ideaSearch());

    search("fire eater");

    expect(await screen.findByText("No vendors found for “fire eater”.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add a vendor" }).getAttribute("href")).toBe("/vendors/new");
  });

  it("tells when the vendors are loading", async () => {
    fetchVendors.mockReturnValue(new Promise(() => {}));
    renderWithQueries(ideaSearch());

    expect(await screen.findByText("Looking for vendors…")).toBeTruthy();
  });

  it("can try again after the vendors could not be loaded", async () => {
    fetchVendors.mockImplementation(async () => Response.json({ error: "Vendor search failed" }, { status: 500 }));
    renderWithQueries(ideaSearch());
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn’t load the vendors.");

    respond([pizza]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: "Add Pizza from Luigi’s" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("adds something of your own without a vendor, then clears the search", async () => {
    const addItem = vi.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue();
    renderWithQueries(ideaSearch({ addItem }));

    // A vendor's pizza doesn't stop you from making your own.
    search("  Pizza ");
    fireEvent.click(await screen.findByRole("button", { name: "Add “Pizza” to Food" }));

    await waitFor(() => expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe(""));
    expect(addItem).toHaveBeenCalledWith(FOOD, "Pizza", null);
  });

  it("adds something of your own to a new category, then clears the search", async () => {
    vi.mocked(addFromCategory).mockResolvedValue("added");
    renderWithQueries(ideaSearch());
    await screen.findByRole("button", { name: "Photographer" });
    search("Card tricks");
    fireEvent.click(screen.getByRole("button", { name: "Add “Card tricks” to another category…" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Category" }), { target: { value: "Magician" } });
    fireEvent.click(await screen.findByRole("option", { name: "Propose “Magician”" }));

    fireEvent.click(screen.getByRole("button", { name: "Add to category" }));

    expect(await screen.findByText("Added Card tricks")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("");
    expect(screen.queryByRole("combobox", { name: "Category" })).toBeNull();
  });

  it("does not add your own item twice", () => {
    renderWithQueries(ideaSearch({ items: [{ type_id: FOOD, name: "Paella", vendor_id: null }] }));

    search("paella");

    expect(button("Add “paella” to Food")).toBeNull();
    expect(screen.getByText("Already in your plan.")).toBeTruthy();
  });

  // Next.js hides visited pages with <Activity> instead of unmounting them.
  it("starts fresh when the page is opened again", async () => {
    const page = (mode: "visible" | "hidden"): ReactElement => <Activity mode={mode}>{ideaSearch()}</Activity>;
    const { rerender } = renderWithQueries(page("visible"));
    fireEvent.click(await screen.findByRole("button", { name: "Entertainment" }));
    search("karaoke");
    fireEvent.click(await screen.findByRole("button", { name: "Add Karaoke from Star Sound" }));
    await screen.findByText("Added Karaoke from Star Sound");

    rerender(page("hidden"));
    rerender(page("visible"));

    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("");
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("Added Karaoke from Star Sound")).toBeNull();
  });

  it("offers places only while the party has none", () => {
    const { rerender } = renderWithQueries(ideaSearch());
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    expect(screen.getByRole("combobox", { name: "Place" })).toBeTruthy();

    rerender(ideaSearch({ hasPlace: true }));

    expect(button("Places")).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Place" })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search ideas" })).toBeTruthy();
  });
});
