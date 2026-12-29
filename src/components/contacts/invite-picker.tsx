"use client";

import { useState, type ReactElement } from "react";
import { describeMembers, type Contact, type ContactGroup } from "@/lib/contacts";
import { matchesSearch } from "@/utils/matches-search";
import { SubmitButton } from "../submit-button";
import { CheckList, toggled } from "./check-list";

interface InvitePickerProps {
  readonly action: (form: FormData) => Promise<void>;
  readonly contacts: ReadonlyArray<Contact>;
  readonly groups: ReadonlyArray<ContactGroup>;
  /** Contacts and groups that are already on the guest list. */
  readonly invitedIds: ReadonlyArray<string>;
}

const NONE: ReadonlySet<string> = new Set();

export function InvitePicker({ action, contacts, groups, invitedIds }: InvitePickerProps): ReactElement {
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(NONE);
  const invited = new Set(invitedIds);
  const invitedGroups = groups.filter((group) => invited.has(group.id));

  const groupItems = groups
    .filter((g) => !invited.has(g.id) && matchesSearch(search, [g.name, ...g.members.map((m) => m.name)]))
    .map((g) => ({
      id: g.id,
      name: g.name,
      detail: `${describeMembers(g.members)}: ${g.members.map((m) => m.name).join(", ")}`,
    }));
  const contactItems = contacts
    .filter((c) => !invited.has(c.id) && matchesSearch(search, [c.name, c.phone, c.email]))
    .map((c) => {
      const covering = invitedGroups.find((g) => g.members.some((m) => m.id === c.id));
      return { id: c.id, name: c.name, detail: covering ? `Already invited with ${covering.name}` : c.phone || c.email };
    });

  return (
    <form
      className="grid gap-3"
      action={async (form) => {
        await action(form);
        setChosen(NONE);
      }}
    >
      <p className="text-sm text-muted">A group gets one invitation and one link for everyone in it.</p>
      <input
        className="input"
        type="search"
        aria-label="Find groups or contacts"
        placeholder="Find groups or contacts"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <CheckList
        items={[...groupItems, ...contactItems]}
        checkedIds={chosen}
        onToggle={(id) => setChosen(toggled(chosen, id))}
      />
      {[...chosen].map((id) => (
        <input key={id} type="hidden" name={groups.some((g) => g.id === id) ? "group_id" : "contact_id"} value={id} />
      ))}
      <SubmitButton className="btn justify-self-start" disabled={chosen.size === 0}>
        {chosen.size === 0 ? "Invite" : `Invite ${chosen.size}`}
      </SubmitButton>
    </form>
  );
}
