"use client";

import type { ComponentProps } from "react";

/** Checkbox and select that save their form as soon as they change. */
export function AutoCheckbox(props: ComponentProps<"input">) {
  return <input type="checkbox" {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

export function AutoSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
