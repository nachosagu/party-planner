import type { Messages } from "@/i18n/messages";
import type { EventItemRow } from "@/lib/database.types";

/** Whether an idea is the vendor itself, such as a venue, so naming both would repeat it. */
export const isVendorItself = (name: string, vendorName: string): boolean =>
  name.toLowerCase() === vendorName.toLowerCase();

/** Names the vendor too, because a party can compare the same thing from several. */
export function labelWithVendor(name: string, vendorName: string, party: Pick<Messages["party"], "itemFrom">): string {
  return vendorName && !isVendorItself(name, vendorName) ? party.itemFrom(name, vendorName) : name;
}

/** Names the vendor when the item came from one. */
export function itemLabel(
  { name, vendor_id, vendor_name }: Pick<EventItemRow, "name" | "vendor_id" | "vendor_name">,
  { party }: Messages,
): string {
  return vendor_id ? labelWithVendor(name, vendor_name, party) : name;
}
