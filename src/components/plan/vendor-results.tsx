import Link from "next/link";
import type { ReactElement } from "react";
import { useVendorSearch } from "@/hooks/use-vendor-search";
import { useMessages } from "@/i18n/client";
import type { VendorFilters } from "@/lib/vendor-queries";
import type { VendorIdea } from "@/lib/vendors";
import type { PartySize } from "@/utils/pricing";
import { IdeaList } from "./idea-list";

interface VendorResultsProps {
  readonly filters: VendorFilters;
  readonly party: PartySize;
  readonly isPlanned: (idea: VendorIdea) => boolean;
  readonly onAdd: (idea: VendorIdea) => Promise<void>;
}

/** What vendors offer for a search, and a way to add a vendor that is missing. */
export function VendorResults({ filters, party, isPlanned, onAdd }: VendorResultsProps): ReactElement {
  const { party: texts, vendors } = useMessages();
  const { form, search: t } = vendors;
  const search = useVendorSearch(filters);
  const newIdeas = search.status === "found" ? search.ideas.filter((idea) => !isPlanned(idea)) : [];
  return (
    <>
      {search.status === "loading" && <p className="text-muted">{t.loading}</p>}
      {search.status === "failed" && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-danger">{t.failed}</p>
          <button type="button" className="btn-secondary" onClick={search.retry}>
            {t.retry}
          </button>
        </div>
      )}
      {search.status === "found" &&
        (search.ideas.length > 0 ? (
          newIdeas.length > 0 ? (
            <IdeaList ideas={newIdeas} party={party} onAdd={onAdd} />
          ) : (
            <p className="text-muted">{texts.ideas.alreadyPlanned}</p>
          )
        ) : (
          search.text !== null && (
            <p className="break-words text-muted">{search.text ? t.noneFor(search.text) : t.none}</p>
          )
        ))}
      <p className="text-sm text-muted">
        {t.missing}{" "}
        <Link href="/vendors/new" className="inline-flex min-h-11 items-center underline">
          {form.title}
        </Link>
      </p>
    </>
  );
}
