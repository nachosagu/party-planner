"use client";

import type { ComponentProps, ReactElement } from "react";

interface AutoPriceProps extends Omit<ComponentProps<"input">, "defaultValue" | "onBlur"> {
  readonly savedValue: number | null;
}

/** Amount that saves its form when the user leaves the field after changing it. */
export function AutoPrice({ savedValue, ...input }: AutoPriceProps): ReactElement {
  return (
    <input
      key={savedValue}
      type="number"
      inputMode="decimal"
      min="0"
      max="9999999999"
      step="0.01"
      {...input}
      defaultValue={savedValue ?? ""}
      onBlur={({ currentTarget }) => {
        if (currentTarget.value !== currentTarget.defaultValue) currentTarget.form?.requestSubmit();
      }}
    />
  );
}

/** Checkbox and select that save their form as soon as they change. */
export function AutoCheckbox(props: ComponentProps<"input">) {
  return <input type="checkbox" {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

export function AutoSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
