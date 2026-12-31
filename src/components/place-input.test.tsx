import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import { PlaceInput } from "./place-input";

const suggestions = [
  { id: "hall", text: "Retiro Hall, Madrid", main: "Retiro Hall", secondary: "Madrid, Spain", named: true },
  { id: "street", text: "Calle Mayor 5, Madrid", main: "Calle Mayor 5", secondary: "Madrid", named: false },
];
const api = vi.fn<typeof fetch>();

const placeField = (): HTMLInputElement => screen.getByRole("combobox", { name: "Place" });

/** What the form would send. */
function submitted(): Record<string, FormDataEntryValue> {
  return Object.fromEntries(new FormData(screen.getByRole<HTMLFormElement>("form")));
}

const form = (input: ReactElement): ReactElement => <form aria-label="Party">{input}</form>;

async function choose(name: RegExp): Promise<void> {
  fireEvent.change(placeField(), { target: { value: "Madrid" } });
  fireEvent.click(await screen.findByRole("option", { name }));
}

function respond(details: () => Response): void {
  api.mockImplementation(async (url) => (String(url).includes("id=") ? details() : Response.json({ suggestions })));
}

beforeEach(() => {
  api.mockReset();
  respond(() => Response.json({ address: "Plaza 7, Madrid", city: "Madrid" }));
  vi.stubGlobal("fetch", api);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PlaceInput", () => {
  it("submits the name, address and city of a venue", async () => {
    renderInEnglish(form(<PlaceInput />));

    await choose(/Retiro Hall/);
    await waitFor(() => expect(placeField().value).toBe("Retiro Hall, Plaza 7, Madrid"));

    expect(submitted()).toEqual({
      location: "Retiro Hall, Plaza 7, Madrid",
      location_place_id: "hall",
      venue_name: "Retiro Hall",
      venue_address: "Plaza 7, Madrid",
      venue_city: "Madrid",
    });
  });

  it("submits only the location of an address", async () => {
    renderInEnglish(form(<PlaceInput />));

    await choose(/Calle Mayor 5/);
    await waitFor(() => expect(placeField().value).toBe("Plaza 7, Madrid"));

    expect(submitted()).toMatchObject({ location_place_id: "street", venue_name: "", venue_address: "", venue_city: "" });
  });

  it("submits what the suggestion says when its details can't be loaded", async () => {
    respond(() => new Response(null, { status: 502 }));
    renderInEnglish(form(<PlaceInput />));

    await choose(/Retiro Hall/);

    expect(submitted()).toMatchObject({ location: "Retiro Hall, Madrid", venue_name: "Retiro Hall", venue_city: "Madrid, Spain" });
  });

  it("forgets the venue when its text is edited", async () => {
    renderInEnglish(form(<PlaceInput />));
    await choose(/Retiro Hall/);
    await waitFor(() => expect(placeField().value).toContain("Plaza 7"));

    fireEvent.change(placeField(), { target: { value: "My" } });

    expect(submitted()).toEqual({ location: "My", location_place_id: "", venue_name: "", venue_address: "", venue_city: "" });
  });

  it("never asks for a price", async () => {
    renderInEnglish(form(<PlaceInput />));

    await choose(/Retiro Hall/);

    expect(screen.queryByRole("spinbutton")).toBeNull();
  });

  it("still accepts a typed place when the search fails", async () => {
    api.mockImplementation(async () => new Response(null, { status: 502 }));
    renderInEnglish(form(<PlaceInput />));

    fireEvent.change(placeField(), { target: { value: "My house" } });

    expect(await screen.findByText(/You can still type the place/)).toBeTruthy();
    expect(submitted()).toMatchObject({ location: "My house", location_place_id: "" });
  });
});
