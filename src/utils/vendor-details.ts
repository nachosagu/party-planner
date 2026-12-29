import type { VendorField, VendorRow } from "@/lib/database.types";

export type VendorDetails = Readonly<Pick<VendorRow, VendorField>>;

/** Details a vendor can lack, the ways to contact it first. */
export const OPTIONAL_FIELDS = ["phone", "email", "website", "instagram", "address", "hours", "description"] as const satisfies
  ReadonlyArray<VendorField>;

/** The same limits as the database. */
export const MAX_LENGTHS: Readonly<Record<VendorField, number>> = {
  name: 100,
  city: 100,
  phone: 50,
  email: 320,
  website: 300,
  instagram: 100,
  address: 300,
  hours: 300,
  description: 1000,
};

export const missingDetails = (vendor: VendorDetails): ReadonlyArray<VendorField> =>
  OPTIONAL_FIELDS.filter((field) => vendor[field] === "");

function cleanWebsite(text: string): string | null {
  const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return !/\s/.test(text) && URL.canParse(url) && new URL(url).hostname.includes(".") ? url : null;
}

/** What to save for a detail as people write it, or null when it can't be right. */
export function cleanDetail(field: VendorField, value: string): string | null {
  const text = value.trim();
  if (text === "" || text.length > MAX_LENGTHS[field]) return null;
  switch (field) {
    case "phone":
      return /^\+?[\d ().-]{5,}$/.test(text) ? text : null;
    case "email":
      return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text) ? text : null;
    case "website":
      return cleanWebsite(text);
    case "instagram":
      return /^(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/|@)?([\w.]{1,30})\/?(?:\?.*)?$/i.exec(text)?.[1] ?? null;
    default:
      return text;
  }
}

/** Where tapping a detail leads, or null when it is only text. */
export function detailLink(field: VendorField, value: string): string | null {
  switch (field) {
    case "phone":
      return `tel:${value.replace(/[^\d+]/g, "")}`;
    case "email":
      return `mailto:${value}`;
    case "website":
      return value;
    case "instagram":
      return `https://www.instagram.com/${value}`;
    default:
      return null;
  }
}

/** A detail as it is shown, without the technical parts of a web address. */
export function detailText(field: VendorField, value: string): string {
  if (field === "website") return value.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  return field === "instagram" ? `@${value}` : value;
}
