"use client";

import { useId, useRef, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { useGuestSearch, type GuestChoice } from "@/hooks/use-guest-search";
import { useInviteGuest } from "@/hooks/use-invite-guest";
import { useMessages } from "@/i18n/client";
import { describeMembers, type AddressBook } from "@/lib/contacts";
import { NewGuestContact } from "./new-guest-contact";

interface GuestSearchProps extends AddressBook {
  readonly eventId: string;
  /** Contacts and groups that are already on the guest list. */
  readonly invitedIds: ReadonlyArray<string>;
}

/** Finds contacts and groups to invite, and creates a contact when nobody matches. */
export function GuestSearch({ eventId, contacts, groups, invitedIds }: GuestSearchProps): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const messages = useMessages();
  const t = messages.guests.search;
  const [newName, setNewName] = useState<string | null>(null);
  const [added, setAdded] = useState("");
  const { mutate, isPending, isError, reset } = useInviteGuest(eventId);
  const search = useGuestSearch({ contacts, groups }, invitedIds, choose);
  const { text, choices, total, active, showList } = search;

  function choose(choice: GuestChoice): void {
    if (isPending || (choice.kind !== "new" && choice.isInvited)) return;
    search.close();
    setAdded("");
    if (choice.kind === "new") setNewName(choice.name);
    else mutate(choice, { onSuccess: () => finish(choice.name) });
  }

  function finish(name: string): void {
    setAdded(name);
    search.clear(text);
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
      <label htmlFor={id}>{t.label}</label>
      <div className="relative">
        <input
          ref={input}
          id={id}
          className="input w-full"
          value={text}
          maxLength={100}
          placeholder={t.hint}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
          aria-busy={isPending}
          onBlur={search.close}
          onKeyDown={search.onKeyDown}
          onChange={(event) => {
            search.type(event.target.value);
            reset();
          }}
        />
        <div hidden={!showList} className="card absolute inset-x-0 top-full z-10 mt-1 p-1 shadow-lg">
          <ul id={`${id}-list`} role="listbox" aria-label={t.list} className="max-h-72 overflow-y-auto">
            {showList &&
              choices.map((choice, i) => {
                const isInvited = choice.kind !== "new" && choice.isInvited;
                const detail = detailOf(choice);
                return (
                  <li
                    key={choice.id}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    aria-disabled={isInvited}
                    className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-2 break-words ${isInvited ? "text-muted" : "cursor-pointer"} ${i === active ? "bg-line" : ""}`}
                    onMouseEnter={() => search.setActive(i)}
                    // Keeps focus in the field, so blur doesn't close the list before the click.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(choice)}
                  >
                    <span>{choice.kind === "new" ? t.createNamed(choice.name) : choice.name}</span>
                    {detail && <span className="font-normal text-muted">{detail}</span>}
                  </li>
                );
              })}
          </ul>
          {total > choices.length && <p className="px-3 py-2 font-normal text-muted">{t.more(choices.length, total)}</p>}
        </div>
      </div>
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
