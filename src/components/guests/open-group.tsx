"use client";

import { useRef, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { useMessages } from "@/i18n/client";
import { describeMembers, type Contact, type ContactGroup } from "@/lib/contacts";
import { EditGroupDialog } from "./edit-group-dialog";

interface OpenGroupProps {
  readonly eventId: string;
  readonly group: ContactGroup;
  /** Who can be added to the group. */
  readonly contacts: ReadonlyArray<Contact>;
  /** Anything else to say about the group in this party. */
  readonly detail?: string | undefined;
}

/** The name of a group and who is in it. Opens the group to edit it. */
export function OpenGroup({ eventId, group, contacts, detail }: OpenGroupProps): ReactElement {
  const messages = useMessages();
  const button = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  function close(): void {
    // The button can't get the focus while the dialog is still open.
    flushSync(() => setIsOpen(false));
    button.current?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        className="flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg text-left"
        onClick={() => setIsOpen(true)}
      >
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-semibold">{group.name}</span>{" "}
          <span className="block text-sm text-muted">{describeMembers(group.members, messages)}</span>
          {detail && <span className="block text-sm text-muted"> {detail}</span>}
        </span>{" "}
        <span className="text-sm underline">{messages.common.edit}</span>
      </button>
      {isOpen && <EditGroupDialog eventId={eventId} group={group} contacts={contacts} onClose={close} />}
    </>
  );
}
