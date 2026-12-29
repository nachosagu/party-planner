/** A link that calls or writes to a vendor, or null when the text is neither a phone number nor an email address. */
export function contactLink(contact: string): string | null {
  const text = contact.trim();
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(text)) return `mailto:${text}`;
  if (/^\+?[\d\s().-]{5,}$/.test(text)) return `tel:${text.replace(/[^\d+]/g, "")}`;
  return null;
}
