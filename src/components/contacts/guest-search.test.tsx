import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGuestContact } from "@/app/contacts/actions";
import { inviteContacts } from "@/app/events/actions";
import type { Contact, ContactGroup } from "@/lib/contacts";
import { mockDialogs } from "@/test-dialog";
import { renderInEnglish } from "@/test-render";
import { GuestSearch } from "./guest-search";

vi.mock("@/app/events/actions", () => ({ inviteContacts: vi.fn() }));
vi.mock("@/app/contacts/actions", () => ({ createGuestContact: vi.fn() }));

const contact = (id: string, name: string): Contact => ({
  id, name, kind: "adult", phone: "", email: "", fromGoogle: true,
});
const ana = contact("a", "Ana");
const anabel = contact("b", "Anabel");
const family: ContactGroup = { id: "g", name: "The Garcías", members: [ana] };

function setup(invitedIds: ReadonlyArray<string> = []): void {
  renderInEnglish(<GuestSearch eventId="party" contacts={[ana, anabel]} groups={[family]} invitedIds={invitedIds} />);
}
const field = (): HTMLInputElement => screen.getByRole<HTMLInputElement>("combobox", { name: "Add guests" });
const type = (value: string): void => {
  fireEvent.change(field(), { target: { value } });
};
const press = (key: string): void => {
  fireEvent.keyDown(field(), { key });
};
const openForm = (name: string): void => {
  type(name);
  fireEvent.click(screen.getByRole("option", { name: `Create new contact “${name}”` }));
};
const submitForm = (): void => {
  fireEvent.click(screen.getByRole("button", { name: "Create and invite" }));
};

beforeEach(() => {
  mockDialogs();
  vi.mocked(inviteContacts).mockReset().mockResolvedValue();
  vi.mocked(createGuestContact).mockReset().mockResolvedValue();
});
afterEach(cleanup);

describe("GuestSearch", () => {
  it("lists nobody until something is typed", () => {
    setup();

    fireEvent.focus(field());

    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(field().getAttribute("aria-expanded")).toBe("false");
  });

  it("invites the chosen group, then clears the field", async () => {
    setup();
    type("garcias");

    fireEvent.click(screen.getByRole("option", { name: /The Garcías/ }));

    await waitFor(() => expect(field().value).toBe(""));
    expect(screen.getByText("Added: The Garcías")).toBeTruthy();
    const [eventId, form] = vi.mocked(inviteContacts).mock.calls[0] ?? [];
    expect(eventId).toBe("party");
    expect([...(form ?? [])]).toEqual([["group_id", "g"]]);
  });

  it("invites a contact with the keyboard", async () => {
    setup();
    type("anabel");
    press("ArrowDown");
    expect(screen.getByRole("option", { selected: true }).id).toBe(field().getAttribute("aria-activedescendant"));

    press("Enter");

    await waitFor(() => expect(field().value).toBe(""));
    expect([...(vi.mocked(inviteContacts).mock.calls[0]?.[1] ?? [])]).toEqual([["contact_id", "b"]]);
  });

  it("closes the list with Escape and keeps the text", () => {
    setup();
    type("ana");

    press("Escape");

    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(field().value).toBe("ana");
  });

  it("doesn't invite someone twice", () => {
    setup(["b"]);
    type("anabel");

    fireEvent.click(screen.getByRole("option", { name: /Anabel.*Already invited/ }));

    expect(inviteContacts).not.toHaveBeenCalled();
    expect(screen.queryByRole("option", { name: /Create new contact/ })).toBeNull();
  });

  it("keeps the text and shows an error when the invitation fails", async () => {
    vi.mocked(inviteContacts).mockRejectedValue(new Error("offline"));
    setup();
    type("anabel");

    fireEvent.click(screen.getByRole("option", { name: "Anabel" }));

    expect((await screen.findByRole("alert")).textContent).toContain("couldn’t add");
    expect(field().value).toBe("anabel");
  });

  it("creates a contact with the typed name and invites them", async () => {
    setup();
    openForm("Marta");
    fireEvent.change(screen.getByLabelText("Phone (optional)"), { target: { value: "600" } });

    submitForm();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const [eventId, , form] = vi.mocked(createGuestContact).mock.calls[0] ?? [];
    expect(eventId).toBe("party");
    expect(Object.fromEntries(form ?? [])).toEqual({ name: "Marta", phone: "600", email: "", kind: "adult" });
    expect(field().value).toBe("");
    expect(screen.getByText("Added: Marta")).toBeTruthy();
  });

  it("keeps the form after an error, and trying again saves the same contact", async () => {
    vi.mocked(createGuestContact).mockRejectedValueOnce(new Error("offline"));
    setup();
    openForm("Marta");
    fireEvent.change(screen.getByLabelText("Phone (optional)"), { target: { value: "600" } });
    submitForm();
    await screen.findByRole("alert");
    expect(screen.getByLabelText<HTMLInputElement>("Phone (optional)").value).toBe("600");

    submitForm();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const ids = vi.mocked(createGuestContact).mock.calls.map(([, contactId]) => contactId);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
  });

  it("closes the form without saving, with a button that says so", () => {
    setup();
    openForm("Marta");
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(createGuestContact).not.toHaveBeenCalled();
  });

  it("adds nobody when the form is cancelled", () => {
    setup();
    openForm("Marta");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(createGuestContact).not.toHaveBeenCalled();
    expect(field().value).toBe("Marta");
  });
});
