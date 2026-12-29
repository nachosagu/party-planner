import type { ReactElement } from "react";
import { removeItem, type RemovableTable } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import { SubmitButton } from "./submit-button";

interface RemoveItemProps {
  readonly table: RemovableTable;
  readonly id: string;
  readonly name: string;
}

export async function RemoveItem({ table, id, name }: RemoveItemProps): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <form action={removeItem.bind(null, table, id)}>
      <SubmitButton className="btn-link" aria-label={common.removeNamed(name)}>
        {common.remove}
      </SubmitButton>
    </form>
  );
}
