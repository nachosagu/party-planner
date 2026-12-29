import type { Messages } from "@/i18n/messages";
import type { EventItemRow } from "@/lib/database.types";

/** Names the vendor when the item came from one, because a party can compare the same thing from several. */
export function itemLabel(
  { name, vendor_id, vendor_name }: Pick<EventItemRow, "name" | "vendor_id" | "vendor_name">,
  { party }: Messages,
): string {
  return vendor_id && vendor_name ? party.itemFrom(name, vendor_name) : name;
}
