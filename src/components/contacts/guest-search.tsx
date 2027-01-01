"use client";

import { useRef, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { useGuestSearch, type GuestChoice } from "@/hooks/use-guest-search";
import { useInviteGuest } from "@/hooks/use-invite-guest";
import { useMessages } from "@/i18n/client";
import { describeMembers, type AddressBook } from "@/lib/contacts";
import { ChoiceCombobox } from "./choice-combobox";
import { NewGuestContact } from "./new-guest-contact";

interface GuestSearchProps extends AddressBook {
  readonly eventId: string;
  /** Contacts and groups that are already on the guest list. */
  readonly invitedIds: ReadonlyArray<string>;
}

/** Finds contacts and groups to invite, and creates a contact when nobody matches. */
export function GuestSearch({ eventId, contacts, groups, invitedIds }: GuestSearchProps): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const messages = useMessages();
  const t = messages.guests.search;
  const [newName, setNewName] = useState<string | null>(null);
  const [added, setAdded] = useState("");
  const { mutate, isPending, isError, reset } = useInviteGuest(eventId);
  const search = useGuestSearch({ contacts, groups }, invitedIds, choose);

  function choose(choice: GuestChoice): void {
    if (isPending || (choice.kind !== "new" && choice.isInvited)) return;
    search.close();
    setAdded("");
    if (choice.kind === "new") setNewName(choice.name);
    else mutate(choice, { onSuccess: () => finish(choice.name) });
  }

  function finish(name: string): void {
    setAdded(name);
    search.clear(search.text);
  }

  function closeForm(): void {
    // The field can't get the focus while the dialog is still open.
    flushSync(() => setNewName(null));
    input.current?.focus();
  }

  function detailOf(choice: GuestChoice): string {
    if (choice.kind === "new") return "";
    if (choice.isInvited) return t.already;
    if (choice.kind === "group") {
      return `${describeMembers(choice.members, messages)}: ${choice.members.map(({ name }) => name).join(", ")}`;
    }
    return choice.coveredBy === null ? choice.contact.phone || choice.contact.email : t.alreadyWith(choice.coveredBy);
  }

  return (
    <div className="field">
      <ChoiceCombobox
        label={t.label}
        search={search}
        detailOf={detailOf}
        onChoose={choose}
        onType={reset}
        isBusy={isPending}
        floating
        inputRef={input}
      />
      <p role="status" className="font-normal text-muted empty:hidden">
        {added && t.added(added)}
      </p>
      {isError && (
        <p role="alert" className="font-normal text-danger">
          {t.failed}
        </p>
      )}
      {newName !== null && (
        <NewGuestContact
          eventId={eventId}
          name={newName}
          onAdded={(name) => {
            finish(name);
            closeForm();
          }}
          onClose={closeForm}
        />
      )}
    </div>
  );
}
