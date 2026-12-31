import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import { VendorForm } from "./vendor-form";

type Save = (form: FormData) => Promise<void>;

const FOOD = "f0000000-0000-4000-8000-000000000001";
const PHOTOS = "99999999-9999-4999-8999-999999999999";
const VENDOR_TYPES = [
  { id: PHOTOS, name: { es: "Fotógrafo", en: "Photographer" }, isBasic: false, isPlace: false, vendors: 9 },
  { id: FOOD, name: { es: "Comida", en: "Food" }, isBasic: true, isPlace: false, vendors: 5 },
];

const fetchTypes = vi.fn<typeof fetch>();

function setup(): { readonly save: ReturnType<typeof vi.fn<Save>>; readonly sent: () => FormData } {
  const save = vi.fn<Save>().mockResolvedValue();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  renderInEnglish(
    <QueryClientProvider client={client}>
      <VendorForm action={save} />
    </QueryClientProvider>,
  );
  return { save, sent: () => save.mock.calls[0]?.[0] ?? new FormData() };
}

const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const typeField = (): HTMLElement => screen.getByRole("combobox", { name: "Type" });
const typeType = (value: string): void => {
  fireEvent.focus(typeField());
  fireEvent.change(typeField(), { target: { value } });
};
const options = (): ReadonlyArray<string | null> => screen.queryAllByRole("option", { name: /./ })
  .filter((option) => option.closest("[role=listbox]"))
  .map((option) => option.textContent);
const submit = (): void => {
  fireEvent.click(screen.getByRole("button", { name: "Add vendor" }));
};
const fillTheRest = (): void => {
  type("Vendor name", "Luigi’s");
  type("City", "Madrid");
  type("What do they offer?", "Pizza");
};

beforeEach(() => {
  fetchTypes.mockReset().mockImplementation(async () => Response.json({ types: VENDOR_TYPES }));
  vi.stubGlobal("fetch", fetchTypes);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("VendorForm", () => {
  it("adds a vendor someone recommends, with what it offers", async () => {
    const { save, sent } = setup();
    fillTheRest();
    type("Phone (optional)", "+34 600 111 222");
    type("Email (optional)", "hola@luigi.example");
    type("Price of each one (optional)", "80");
    typeType("foo");
    fireEvent.click(await screen.findByRole("option", { name: "Food" }));

    submit();

    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(Object.fromEntries(sent())).toMatchObject({
      name: "Luigi’s",
      city: "Madrid",
      phone: "+34 600 111 222",
      email: "hola@luigi.example",
      offer: "Pizza",
      type_id: FOOD,
      pricing_kind: "item",
      price: "80",
      currency: "MXN",
    });
    expect(sent().get("proposed_type") || null).toBeNull();
    expect(sent().has("is_store")).toBe(false);
  });

  it("tells a store owner's own business apart", async () => {
    const { save, sent } = setup();
    fillTheRest();
    typeType("foo");
    fireEvent.click(await screen.findByRole("option", { name: "Food" }));

    fireEvent.click(screen.getByRole("checkbox", { name: "This is my business" }));
    submit();

    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(sent().has("is_store")).toBe(true);
  });

  it("requires a name, a city and an offer, but not a price or contact", () => {
    setup();

    const isRequired = (label: string): boolean => screen.getByLabelText<HTMLInputElement>(label).required;

    expect(["Vendor name", "City", "What do they offer?"].map(isRequired)).toEqual([true, true, true]);
    expect(["Phone (optional)", "Email (optional)", "Price of each one (optional)"].map(isRequired)).toEqual([false, false, false]);
  });
});

describe("VendorForm price", () => {
  it("does not save group sizes that overlap", async () => {
    const { save } = setup();
    fillTheRest();
    typeType("foo");
    fireEvent.click(await screen.findByRole("option", { name: "Food" }));
    fireEvent.click(screen.getByRole("radio", { name: "By group size" }));
    type("From (people)", "50");
    type("To (people)", "25");
    type("Price for the group", "400");

    submit();

    expect((await screen.findByRole("alert")).textContent).toContain("Check the prices.");
    expect(save).not.toHaveBeenCalled();
  });
});

describe("VendorForm type", () => {
  it("finds an approved type by its name in either language, ignoring accents and capitals", async () => {
    setup();

    typeType("FOTOGRAFO");

    expect(await screen.findByRole("option", { name: "Photographer" })).toBeTruthy();
    expect(options()).toEqual(["Photographer"]);
  });

  it("offers to propose a type only when none has exactly that name", async () => {
    setup();

    typeType("Photo");
    await screen.findByRole("option", { name: "Photographer" });
    expect(options()).toEqual(["Photographer", "Propose “Photo”"]);
    typeType("photographer");

    expect(options()).toEqual(["Photographer"]);
  });

  it("sends a proposed type and says that a moderator will review it", async () => {
    const { save, sent } = setup();
    fillTheRest();
    typeType(" Balloon artist ");

    fireEvent.click(await screen.findByRole("option", { name: "Propose “Balloon artist”" }));
    expect(screen.getByText("A moderator will review “Balloon artist”. Until then, the vendor has no type.")).toBeTruthy();
    submit();

    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(sent().get("proposed_type")).toBe("Balloon artist");
    expect(sent().get("type_id") || null).toBeNull();
  });

  it("does not save text that was neither chosen nor proposed", async () => {
    const { save } = setup();
    fillTheRest();
    typeType("Phot");
    await screen.findByRole("option", { name: "Photographer" });

    submit();

    expect((await screen.findByRole("alert")).textContent).toBe("Choose a type from the list, or propose yours.");
    expect(save).not.toHaveBeenCalled();
  });

  it("forgets the chosen type when its text is changed", async () => {
    const { save } = setup();
    fillTheRest();
    typeType("foo");
    fireEvent.click(await screen.findByRole("option", { name: "Food" }));

    typeType("Food truck");
    submit();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it("can be chosen with the keyboard, without sending the form", async () => {
    const { save } = setup();
    typeType("photo");
    await screen.findByRole("option", { name: "Photographer" });

    fireEvent.keyDown(typeField(), { key: "ArrowDown" });
    fireEvent.keyDown(typeField(), { key: "Enter" });

    expect((typeField() as HTMLInputElement).value).toBe("Photographer");
    expect(options()).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });

  it("tells when the types are loading", async () => {
    fetchTypes.mockReturnValue(new Promise(() => {}));
    setup();

    typeType("photo");

    expect(await screen.findByText("Loading types…")).toBeTruthy();
  });

  it("can try again after the types could not be loaded", async () => {
    fetchTypes.mockImplementation(async () => Response.json({ error: "Failed" }, { status: 500 }));
    setup();
    typeType("photo");
    await screen.findByText("We couldn’t load the types.");

    fetchTypes.mockImplementation(async () => Response.json({ types: VENDOR_TYPES }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("option", { name: "Photographer" })).toBeTruthy();
  });
});
