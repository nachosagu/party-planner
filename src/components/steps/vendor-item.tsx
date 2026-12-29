import type { ReactElement } from "react";
import { setItemVendor, setVendorStatus } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventItemRow, VendorStatus } from "@/lib/database.types";
import { contactLink } from "@/utils/contact-link";
import { itemLabel } from "@/utils/item-label";
import { AutoSelect } from "../auto-submit";
import { SubmitButton } from "../submit-button";

const STATUSES: ReadonlyArray<VendorStatus> = ["to_contact", "contacted", "booked"];

export async function VendorItem({ item }: { readonly item: EventItemRow }): Promise<ReactElement> {
  const t = await getMessages();
  const { booking } = t.party;
  const label = itemLabel(item, t);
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
            aria-label={booking.statusOf(label)}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {booking.status[status]}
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
        <summary className="min-h-11 cursor-pointer py-3 text-sm underline">{hasVendor ? booking.edit : booking.add}</summary>
        <form action={setItemVendor.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input
            className="input min-w-0"
            name="vendor_name"
            defaultValue={vendor_name}
            aria-label={booking.vendorFor(label)}
            placeholder={booking.vendor}
            maxLength={100}
          />
          <input
            className="input min-w-0"
            name="vendor_contact"
            defaultValue={vendor_contact}
            aria-label={booking.contactFor(label)}
            placeholder={booking.contact}
            maxLength={200}
          />
          <SubmitButton className="btn-secondary">{booking.save}</SubmitButton>
        </form>
      </details>
    </li>
  );
}
