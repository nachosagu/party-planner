/** Opens WhatsApp with this message ready, to choose who gets it. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
