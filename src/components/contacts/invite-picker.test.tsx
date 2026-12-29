import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import type { Contact, ContactGroup } from "@/lib/contacts";
import { InvitePicker } from "./invite-picker";

const contact = (id: string, name: string): Contact => ({
  id, name, kind: "adult", phone: "", email: "", fromGoogle: false,
});
const ana = contact("a", "Ana");
const luis = contact("l", "Luis");
const family: ContactGroup = { id: "g", name: "The Garcías", members: [ana] };

afterEach(cleanup);

describe("InvitePicker", () => {
  it("invites the chosen groups and contacts, then clears the choice", async () => {
    const action = vi.fn<(form: FormData) => Promise<void>>().mockResolvedValue();
    renderInEnglish(<InvitePicker action={action} contacts={[ana, luis]} groups={[family]} invitedIds={[]} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /The Garcías/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Luis/ }));

    fireEvent.click(screen.getByRole("button", { name: "Invite 2" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Invite" })).toBeTruthy());
    const form = action.mock.calls[0]?.[0];
    expect(form?.getAll("group_id")).toEqual(["g"]);
    expect(form?.getAll("contact_id")).toEqual(["l"]);
  });

  it("leaves out who is already invited", () => {
    renderInEnglish(<InvitePicker action={vi.fn()} contacts={[ana, luis]} groups={[family]} invitedIds={["g", "l"]} />);

    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  });

  it("warns when a contact is already covered by an invited group", () => {
    renderInEnglish(<InvitePicker action={vi.fn()} contacts={[ana]} groups={[family]} invitedIds={["g"]} />);

    expect(screen.getByRole("checkbox", { name: /Ana.*Already invited with The Garcías/ })).toBeTruthy();
  });

  it("finds a group by the name of a member", () => {
    renderInEnglish(<InvitePicker action={vi.fn()} contacts={[ana, luis]} groups={[family]} invitedIds={[]} />);

    fireEvent.change(screen.getByLabelText("Find groups or contacts"), { target: { value: "ana" } });

    expect(screen.getByRole("checkbox", { name: /The Garcías/ })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /Luis/ })).toBeNull();
  });
});
