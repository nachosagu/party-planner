"use client";

import type { ComponentProps, ReactElement } from "react";
import { useMessages } from "@/i18n/client";

export function KindSelect(props: ComponentProps<"select">): ReactElement {
  const { contacts } = useMessages();
  return (
    <select {...props} className="input" aria-label={contacts.adultOrKid}>
      <option value="adult">{contacts.adult}</option>
      <option value="child">{contacts.kid}</option>
    </select>
  );
}
