import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import type { Contact } from "@/lib/contacts";
import { ContactList } from "./contact-list";

vi.mock("@/app/contacts/actions", () => ({ updateContact: vi.fn(), deleteContact: vi.fn() }));

const contact = (id: string, name: string, extra: Partial<Contact> = {}): Contact => ({
  id, name, kind: "adult", phone: "", email: "", fromGoogle: false, ...extra,
});

afterEach(cleanup);

describe("ContactList", () => {
  it("narrows the list by name", () => {
    renderInEnglish(<ContactList contacts={[contact("1", "Ana García"), contact("2", "Luis")]} />);

    fireEvent.change(screen.getByLabelText("Search contacts"), { target: { value: "garcia" } });

    expect(screen.getByText("Ana García")).toBeTruthy();
    expect(screen.queryByText("Luis")).toBeNull();
  });

  it("shows only the first 50 of a long list and says so", () => {
    const many = Array.from({ length: 60 }, (_, i) => contact(String(i), `Person ${i}`));
    renderInEnglish(<ContactList contacts={many} />);

    expect(screen.getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByText(/Showing 50 of 60/)).toBeTruthy();
  });

  it("only offers the adult or kid choice for contacts that come from Google", () => {
    renderInEnglish(<ContactList contacts={[contact("1", "Ana", { fromGoogle: true })]} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit Ana" }));

    expect(screen.getByLabelText("Adult or kid")).toBeTruthy();
    expect(screen.queryByLabelText("Phone")).toBeNull();
  });
});
