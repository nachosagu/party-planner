"use client";

import { useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { VendorField } from "@/lib/database.types";
import {
  detailLink,
  detailText,
  missingDetails,
  OPTIONAL_FIELDS,
  type VendorDetails as Details,
} from "@/utils/vendor-details";
import { DetailForm } from "./detail-form";

interface VendorDetailsProps {
  readonly vendorId: string;
  readonly details: Details;
  /** The creator changes details directly. Anyone else suggests changes, but can fill in what is missing. */
  readonly isMine: boolean;
}

export function VendorDetails({ vendorId, details, isMine }: VendorDetailsProps): ReactElement {
  const { details: t } = useMessages().vendors;
  const [editing, setEditing] = useState<VendorField | null>(null);
  const [isSent, setSent] = useState(false);

  const missing = missingDetails(details);
  const known = (["name", "city", ...OPTIONAL_FIELDS] as const).filter((field) => details[field] !== "");

  function edit(field: VendorField): void {
    setEditing(field);
    setSent(false);
  }

  const form = (field: VendorField): ReactElement => (
    <DetailForm
      key={field}
      vendorId={vendorId}
      field={field}
      value={details[field]}
      isSuggestion={!isMine && details[field] !== ""}
      onDone={(result) => {
        setEditing(null);
        setSent(result === "pending");
      }}
    />
  );

  return (
    <section aria-labelledby="details-heading">
      <h2 id="details-heading" className="text-xl font-semibold">
        {t.title}
      </h2>
      <dl className="mt-2 divide-y divide-line">
        {known.map((field) => (
          <div key={field} className="py-2">
            {editing === field ? (
              form(field)
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-sm text-muted">{t.label(field)}</dt>
                  <dd className="break-words whitespace-pre-line">
                    <DetailValue field={field} value={details[field]} />
                  </dd>
                </div>
                <button
                  type="button"
                  className="btn-link shrink-0"
                  aria-label={isMine ? t.editNamed(field) : t.suggestNamed(field)}
                  onClick={() => edit(field)}
                >
                  {isMine ? t.edit : t.suggest}
                </button>
              </div>
            )}
          </div>
        ))}
      </dl>
      {isSent && (
        <p role="status" className="card mt-3">
          {t.sent}
        </p>
      )}
      {missing.length > 0 && (
        <div className="mt-4">
          <p className="mb-3 text-muted">{t.missing}</p>
          {editing !== null && missing.includes(editing) && <div className="mb-3">{form(editing)}</div>}
          <div className="flex flex-wrap gap-2">
            {missing
              .filter((field) => field !== editing)
              .map((field) => (
                <button key={field} type="button" className="btn-secondary" onClick={() => edit(field)}>
                  {t.add(field)}
                </button>
              ))}
          </div>
        </div>
      )}
    </section>
  );
}

function DetailValue({ field, value }: { readonly field: VendorField; readonly value: string }): ReactElement {
  const link = detailLink(field, value);
  if (link === null) return <>{value}</>;
  const isPage = link.startsWith("http");
  return (
    <a
      href={link}
      // People wrote these addresses, so search engines shouldn't take them as our recommendation.
      {...(isPage && { target: "_blank", rel: "noreferrer nofollow ugc" })}
      className="inline-flex min-h-11 min-w-11 items-center break-all underline"
    >
      {detailText(field, value)}
    </a>
  );
}
