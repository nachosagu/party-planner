"use client";

import { useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { MAX_GROUP_MEMBERS, type Contact, type ContactGroup } from "@/lib/contacts";
import { matchesSearch } from "@/utils/matches-search";
import { SubmitButton } from "../submit-button";
import { CheckList, toggled } from "./check-list";
import { KindSelect } from "./kind-select";

interface GroupFormProps {
  readonly action: (form: FormData) => Promise<void>;
  readonly contacts: ReadonlyArray<Contact>;
  readonly group?: ContactGroup | undefined;
  readonly onSaved: () => void;
  readonly onCancel?: () => void;
}

type NewMember = Pick<Contact, "name" | "kind">;
const EMPTY: NewMember = { name: "", kind: "adult" };

export function GroupForm({ action, contacts, group, onSaved, onCancel }: GroupFormProps): ReactElement {
  const { common, contacts: t } = useMessages();
  const [search, setSearch] = useState("");
  const [memberIds, setMemberIds] = useState<ReadonlySet<string>>(new Set(group?.members.map((m) => m.id)));
  const [added, setAdded] = useState<ReadonlyArray<NewMember>>([]);
  const [draft, setDraft] = useState(EMPTY);

  const known = new Map([...(group?.members ?? []), ...contacts].map((c) => [c.id, c]));
  const members = [...memberIds].flatMap((id) => known.get(id) ?? []);
  // Someone typed but not added yet still counts, so saving never loses them.
  const newMembers = draft.name.trim() ? [...added, { ...draft, name: draft.name.trim() }] : added;
  const size = members.length + newMembers.length;
  const found = contacts.filter((c) => matchesSearch(search, [c.name, c.phone, c.email]));

  function addDraft(): void {
    setAdded(newMembers);
    setDraft(EMPTY);
  }

  return (
    <form
      className="card mt-3 grid w-full max-w-xl gap-5"
      action={async (form) => {
        await action(form);
        onSaved();
      }}
    >
      <label className="field">
        {t.groups.name}
        <input
          className="input"
          name="name"
          defaultValue={group?.name}
          placeholder={t.groups.nameHint}
          maxLength={100}
          pattern=".*\S.*"
          required
        />
      </label>

      <div>
        <p className="text-sm font-medium">{t.groups.members(size)}</p>
        <ul className="mt-1 flex flex-wrap gap-2">
          {members.map((m) => (
            <Member key={m.id} member={m} onRemove={() => setMemberIds(toggled(memberIds, m.id))} />
          ))}
          {added.map((m, i) => (
            <Member key={i} member={m} onRemove={() => setAdded(added.filter((_, other) => other !== i))} />
          ))}
        </ul>
        {members.map((m) => (
          <input key={m.id} type="hidden" name="contact_id" value={m.id} />
        ))}
        {newMembers.map((m, i) => (
          <input key={i} type="hidden" name="new_member" value={JSON.stringify(m)} />
        ))}
      </div>

      {contacts.length > 0 && (
        <div className="grid gap-2">
          <label className="field">
            {t.groups.find}
            <input className="input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <CheckList
            items={found.map((c) => ({ id: c.id, name: c.name, detail: c.phone || c.email }))}
            checkedIds={memberIds}
            onToggle={(id) => setMemberIds(toggled(memberIds, id))}
          />
        </div>
      )}

      <fieldset>
        <legend className="text-sm font-medium">{t.groups.addNew}</legend>
        <p className="text-sm text-muted">{t.groups.addNewHint}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            className="input min-w-40 flex-1"
            aria-label={t.groups.newName}
            placeholder={t.name}
            maxLength={100}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              addDraft();
            }}
          />
          <KindSelect
            value={draft.kind}
            onChange={(event) => setDraft({ ...draft, kind: event.target.value === "child" ? "child" : "adult" })}
          />
          <button type="button" className="btn-secondary" onClick={addDraft}>
            {t.groups.addPerson}
          </button>
        </div>
      </fieldset>

      {size > MAX_GROUP_MEMBERS && (
        <p role="alert" className="text-danger">
          {t.groups.tooMany(MAX_GROUP_MEMBERS)}
        </p>
      )}
      <div className="flex gap-4">
        <SubmitButton className="btn" disabled={size === 0 || size > MAX_GROUP_MEMBERS}>
          {t.groups.save}
        </SubmitButton>
        {onCancel && (
          <button type="button" className="btn-link" onClick={onCancel}>
            {common.cancel}
          </button>
        )}
      </div>
    </form>
  );
}

function Member({ member, onRemove }: { readonly member: NewMember; readonly onRemove: () => void }): ReactElement {
  const { contacts } = useMessages();
  return (
    <li className="flex items-center gap-2 rounded-lg border border-line pl-3 text-sm">
      {member.name}
      {member.kind === "child" && <span className="text-muted">{contacts.kid}</span>}
      <button
        type="button"
        className="min-h-11 min-w-11 cursor-pointer"
        aria-label={contacts.groups.removeMember(member.name)}
        onClick={onRemove}
      >
        ×
      </button>
    </li>
  );
}
