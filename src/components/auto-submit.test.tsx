import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AutoPrice } from "./auto-submit";

afterEach(cleanup);

function renderPrice(): { readonly field: HTMLElement; readonly submitted: ReturnType<typeof vi.fn> } {
  const submitted = vi.fn((event: SubmitEvent) => event.preventDefault());
  render(
    <form onSubmit={(event) => submitted(event.nativeEvent)}>
      <AutoPrice name="price" aria-label="Price" savedValue={10} />
    </form>,
  );
  return { field: screen.getByLabelText("Price"), submitted };
}

describe("AutoPrice", () => {
  it("saves when leaving the field after a change", () => {
    const { field, submitted } = renderPrice();

    fireEvent.change(field, { target: { value: "25" } });
    expect(submitted).not.toHaveBeenCalled();
    fireEvent.blur(field);

    expect(submitted).toHaveBeenCalledTimes(1);
  });

  it("does not save when nothing changed", () => {
    const { field, submitted } = renderPrice();

    fireEvent.blur(field);

    expect(submitted).not.toHaveBeenCalled();
  });
});
