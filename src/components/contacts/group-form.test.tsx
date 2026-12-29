import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import type { Contact, ContactGroup } from "@/lib/contacts";
import { GroupForm } from "./group-form";

const contact = (id: string, name: string, kind: Contact["kind"] = "adult"): Contact => ({
  id, name, kind, phone: "", email: "", fromGoogle: false,
});
const ana = contact("a", "Ana García");
const luis = contact("l", "Luis Pérez");
const family: ContactGroup = { id: "g", name: "The Garcías", members: [ana, luis] };

afterEach(cleanup);

const setup = (group?: ContactGroup) => {
  const action = vi.fn<(form: FormData) => Promise<void>>().mockResolvedValue();
  const onSaved = vi.fn();
  renderInEnglish(<GroupForm action={action} contacts={[ana, luis]} group={group} onSaved={onSaved} />);
  const save = async (): Promise<FormData> => {
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    return action.mock.calls[0]?.[0] ?? new FormData();
  };
  return { save };
};
const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

describe("GroupForm", () => {
  it("saves chosen contacts together with new people", async () => {
    const { save } = setup();
    type("Group name", "Family");
    fireEvent.click(screen.getByRole("checkbox", { name: /Ana/ }));
    type("Name of someone new", "Sofi");
    type("Adult or kid", "child");
    fireEvent.click(screen.getByRole("button", { name: "Add person" }));

    const form = await save();

    expect(form.get("name")).toBe("Family");
    expect(form.getAll("contact_id")).toEqual(["a"]);
    expect(form.getAll("new_member")).toEqual(['{"name":"Sofi","kind":"child"}']);
  });

  it("keeps a new person who was typed but not added yet", async () => {
    const { save } = setup();
    type("Group name", "Family");
    type("Name of someone new", " Leo ");

    const form = await save();

    expect(form.getAll("new_member")).toEqual(['{"name":"Leo","kind":"adult"}']);
  });

  it("keeps chosen contacts while searching for others", async () => {
    const { save } = setup();
    type("Group name", "Family");
    fireEvent.click(screen.getByRole("checkbox", { name: /Ana/ }));
    type("Find contacts", "luis");

    expect(screen.queryByRole("checkbox", { name: /Ana/ })).toBeNull();
    expect((await save()).getAll("contact_id")).toEqual(["a"]);
  });

  it("removes a member when editing", async () => {
    const { save } = setup(family);
    fireEvent.click(screen.getByRole("button", { name: "Remove Luis Pérez from the group" }));

    expect((await save()).getAll("contact_id")).toEqual(["a"]);
  });

  it("cannot be saved without members", () => {
    setup();

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save group" }).disabled).toBe(true);
  });

  it("cannot be saved with more than 20 members", () => {
    const many = Array.from({ length: 21 }, (_, i) => contact(String(i), `Person ${i}`));
    setup({ ...family, members: many });

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save group" }).disabled).toBe(true);
    expect(screen.getByText(/at most 20/)).toBeTruthy();
  });
});
