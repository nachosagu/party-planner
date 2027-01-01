"use client";

import type { ReactElement, ReactNode } from "react";
import { useGroupDraft } from "@/hooks/use-group-draft";
import { useSaveGuestGroup } from "@/hooks/use-save-guest-group";
import { useMessages } from "@/i18n/client";
import { MAX_GROUP_MEMBERS, type Contact, type ContactGroup } from "@/lib/contacts";
import { KindSelect } from "../contacts/kind-select";
import { Modal } from "../modal";
import { MemberSearch } from "./member-search";

interface EditGroupDialogProps {
  readonly eventId: string;
  readonly group: ContactGroup;
  readonly contacts: ReadonlyArray<Contact>;
  /** Called after saving, and when the changes are discarded. */
  readonly onClose: () => void;
}

/** Changes the name and the members of a group. Nothing is kept until it is saved. */
export function EditGroupDialog({ eventId, group, contacts, onClose }: EditGroupDialogProps): ReactElement {
  const { common, contacts: t, guests } = useMessages();
  const { members, newMembers, size, add, create, setKind, remove } = useGroupDraft(group, contacts);
  const { mutate, isPending, isError } = useSaveGuestGroup(eventId, group.id);
  const title = common.editNamed(group.name);
  const isTooBig = size > MAX_GROUP_MEMBERS;
  return (
    <Modal label={title} heading={title} closeLabel={common.close} onClose={onClose}>
      {/* It doesn't use a form action, because React would clear it after an error. */}
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPending) return;
          const changes = {
            name: String(new FormData(event.currentTarget).get("name")).trim(),
            contactIds: members.map(({ id }) => id),
            newMembers: newMembers.map(({ name, kind }) => ({ name, kind })),
          };
          mutate(changes, { onSuccess: onClose });
        }}
      >
        <label className="field">
          {t.groups.name}
          <input className="input" name="name" defaultValue={group.name} maxLength={100} pattern=".*\S.*" required />
        </label>
        <MemberSearch contacts={contacts} memberIds={members.map(({ id }) => id)} onAdd={add} onCreate={create} />
        <div>
          <p className="text-sm font-medium">{t.groups.members(size)}</p>
          <ul aria-label={guests.grouping.members} className="divide-y divide-line">
            {members.map(({ id, name, kind }) => (
              <MemberItem key={id} name={name} onRemove={() => remove(id)}>
                <span className="text-sm text-muted">{kind === "child" ? t.kid : t.adult}</span>
              </MemberItem>
            ))}
            {newMembers.map(({ id, name, kind }) => (
              <MemberItem key={id} name={name} onRemove={() => remove(id)}>
                <KindSelect value={kind} onChange={(event) => setKind(id, event.target.value === "child" ? "child" : "adult")} />
              </MemberItem>
            ))}
          </ul>
        </div>
        {(isTooBig || isError) && (
          <p role="alert" className="text-sm text-danger">
            {isTooBig ? t.groups.tooMany(MAX_GROUP_MEMBERS) : guests.grouping.failed}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <button type="submit" className="btn" disabled={isPending || size === 0 || isTooBig} aria-busy={isPending}>
            {t.groups.save}
          </button>
          <button type="button" className="btn-link" onClick={onClose}>
            {common.cancel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface MemberItemProps {
  readonly name: string;
  readonly onRemove: () => void;
  /** Whether they are an adult or a kid. */
  readonly children: ReactNode;
}

function MemberItem({ name, onRemove, children }: MemberItemProps): ReactElement {
  const { common, contacts } = useMessages();
  return (
    <li className="flex items-center gap-3 py-1">
      <span className="min-w-0 flex-1 break-words">{name}</span>
      {children}
      <button type="button" className="btn-link" aria-label={contacts.groups.removeMember(name)} onClick={onRemove}>
        {common.remove}
      </button>
    </li>
  );
}
