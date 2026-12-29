"use client";

import { useState, type ReactElement } from "react";
import { deleteGroup, saveGroup } from "@/app/contacts/actions";
import { useMessages } from "@/i18n/client";
import { describeMembers, type Contact, type ContactGroup } from "@/lib/contacts";
import { ConfirmDelete } from "./confirm-delete";
import { GroupForm } from "./group-form";

interface GroupListProps {
  readonly contacts: ReadonlyArray<Contact>;
  readonly groups: ReadonlyArray<ContactGroup>;
}

export function GroupList({ contacts, groups }: GroupListProps): ReactElement {
  const t = useMessages();
  const [editing, setEditing] = useState<string | null>(null);
  const close = (): void => setEditing(null);
  return (
    <section>
      <h2 className="text-xl font-semibold">{t.contacts.groups.title}</h2>
      {groups.length === 0 && <p className="mt-2 text-muted">{t.contacts.groups.none}</p>}
      <ul className="mt-2 divide-y divide-line">
        {groups.map((group) => (
          <li key={group.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <h3 className="font-medium break-words">{group.name}</h3>
              <p className="text-sm break-words text-muted">
                {describeMembers(group.members, t)}
                {group.members.length > 0 && `: ${group.members.map((m) => m.name).join(", ")}`}
              </p>
            </div>
            <button type="button" className="btn-link" aria-label={t.common.editNamed(group.name)} onClick={() => setEditing(group.id)}>
              {t.common.edit}
            </button>
            <ConfirmDelete
              action={deleteGroup.bind(null, group.id)}
              label={t.common.removeNamed(group.name)}
              question={t.contacts.groups.confirmRemove(group.name)}
            />
            {editing === group.id && (
              <GroupForm action={saveGroup.bind(null, group.id)} contacts={contacts} group={group} onSaved={close} onCancel={close} />
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? (
        <GroupForm action={saveGroup.bind(null, null)} contacts={contacts} onSaved={close} onCancel={close} />
      ) : (
        <button type="button" className="btn-secondary mt-3" onClick={() => setEditing("new")}>
          {t.contacts.groups.new}
        </button>
      )}
    </section>
  );
}
