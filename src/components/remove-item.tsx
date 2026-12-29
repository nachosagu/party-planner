import type { ReactElement } from "react";
import { removeItem, type RemovableTable } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import { ConfirmDelete } from "./contacts/confirm-delete";
import { SubmitButton } from "./submit-button";

interface RemoveItemProps {
  readonly table: RemovableTable;
  readonly id: string;
  readonly name: string;
  /** Asked first, when more than this would be lost. */
  readonly question?: string | undefined;
}

export async function RemoveItem({ table, id, name, question }: RemoveItemProps): Promise<ReactElement> {
  const { common } = await getMessages();
  const remove = removeItem.bind(null, table, id);
  if (question) return <ConfirmDelete action={remove} question={question} label={common.removeNamed(name)} />;
  return (
    <form action={remove}>
      <SubmitButton className="btn-link" aria-label={common.removeNamed(name)}>
        {common.remove}
      </SubmitButton>
    </form>
  );
}
