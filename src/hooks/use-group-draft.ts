"use client";

import { useState } from "react";
import type { Contact, ContactGroup } from "@/lib/contacts";

/** Someone who becomes a contact when the group is saved. */
export interface NewMember extends Pick<Contact, "name" | "kind"> {
  /** Only used until it is saved. */
  readonly id: string;
}

interface GroupDraft {
  readonly members: ReadonlyArray<Contact>;
  readonly newMembers: ReadonlyArray<NewMember>;
  readonly size: number;
  readonly add: (contactId: string) => void;
  readonly create: (name: string) => void;
  readonly setKind: (id: string, kind: Contact["kind"]) => void;
  readonly remove: (id: string) => void;
}

/** The members of a group while it is being edited. */
export function useGroupDraft(group: ContactGroup, contacts: ReadonlyArray<Contact>): GroupDraft {
  const [memberIds, setMemberIds] = useState<ReadonlyArray<string>>(() => group.members.map(({ id }) => id));
  const [newMembers, setNewMembers] = useState<ReadonlyArray<NewMember>>([]);
  const known = new Map([...group.members, ...contacts].map((contact) => [contact.id, contact]));
  const members = memberIds.flatMap((id) => known.get(id) ?? []);
  return {
    members,
    newMembers,
    size: members.length + newMembers.length,
    add: (contactId) => setMemberIds([...memberIds, contactId]),
    create: (name) => setNewMembers([...newMembers, { id: crypto.randomUUID(), name, kind: "adult" }]),
    setKind: (id, kind) => setNewMembers(newMembers.map((member) => (member.id === id ? { ...member, kind } : member))),
    remove: (id) => {
      setMemberIds(memberIds.filter((other) => other !== id));
      setNewMembers(newMembers.filter((member) => member.id !== id));
    },
  };
}
