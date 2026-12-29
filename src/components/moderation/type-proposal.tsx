"use client";

import { useActionState, type ReactElement } from "react";
import { approveType, mergeType, rejectType } from "@/app/moderation/actions";
import { useLanguage, useMessages } from "@/i18n/client";
import type { TypeProposalRow } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { SubmitButton } from "../submit-button";

interface TypeProposalProps {
  readonly proposal: TypeProposalRow;
  readonly types: ReadonlyArray<VendorType>;
}

/** A name people want as a type: approve it in both languages, merge it into another, or reject it. */
export function TypeProposal({ proposal, types }: TypeProposalProps): ReactElement {
  const language = useLanguage();
  const { moderation: t } = useMessages();
  const { id, name, people, vendors, status } = proposal;
  const [isTaken, approve] = useActionState(approveType.bind(null, id), false);
  return (
    <li className="card grid gap-4">
      <div>
        <h3 className="font-medium break-words">{name}</h3>
        <p className="text-sm text-muted">
          {t.people(people)} · {t.vendors(vendors)}
        </p>
      </div>
      <form action={approve} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="field">
          {t.nameEs}
          <input className="input w-full" name="name_es" lang="es" defaultValue={name} maxLength={40} pattern=".*\S.*" required />
        </label>
        <label className="field">
          {t.nameEn}
          <input className="input w-full" name="name_en" lang="en" maxLength={40} pattern=".*\S.*" required />
        </label>
        <SubmitButton className="btn">{t.approve}</SubmitButton>
      </form>
      {isTaken && (
        <p role="alert" className="text-danger">
          {t.taken}
        </p>
      )}
      <form action={mergeType.bind(null, id)} className="flex flex-wrap items-end gap-3">
        <label className="field min-w-0 flex-1">
          {t.sameAs}
          <select className="input w-full" name="type_id" defaultValue="" required>
            <option value="" disabled>
              {t.chooseType}
            </option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name[language]}
              </option>
            ))}
          </select>
        </label>
        <SubmitButton className="btn-secondary">{t.merge}</SubmitButton>
      </form>
      {status === "pending" && (
        <form action={rejectType.bind(null, id)}>
          <SubmitButton className="btn-link">{t.reject}</SubmitButton>
        </form>
      )}
    </li>
  );
}
