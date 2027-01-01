"use client";

import type { ReactElement } from "react";
import { useGuestSearch, type GuestChoice } from "@/hooks/use-guest-search";
import { useMessages } from "@/i18n/client";
import type { Contact } from "@/lib/contacts";
import { ChoiceCombobox } from "../contacts/choice-combobox";

interface MemberSearchProps {
  readonly contacts: ReadonlyArray<Contact>;
  readonly memberIds: ReadonlyArray<string>;
  readonly onAdd: (id: string) => void;
  /** Called with a name nobody in the contacts has. */
  readonly onCreate: (name: string) => void;
}

/** Finds contacts to add to a group. */
export function MemberSearch({ contacts, memberIds, onAdd, onCreate }: MemberSearchProps): ReactElement {
  const t = useMessages().guests.grouping;
  const search = useGuestSearch({ contacts, groups: [] }, memberIds, choose);

  function choose(choice: GuestChoice): void {
    if (choice.kind === "new") onCreate(choice.name);
    else if (choice.isInvited) return;
    else onAdd(choice.id);
    search.close();
    search.clear(search.text);
  }

  function detailOf(choice: GuestChoice): string {
    if (choice.kind !== "contact") return "";
    return choice.isInvited ? t.alreadyMember : choice.contact.phone || choice.contact.email;
  }

  return (
    <div
      className="field"
      // Otherwise Enter would save the form without whoever is typed.
      onKeyDown={(event) => {
        if (event.key === "Enter") event.preventDefault();
      }}
    >
      <ChoiceCombobox label={t.addPeople} search={search} detailOf={detailOf} onChoose={choose} />
    </div>
  );
}
