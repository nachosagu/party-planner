import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import { FoldableGroup } from "./foldable-group";
import { GuestCheckbox } from "./guest-checkbox";
import { GuestSelection } from "./guest-selection";

vi.mock("@/app/events/actions", () => ({ groupGuests: vi.fn() }));

const guests = [{ id: "a", name: "Ana" }, { id: "l", name: "Luis" }];
const show = (): HTMLElement => screen.getByRole("button", { name: "Show guests of Work" });
const hide = (): HTMLElement => screen.getByRole("button", { name: "Hide guests of Work" });

beforeEach(() => {
  renderInEnglish(
    <GuestSelection eventId="party" guests={guests}>
      <FoldableGroup name="Work" header={<p>3 adults</p>}>
        {guests.map(({ id, name }) => (
          <li key={id}>
            <GuestCheckbox id={id} name={name} />
          </li>
        ))}
      </FoldableGroup>
    </GuestSelection>,
  );
});
afterEach(cleanup);

describe("FoldableGroup", () => {
  it("starts with its guests hidden, and only the header in view", () => {
    expect(screen.getByText("3 adults")).toBeTruthy();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(show().getAttribute("aria-expanded")).toBe("false");
  });

  it("shows its guests, and hides them again", () => {
    fireEvent.click(show());

    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(hide().getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(hide());
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("keeps the ticked guests when it is folded", () => {
    fireEvent.click(show());
    for (const checkbox of screen.getAllByRole("checkbox")) fireEvent.click(checkbox);

    fireEvent.click(hide());

    expect(screen.getByText("2 selected")).toBeTruthy();
    fireEvent.click(show());
    expect(screen.getAllByRole<HTMLInputElement>("checkbox").map(({ checked }) => checked)).toEqual([true, true]);
  });
});
