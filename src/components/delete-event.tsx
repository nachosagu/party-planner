"use client";

import { useMessages } from "@/i18n/client";

export function DeleteEvent({ action }: { action: () => Promise<void> }) {
  const { form } = useMessages().party;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(form.confirmDelete)) {
          e.preventDefault();
        }
      }}
    >
      <button className="btn-link text-danger">{form.delete}</button>
    </form>
  );
}
