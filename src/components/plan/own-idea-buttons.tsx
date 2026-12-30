"use client";

import { useState, type ReactElement } from "react";
import { useAddFromCategory } from "@/hooks/use-add-from-category";
import { useLanguage, useMessages } from "@/i18n/client";
import type { VendorType } from "@/lib/vendor-types";
import { SubmitButton } from "../submit-button";
import { NewCategoryForm } from "./new-category-form";

interface OwnIdeaButtonsProps {
  readonly eventId: string;
  /** What the planner typed. */
  readonly name: string;
  /** Approved types, the most used first. */
  readonly types: ReadonlyArray<VendorType>;
  /** Names of categories that wait for a moderator but can already be used. */
  readonly pending: ReadonlyArray<string>;
  /** The type being looked at, or null for all of them. */
  readonly onlyTypeId: string | null;
  readonly addToType: (typeId: string) => Promise<void>;
  /** Called after adding it to a category that isn't approved or was picked from the list. */
  readonly onAdded: (name: string) => void;
}

const MAX_CUSTOM = 4;

/** Ways to add something without a vendor: to a basic type, to a category people created, or to a new one. */
export function OwnIdeaButtons(props: OwnIdeaButtonsProps): ReactElement {
  const { eventId, name, types, pending, onlyTypeId, addToType, onAdded } = props;
  const language = useLanguage();
  const { ideas, category: t } = useMessages().party;
  const [isChoosing, setIsChoosing] = useState(false);
  const { mutateAsync, data: result, isPending, isError, reset } = useAddFromCategory(eventId);
  const error = isError ? t.notSaved : result === "repeated" ? t.repeated : null;

  const waiting = onlyTypeId === null ? pending.slice(0, MAX_CUSTOM) : [];
  const custom = types.filter(({ isBasic }) => !isBasic).slice(0, MAX_CUSTOM - waiting.length);
  const main = types.filter(({ id, isBasic }) => (onlyTypeId === null ? isBasic : id === onlyTypeId));

  async function save(form: FormData): Promise<void> {
    form.set("name", name);
    try {
      if ((await mutateAsync(form)) === "added") onAdded(name);
    } catch {
      // Shown as an error below.
    }
  }

  function saveWaiting(category: string): Promise<void> {
    const form = new FormData();
    form.set("proposed_type", category);
    return save(form);
  }

  const typeButton = (type: VendorType): ReactElement => (
    <AddToButton key={type.id} label={ideas.addOwn(name, type.name[language])} action={() => addToType(type.id)} />
  );
  return (
    <>
      {main.map(typeButton)}
      {waiting.map((category) => (
        <AddToButton key={category} label={ideas.addOwn(name, category)} action={() => saveWaiting(category)} />
      ))}
      {onlyTypeId === null && custom.map(typeButton)}
      {onlyTypeId === null && !isChoosing && (
        <button type="button" className="btn-secondary max-w-full py-2" onClick={() => setIsChoosing(true)}>
          <span className="min-w-0 break-words">{t.other(name)}</span>
        </button>
      )}
      {onlyTypeId === null && isChoosing && (
        <NewCategoryForm
          pending={pending}
          isSaving={isPending}
          onSave={save}
          onCancel={() => {
            reset();
            setIsChoosing(false);
          }}
        />
      )}
      {error && (
        <p role="alert" className="w-full text-danger">
          {error}
        </p>
      )}
    </>
  );
}

interface AddToButtonProps {
  readonly label: string;
  readonly action: () => Promise<void>;
}

function AddToButton({ label, action }: AddToButtonProps): ReactElement {
  return (
    <form className="max-w-full" action={action}>
      <SubmitButton className="btn-secondary max-w-full py-2">
        <span className="min-w-0 break-words">{label}</span>
      </SubmitButton>
    </form>
  );
}
