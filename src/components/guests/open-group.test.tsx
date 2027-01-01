import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveGuestGroup } from "@/app/events/actions";
import type { Contact } from "@/lib/contacts";
import { mockDialogs } from "@/test-dialog";
import { renderInEnglish } from "@/test-render";
import { OpenGroup } from "./open-group";

vi.mock("@/app/events/actions", () => ({ saveGuestGroup: vi.fn() }));

const contact = (id: string, name: string, kind: Contact["kind"] = "adult"): Contact => ({
  id, name, kind, phone: "", email: "", fromGoogle: false,
});
const ana = contact("a", "Ana");
const leo = contact("l", "Leo", "child");
const marta = contact("m", "Marta");

function open(members: ReadonlyArray<Contact> = [ana, leo], contacts: ReadonlyArray<Contact> = [ana, leo, marta]): HTMLElement {
  renderInEnglish(<OpenGroup eventId="party" group={{ id: "g", name: "The Garcías", members }} contacts={contacts} />);
  fireEvent.click(screen.getByRole("button", { name: /The Garcías/ }));
  return screen.getByRole("dialog", { name: "Edit The Garcías" });
}
const field = (): HTMLElement => screen.getByRole("combobox", { name: "Add people" });
const type = (value: string): boolean => fireEvent.change(field(), { target: { value } });
const members = (): ReadonlyArray<string | null> =>
  within(screen.getByRole("list", { name: "Members" })).queryAllByRole("listitem").map((item) => item.firstChild?.textContent ?? null);
const saveButton = (): HTMLButtonElement => screen.getByRole<HTMLButtonElement>("button", { name: "Save group" });
const remove = (name: string): boolean => fireEvent.click(screen.getByRole("button", { name: `Remove ${name} from the group` }));

beforeEach(() => {
  mockDialogs();
  vi.mocked(saveGuestGroup).mockReset().mockResolvedValue();
});
afterEach(cleanup);

describe("OpenGroup", () => {
  it("shows the name with how many adults and kids there are", () => {
    open();

    expect(screen.getByText("1 adult, 1 kid")).toBeTruthy();
  });

  it("adds a contact and a new kid, removes a member, and saves them together", async () => {
    open();

    type("marta");
    fireEvent.click(screen.getByRole("option", { name: "Marta" }));
    type("Sofi");
    fireEvent.click(screen.getByRole("option", { name: "Create new contact “Sofi”" }));
    fireEvent.change(screen.getByLabelText("Adult or kid"), { target: { value: "child" } });
    remove("Ana");
    expect(members()).toEqual(["Leo", "Marta", "Sofi"]);
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: " Garcías " } });
    expect(saveGuestGroup).not.toHaveBeenCalled();
    fireEvent.click(saveButton());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(saveGuestGroup).toHaveBeenCalledExactlyOnceWith("party", "g", {
      name: "Garcías", contactIds: ["l", "m"], newMembers: [{ name: "Sofi", kind: "child" }],
    });
  });

  it("adds with the keyboard, and Enter in the search never saves", () => {
    open();

    type("marta");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    fireEvent.keyDown(field(), { key: "Enter" });
    type("Sofi");
    const wasLeftToTheForm = fireEvent.keyDown(field(), { key: "Enter" });

    expect(members()).toEqual(["Ana", "Leo", "Marta"]);
    expect(wasLeftToTheForm).toBe(false);
  });

  it("doesn't offer members again until they are removed", () => {
    open();

    type("ana");
    expect(screen.getByRole("option", { name: /Ana.*Already in the group/ }).getAttribute("aria-disabled")).toBe("true");
    remove("Ana");
    type("ana");

    expect(screen.getByRole("option", { name: "Ana" }).getAttribute("aria-disabled")).toBe("false");
  });

  it("forgets the changes when cancelled, and goes back to the group", () => {
    const dialog = open();
    remove("Ana");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    const row = screen.getByRole("button", { name: /The Garcías/ });
    expect(document.activeElement).toBe(row);
    expect(saveGuestGroup).not.toHaveBeenCalled();
    fireEvent.click(row);
    expect(members()).toEqual(["Ana", "Leo"]);
  });

  it("keeps the changes when saving fails", async () => {
    vi.mocked(saveGuestGroup).mockRejectedValue(new Error("offline"));
    open();
    remove("Ana");

    fireEvent.click(saveButton());

    expect((await screen.findByRole("alert")).textContent).toBe("We couldn’t save the group. Please try again.");
    expect(members()).toEqual(["Leo"]);
  });

  it("needs between 1 and 20 members", () => {
    const many = Array.from({ length: 20 }, (_, i) => contact(`${i}`, `Guest${i}x`));
    open(many, [...many, marta]);
    type("marta");
    fireEvent.click(screen.getByRole("option", { name: "Marta" }));

    expect(screen.getByRole("alert").textContent).toContain("at most 20 members");
    expect(saveButton().disabled).toBe(true);

    cleanup();
    open([ana]);
    remove("Ana");
    expect(saveButton().disabled).toBe(true);
  });
});
