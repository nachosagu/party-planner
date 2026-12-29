import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { decideChange, undoChange } from "@/app/moderation/actions";
import { getMessages } from "@/i18n/server";
import type { VendorChangeRow } from "@/lib/database.types";
import { SubmitButton } from "../submit-button";

/** Changes that people suggest to vendors, and what they added on their own. */
export async function ChangeReview({ changes }: { readonly changes: ReadonlyArray<VendorChangeRow> }): Promise<ReactElement> {
  const { moderation: t } = await getMessages();
  const pending = changes.filter(({ status }) => status === "pending");
  const added = changes.filter(({ status }) => status === "applied");
  return (
    <>
      <section aria-labelledby="changes-heading">
        <h2 id="changes-heading" className="text-xl font-semibold">
          {t.changes}
        </h2>
        {pending.length === 0 && <p className="mt-1 text-muted">{t.nothingPending}</p>}
        <ul className="mt-4 grid gap-4">
          {pending.map((change) => (
            <Change key={change.id} change={change}>
              <form action={decideChange.bind(null, change.id, true)}>
                <SubmitButton className="btn">{t.accept}</SubmitButton>
              </form>
              <form action={decideChange.bind(null, change.id, false)}>
                <SubmitButton className="btn-link">{t.reject}</SubmitButton>
              </form>
            </Change>
          ))}
        </ul>
      </section>
      <section aria-labelledby="additions-heading">
        <h2 id="additions-heading" className="text-xl font-semibold">
          {t.additions}
        </h2>
        {added.length === 0 && <p className="mt-1 text-muted">{t.noAdditions}</p>}
        <ul className="mt-4 grid gap-4">
          {added.map((change) => (
            <Change key={change.id} change={change}>
              <form action={undoChange.bind(null, change.id)}>
                <SubmitButton className="btn-secondary">{t.undo}</SubmitButton>
              </form>
            </Change>
          ))}
        </ul>
      </section>
    </>
  );
}

interface ChangeProps {
  readonly change: VendorChangeRow;
  readonly children: ReactNode;
}

async function Change({ change, children }: ChangeProps): Promise<ReactElement> {
  const { moderation, vendors } = await getMessages();
  const { vendor_id, vendor_name, field, old_value, new_value } = change;
  return (
    <li className="card grid gap-2">
      <Link href={`/vendors/${vendor_id}`} className="inline-flex min-h-11 items-center font-medium underline">
        <span className="min-w-0 break-words">{vendor_name}</span>
      </Link>
      <p className="text-sm text-muted">{field === "offer" ? moderation.newOffer : vendors.details.label(field)}</p>
      <p className="break-words whitespace-pre-line">
        {old_value && <del className="block text-muted">{old_value}</del>}
        {new_value}
      </p>
      <div className="flex flex-wrap gap-4">{children}</div>
    </li>
  );
}
