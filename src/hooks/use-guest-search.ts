"use client";

import { useState, type KeyboardEvent } from "react";
import type { AddressBook } from "@/lib/contacts";
import { findGuests, type GuestOption } from "@/utils/guest-options";

export type GuestChoice = GuestOption | { readonly kind: "new"; readonly id: "new"; readonly name: string };

export interface GuestSearch {
  readonly text: string;
  readonly choices: ReadonlyArray<GuestChoice>;
  /** How many contacts and groups match, including those not shown. */
  readonly total: number;
  /** Index of the highlighted choice, or -1. */
  readonly active: number;
  readonly showList: boolean;
  readonly setActive: (index: number) => void;
  readonly type: (text: string) => void;
  /** Empties the field, unless something else was typed since. */
  readonly clear: (searched: string) => void;
  readonly close: () => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
}

/** What is typed in the guests' autocomplete, and who matches. */
export function useGuestSearch(
  book: AddressBook,
  invitedIds: ReadonlyArray<string>,
  onChoose: (choice: GuestChoice) => void,
): GuestSearch {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const { options, total, newName } = findGuests(book, invitedIds, text);
  const choices: ReadonlyArray<GuestChoice> = newName === null ? options : [{ kind: "new", id: "new", name: newName }];
  const showList = open && choices.length > 0;

  function close(): void {
    setOpen(false);
    setActive(-1);
  }

  function type(value: string): void {
    setText(value);
    setActive(-1);
    setOpen(true);
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.nativeEvent.isComposing || choices.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1;
      setActive((active + step + choices.length) % choices.length);
    } else if (event.key === "Enter" && showList) {
      const choice = choices[active];
      if (!choice) return;
      event.preventDefault();
      onChoose(choice);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  const clear = (searched: string): void => setText((current) => (current === searched ? "" : current));
  return { text, choices, total, active, showList, setActive, type, clear, close, onKeyDown };
}
