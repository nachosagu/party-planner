import type { ReactElement } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import type { TypeProposalRow } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { TypeProposal } from "./type-proposal";

interface TypeReviewProps {
  readonly proposals: ReadonlyArray<TypeProposalRow>;
  readonly types: ReadonlyArray<VendorType>;
}

/** Proposed types, what is approved and how much it is used, and what was rejected. */
export async function TypeReview({ proposals, types }: TypeReviewProps): Promise<ReactElement> {
  const [language, { moderation: t }] = await Promise.all([getLanguage(), getMessages()]);
  const pending = proposals.filter(({ status }) => status === "pending");
  const rejected = proposals.filter(({ status }) => status === "rejected");
  return (
    <>
      <section aria-labelledby="proposed-heading">
        <h2 id="proposed-heading" className="text-xl font-semibold">
          {t.proposed}
        </h2>
        <p className="mt-1 text-muted">{pending.length === 0 ? t.nothingPending : t.proposedHint}</p>
        <ul className="mt-4 grid gap-4">
          {pending.map((proposal) => (
            <TypeProposal key={proposal.id} proposal={proposal} types={types} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="approved-heading">
        <h2 id="approved-heading" className="text-xl font-semibold">
          {t.approved}
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {types.map((type) => (
            <li key={type.id} className="flex justify-between gap-3 py-3">
              <span className="min-w-0 break-words">{type.name[language]}</span>
              <span className="shrink-0 text-muted">{t.vendors(type.vendors)}</span>
            </li>
          ))}
        </ul>
      </section>
      {rejected.length > 0 && (
        <section aria-labelledby="rejected-heading">
          <h2 id="rejected-heading" className="text-xl font-semibold">
            {t.rejected}
          </h2>
          <ul className="mt-4 grid gap-4">
            {rejected.map((proposal) => (
              <TypeProposal key={proposal.id} proposal={proposal} types={types} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
