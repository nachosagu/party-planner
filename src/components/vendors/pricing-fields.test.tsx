import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderInEnglish } from "@/test-render";
import { readPricing, type Pricing } from "@/utils/pricing";
import { PricingFields } from "./pricing-fields";

function setup(props: { readonly saved?: Pricing; readonly showError?: boolean } = {}): { readonly read: () => ReturnType<typeof readPricing> } {
  const { showError = false, ...rest } = props;
  renderInEnglish(
    <form aria-label="Offer">
      <PricingFields showError={showError} {...rest} />
    </form>,
  );
  return { read: () => readPricing(new FormData(screen.getByRole<HTMLFormElement>("form", { name: "Offer" }))) };
}

const choose = (name: string): void => {
  fireEvent.click(screen.getByRole("radio", { name }));
};
const fillSize = (n: number, values: Readonly<Record<string, string>>): void => {
  const size = within(screen.getByRole("group", { name: `Group size ${n}` }));
  for (const [label, value] of Object.entries(values)) fireEvent.change(size.getByLabelText(label), { target: { value } });
};

afterEach(cleanup);

describe("PricingFields", () => {
  it("starts with an optional price per item", () => {
    const { read } = setup();

    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Per item" }).checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("Price of each one (optional)").required).toBe(false);
    expect(read()).toBeNull();
  });

  it("sends a price per person", () => {
    const { read } = setup();

    choose("Per person");
    fireEvent.change(screen.getByLabelText("Price per person (optional)"), { target: { value: "12" } });

    expect(read()).toEqual({ kind: "person", price: 12 });
  });

  it("starts each group size right after the one before", () => {
    const { read } = setup();
    choose("By group size");
    fillSize(1, { "From (people)": "25", "To (people)": "50", "Price for the group": "400" });

    fireEvent.click(screen.getByRole("button", { name: "Add group size" }));

    const second = within(screen.getByRole("group", { name: "Group size 2" }));
    expect(second.getByLabelText<HTMLInputElement>("From (people)").value).toBe("51");
    fillSize(2, { "To (people)": "100", "Price for the group": "700" });
    expect(read()).toEqual({
      kind: "range",
      ranges: [{ from: 25, to: 50, price: 400 }, { from: 51, to: 100, price: 700 }],
    });
  });

  it("removes the chosen group size and keeps at least one", () => {
    const saved: Pricing = { kind: "range", ranges: [{ from: 1, to: 9, price: 5 }, { from: 10, to: 20, price: 8 }] };
    const { read } = setup({ saved });

    fireEvent.click(screen.getByRole("button", { name: "Remove group size 1" }));

    expect(read()).toEqual({ kind: "range", ranges: [{ from: 10, to: 20, price: 8 }] });
    expect(screen.queryByRole("button", { name: /^Remove group size/ })).toBeNull();
  });

  it("shows the saved price to change it", () => {
    const { read } = setup({ saved: { kind: "person", price: 12.5 } });

    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Per person" }).checked).toBe(true);
    expect(read()).toEqual({ kind: "person", price: 12.5 });
  });

  it("explains what is wrong with the group sizes", () => {
    setup({ showError: true });

    expect(screen.getByRole("alert").textContent).toBe(
      "Check the prices. Each group size must end after it starts, and they can’t overlap.",
    );
  });
});
