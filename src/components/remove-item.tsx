import type { ReactElement } from "react";
import { removeItem, type RemovableTable } from "@/app/events/actions";
import { SubmitButton } from "./submit-button";

interface RemoveItemProps {
  readonly table: RemovableTable;
  readonly id: string;
  readonly name: string;
}

export function RemoveItem({ table, id, name }: RemoveItemProps): ReactElement {
  return (
    <form action={removeItem.bind(null, table, id)}>
      <SubmitButton className="btn-link" aria-label={`Remove ${name}`}>
        Remove
      </SubmitButton>
    </form>
  );
}
