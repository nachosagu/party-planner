import { cleanup, fireEvent, screen } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, expect, it } from "vitest";
import { renderInEnglish } from "@/test-render";
import { ItemQuantity } from "./item-quantity";

function Field({ start }: { readonly start: string }): ReactElement {
  const [value, setValue] = useState(start);
  return <ItemQuantity value={value} onChange={setValue} />;
}

const field = (): HTMLInputElement => screen.getByLabelText<HTMLInputElement>("Quantity");
const button = (name: string): HTMLButtonElement => screen.getByRole<HTMLButtonElement>("button", { name });

afterEach(cleanup);

it("goes up and down one by one, also from a typed quantity", () => {
  renderInEnglish(<Field start="1" />);
  fireEvent.change(field(), { target: { value: "40" } });

  fireEvent.click(button("One more"));
  expect(field().value).toBe("41");
  fireEvent.click(button("One fewer"));
  fireEvent.click(button("One fewer"));

  expect(field().value).toBe("39");
});

it("stops at the limits", () => {
  renderInEnglish(<Field start="1" />);
  expect(button("One fewer").disabled).toBe(true);

  fireEvent.change(field(), { target: { value: "9999" } });

  expect(button("One more").disabled).toBe(true);
});
