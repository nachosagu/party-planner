import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setExpectedGuests } from "@/app/events/actions";
import { renderInEnglish } from "@/test-render";
import { GuestCount } from "./guest-count";

vi.mock("@/app/events/actions", () => ({ setExpectedGuests: vi.fn(async () => undefined) }));

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string): void => {
  fireEvent.change(field(label), { target: { value } });
  fireEvent.blur(field(label));
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("shows how many adults and kids are expected", () => {
  renderInEnglish(<GuestCount eventId="party" guests={{ expected_guests: 50, expected_kids: 10 }} />);

  expect(screen.getByRole("group", { name: "People expected" })).toBeDefined();
  expect([field("Adults").value, field("Kids").value]).toEqual(["40", "10"]);
});

it("saves both when leaving a field, without clearing them", async () => {
  renderInEnglish(<GuestCount eventId="party" guests={{ expected_guests: null, expected_kids: 0 }} />);

  type("Adults", "40");
  type("Kids", "10");

  await waitFor(() => expect(setExpectedGuests).toHaveBeenCalledTimes(2));
  const [id, form] = vi.mocked(setExpectedGuests).mock.calls[1]!;
  expect([id, form.get("adults"), form.get("kids")]).toEqual(["party", "40", "10"]);
  expect([field("Adults").value, field("Kids").value]).toEqual(["40", "10"]);
});

it("tells when they weren't saved", async () => {
  vi.mocked(setExpectedGuests).mockRejectedValueOnce(new Error("offline"));
  renderInEnglish(<GuestCount eventId="party" guests={{ expected_guests: null, expected_kids: 0 }} />);

  type("Adults", "40");

  expect((await screen.findByRole("alert")).textContent).toBe("The number of people wasn’t saved. Try again.");
});
