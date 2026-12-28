"use client";

export function DeleteEvent({ action }: { action: () => Promise<void> }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Delete this party with its guests, lists and budget? This can’t be undone.")) {
          e.preventDefault();
        }
      }}
    >
      <button className="btn-link text-danger">Delete party</button>
    </form>
  );
}
