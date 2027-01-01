import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupGuests } from "@/app/events/actions";
import { mockDialogs } from "@/test-dialog";
import { renderInEnglish } from "@/test-render";
import { GuestCheckbox } from "./guest-checkbox";
import { GuestSelection, type SelectableGuest } from "./guest-selection";

vi.mock("@/app/events/actions", () => ({ groupGuests: vi.fn() }));

const people = (...names: ReadonlyArray<string>): ReadonlyArray<SelectableGuest> => names.map((name) => ({ id: name.toLowerCase(), name }));

const list = (guests: ReadonlyArray<SelectableGuest>): ReactElement => (
  <GuestSelection eventId="party" guests={guests}>
    {guests.map(({ id, name }) => (
      <GuestCheckbox key={id} id={id} name={name} />
    ))}
  </GuestSelection>
);
const checkbox = (name: string): HTMLInputElement => screen.getByRole<HTMLInputElement>("checkbox", { name: `Select ${name}` });
const select = (...names: ReadonlyArray<string>): void => names.forEach((name) => fireEvent.click(checkbox(name)));
const openDialog = (): HTMLElement => {
  fireEvent.click(screen.getByRole("button", { name: "Group" }));
  return screen.getByRole("dialog", { name: "Group guests" });
};
const save = (name: string): void => {
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Save group" }));
};

beforeEach(() => {
  mockDialogs();
  vi.mocked(groupGuests).mockReset().mockResolvedValue();
});
afterEach(cleanup);

describe("GuestSelection", () => {
  it("offers to group from two guests, and clears the selection", () => {
    renderInEnglish(list(people("Ana", "Luis")));

    select("Ana");
    expect(screen.queryByRole("button", { name: "Group" })).toBeNull();
    select("Luis");
    expect(screen.getByText("2 selected")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    expect(checkbox("Ana").checked).toBe(false);
    expect(screen.queryByText("2 selected")).toBeNull();
  });

  it("saves the selected guests under a name, then starts over", async () => {
    renderInEnglish(list(people("Ana", "Luis", "Marta")));
    select("Ana", "Luis");

    const members = within(openDialog()).getAllByRole("listitem").map(({ textContent }) => textContent);
    save(" The Garcías ");

    expect(await screen.findByText("Group saved: The Garcías")).toBeTruthy();
    expect(members).toEqual(["Ana", "Luis"]);
    expect(groupGuests).toHaveBeenCalledExactlyOnceWith("party", ["ana", "luis"], "The Garcías");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(checkbox("Ana").checked).toBe(false);
  });

  it("keeps the name and the selection when saving fails", async () => {
    vi.mocked(groupGuests).mockRejectedValue(new Error("offline"));
    renderInEnglish(list(people("Ana", "Luis")));
    select("Ana", "Luis");
    openDialog();

    save("Family");

    expect((await screen.findByRole("alert")).textContent).toBe("We couldn’t save the group. Please try again.");
    expect(screen.getByLabelText<HTMLInputElement>("Group name").value).toBe("Family");
    expect(checkbox("Ana").checked).toBe(true);
  });

  it("goes back to the list with the selection when cancelled", async () => {
    renderInEnglish(list(people("Ana", "Luis")));
    select("Ana", "Luis");

    fireEvent.click(within(openDialog()).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("2 selected")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Group" }));
    expect(groupGuests).not.toHaveBeenCalled();
  });

  it("forgets a selected guest who is removed from the party", () => {
    const { rerender } = renderInEnglish(list(people("Ana", "Luis", "Marta")));
    select("Ana", "Luis", "Marta");

    rerender(list(people("Ana", "Luis")));

    expect(screen.getByText("2 selected")).toBeTruthy();
  });

  it("doesn't save more people than an invitation allows", () => {
    const names = Array.from({ length: 21 }, (_, i) => `Guest${i}`);
    renderInEnglish(list(people(...names)));
    select(...names);

    openDialog();

    expect(screen.getByRole("alert").textContent).toContain("at most 20 members");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save group" }).disabled).toBe(true);
  });
});
