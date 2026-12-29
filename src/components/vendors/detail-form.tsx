"use client";

import { useState, type ReactElement } from "react";
import { saveVendorDetail, type SaveDetailResult } from "@/app/vendors/actions";
import { useMessages } from "@/i18n/client";
import type { VendorField } from "@/lib/database.types";
import { MAX_LENGTHS } from "@/utils/vendor-details";
import { SubmitButton } from "../submit-button";

interface DetailFormProps {
  readonly vendorId: string;
  readonly field: VendorField;
  readonly value: string;
  /** True when a moderator has to accept it first. */
  readonly isSuggestion: boolean;
  readonly onDone: (result: Exclude<SaveDetailResult, "invalid"> | "cancelled") => void;
}

const LONG_FIELDS: ReadonlyArray<VendorField> = ["address", "hours", "description"];

export function DetailForm({ vendorId, field, value, isSuggestion, onDone }: DetailFormProps): ReactElement {
  const { common, vendors } = useMessages();
  const { details: t } = vendors;
  // Kept here, because the form is cleared after sending and a mistake should stay to be corrected.
  const [text, setText] = useState(value);
  const [isInvalid, setInvalid] = useState(false);

  async function save(): Promise<void> {
    const result = await saveVendorDetail(vendorId, field, text);
    if (result === "invalid") setInvalid(true);
    else onDone(result);
  }

  const input = {
    className: "input w-full",
    value: text,
    maxLength: MAX_LENGTHS[field],
    required: true,
    autoFocus: true,
  };
  return (
    <form action={save} className="card grid gap-3">
      <label className="field">
        {t.label(field)}
        {LONG_FIELDS.includes(field) ? (
          <textarea {...input} rows={3} onChange={(event) => setText(event.target.value)} />
        ) : (
          <input {...input} onChange={(event) => setText(event.target.value)} />
        )}
      </label>
      {isInvalid && (
        <p role="alert" className="text-danger">
          {t.invalid}
        </p>
      )}
      <div className="flex gap-4">
        <SubmitButton className="btn">{isSuggestion ? t.send : t.save}</SubmitButton>
        <button type="button" className="btn-link" onClick={() => onDone("cancelled")}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
