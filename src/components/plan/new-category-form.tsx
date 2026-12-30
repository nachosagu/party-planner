import type { FormEvent, ReactElement } from "react";
import { useTypeCheck } from "@/hooks/use-type-check";
import { useMessages } from "@/i18n/client";
import { TypeInput } from "../vendors/type-input";

interface NewCategoryFormProps {
  /** Names of categories that wait for a moderator but can already be used. */
  readonly pending: ReadonlyArray<string>;
  readonly isSaving: boolean;
  /** Gets a form with `type_id` or `proposed_type`. */
  readonly onSave: (form: FormData) => void;
  readonly onCancel: () => void;
}

/** Picks any category people created, or proposes a new one. */
export function NewCategoryForm({ pending, isSaving, onSave, onCancel }: NewCategoryFormProps): ReactElement {
  const { common, party } = useMessages();
  const { showTypeError, checkType } = useTypeCheck();
  // It doesn't use a form action, because React would clear it after an error.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    checkType(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    onSave(new FormData(event.currentTarget));
  };
  return (
    <form className="card grid w-full gap-4" onSubmit={submit}>
      <TypeInput showError={showTypeError} custom={{ pending }} />
      <div className="flex flex-wrap gap-4">
        <button type="submit" className="btn" disabled={isSaving} aria-busy={isSaving}>
          {party.category.submit}
        </button>
        <button type="button" className="btn-link" onClick={onCancel}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
