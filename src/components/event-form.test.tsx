import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import type { EventRow } from "@/lib/database.types";
import { EventForm } from "./event-form";

const save = async (): Promise<void> => {};

const party: EventRow = {
  id: "11111111-1111-4111-8111-111111111111",
  owner_id: "22222222-2222-4222-8222-222222222222",
  title: "Birthday",
  description: "",
  location: "",
  location_place_id: "",
  location_is_venue: false,
  starts_at: "2027-03-05T21:15:00",
  currency: "EUR",
  budget: 0,
  rsvp_token: "33333333-3333-4333-8333-333333333333",
  collaborator_token: "44444444-4444-4444-8444-444444444444",
  created_at: "2026-12-01T10:00:00Z",
  step: "ideas",
  place_price: null,
  expected_guests: null,
  expected_kids: 0,
};

const dateField = (): HTMLInputElement => screen.getByLabelText("Date and time");

// Only the clock is faked, in the local time zone, as on the user's device.
const setClock = (hours: number, minutes: number, seconds = 0): void => {
  vi.setSystemTime(new Date(2026, 11, 28, hours, minutes, seconds));
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("EventForm date and time", () => {
  it.each([
    { name: "rounds up to half past", clock: [14, 10, 0], expected: "2026-12-28T14:30" },
    { name: "rounds up to the next hour", clock: [14, 40, 0], expected: "2026-12-28T15:00" },
    { name: "moves on when it is exactly half past", clock: [14, 30, 0], expected: "2026-12-28T15:00" },
    { name: "moves on when it is exactly on the hour", clock: [14, 0, 0], expected: "2026-12-28T14:30" },
    { name: "ignores seconds", clock: [14, 29, 59], expected: "2026-12-28T14:30" },
    { name: "pads single digits", clock: [8, 45, 0], expected: "2026-12-28T09:00" },
    { name: "rolls over to tomorrow just before midnight", clock: [23, 45, 0], expected: "2026-12-29T00:00" },
  ])("$name for a new party", ({ clock: [hours = 0, minutes = 0, seconds = 0], expected }) => {
    setClock(hours, minutes, seconds);

    renderInEnglish(<EventForm action={save} />);

    expect(dateField().value).toBe(expected);
  });

  it("keeps the saved date when editing a party", () => {
    setClock(14, 10);

    renderInEnglish(<EventForm action={save} event={party} />);

    expect(dateField().value).toBe("2027-03-05T21:15");
  });

  // Next.js hides visited pages with <Activity> instead of unmounting them.
  it("updates an untouched default when the page is opened again", () => {
    setClock(14, 10);
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <EventForm action={save} />
      </Activity>
    );
    const { rerender } = renderInEnglish(page("visible"));

    rerender(page("hidden"));
    setClock(16, 50);
    rerender(page("visible"));

    expect(dateField().value).toBe("2026-12-28T17:00");
  });

  it("keeps a date the user chose when the page is opened again", () => {
    setClock(14, 10);
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <EventForm action={save} />
      </Activity>
    );
    const { rerender } = renderInEnglish(page("visible"));
    fireEvent.change(dateField(), { target: { value: "2027-01-30T20:00" } });

    rerender(page("hidden"));
    setClock(16, 50);
    rerender(page("visible"));

    expect(dateField().value).toBe("2027-01-30T20:00");
  });
});

describe("EventForm fields", () => {
  it("asks only for a name and a date for a new party", () => {
    renderInEnglish(<EventForm action={save} />);

    expect(screen.getByLabelText("Party name")).toBeTruthy();
    expect(dateField()).toBeTruthy();
    expect(screen.queryByLabelText("Budget")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByLabelText("Details for guests")).toBeNull();
  });

  it("shows a currency that was set elsewhere on the page", () => {
    const { rerender } = renderInEnglish(<EventForm action={save} event={party} />);

    rerender(<EventForm action={save} event={{ ...party, currency: "GBP" }} />);

    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Currency" }).value).toBe("GBP");
  });
});

describe("EventForm place", () => {
  it("shows a place that was set elsewhere on the page", () => {
    const { rerender } = renderInEnglish(<EventForm action={save} event={party} />);

    rerender(<EventForm action={save} event={{ ...party, location: "Retiro Park" }} />);

    expect(screen.getByRole<HTMLInputElement>("combobox", { name: "Place" }).value).toBe("Retiro Park");
  });

  const confirm = vi.fn<typeof window.confirm>();
  const saved = vi.fn<(form: FormData) => Promise<void>>(async () => {});
  const withVenue = { ...party, location: "Retiro Hall", location_place_id: "hall" };
  const submit = async (field: string, value: string): Promise<void> => {
    renderInEnglish(<EventForm action={saved} event={withVenue} placeWarning="Change the place?" />);
    fireEvent.change(screen.getByLabelText(field), { target: { value } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
  };
  beforeEach(() => {
    confirm.mockReset();
    saved.mockClear();
    vi.stubGlobal("confirm", confirm);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("does not change the place until the user confirms what would be lost", async () => {
    confirm.mockReturnValue(false);

    await submit("Place", "My house");

    expect(confirm).toHaveBeenCalledExactlyOnceWith("Change the place?");
    expect(saved).not.toHaveBeenCalled();
  });

  it("saves the new place once confirmed", async () => {
    confirm.mockReturnValue(true);

    await submit("Place", "My house");

    expect(saved.mock.calls[0]?.[0].get("location")).toBe("My house");
  });

  it("does not ask when the place stays the same", async () => {
    await submit("Party name", "Big birthday");

    expect(confirm).not.toHaveBeenCalled();
    expect(saved).toHaveBeenCalledOnce();
  });
});
