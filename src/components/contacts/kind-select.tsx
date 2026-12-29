import type { ComponentProps, ReactElement } from "react";

export function KindSelect(props: ComponentProps<"select">): ReactElement {
  return (
    <select {...props} className="input" aria-label="Adult or kid">
      <option value="adult">Adult</option>
      <option value="child">Kid</option>
    </select>
  );
}
