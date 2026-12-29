import type { ReactElement } from "react";
import { setItemVendor, setVendorStatus } from "@/app/events/actions";
import type { EventItemRow, VendorStatus } from "@/lib/database.types";
import { contactLink } from "@/utils/contact-link";
import { AutoSelect } from "../auto-submit";
import { SubmitButton } from "../submit-button";

const STATUSES: ReadonlyArray<{ readonly id: VendorStatus; readonly label: string }> = [
  { id: "to_contact", label: "To contact" },
  { id: "contacted", label: "Contacted" },
  { id: "booked", label: "Booked" },
];

export function VendorItem({ item }: { readonly item: EventItemRow }): ReactElement {
  const { id, name, vendor_name, vendor_contact, vendor_status } = item;
  const link = contactLink(vendor_contact);
  const hasVendor = vendor_name !== "" || vendor_contact !== "";
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium break-words">{name}</p>
          {vendor_name && <p className="text-sm text-muted break-words">{vendor_name}</p>}
        </div>
        <form action={setVendorStatus.bind(null, id)}>
          <AutoSelect
            key={vendor_status}
            className="input"
            name="status"
            defaultValue={vendor_status}
            aria-label={`Status of ${name}`}
          >
            {STATUSES.map((status) => (
              <option key={status.id} value={status.id}>
                {status.label}
              </option>
            ))}
          </AutoSelect>
        </form>
      </div>
      {link ? (
        <a href={link} className="inline-flex min-h-11 min-w-11 items-center break-all underline">
          {vendor_contact}
        </a>
      ) : (
        vendor_contact && <p className="py-2 break-words">{vendor_contact}</p>
      )}
      {/* Folds itself after saving. */}
      <details key={`${vendor_name}|${vendor_contact}`}>
        <summary className="min-h-11 cursor-pointer py-3 text-sm underline">{hasVendor ? "Edit vendor" : "Add vendor"}</summary>
        <form action={setItemVendor.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input
            className="input min-w-0"
            name="vendor_name"
            defaultValue={vendor_name}
            aria-label={`Vendor for ${name}`}
            placeholder="Vendor"
            maxLength={100}
          />
          <input
            className="input min-w-0"
            name="vendor_contact"
            defaultValue={vendor_contact}
            aria-label={`Phone or email for ${name}`}
            placeholder="Phone or email"
            maxLength={200}
          />
          <SubmitButton className="btn-secondary">Save vendor</SubmitButton>
        </form>
      </details>
    </li>
  );
}
