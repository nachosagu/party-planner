import { useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import { itemTotal, unpricedReason } from "@/utils/agreed-items";
import { adultsOf, type PartyGuests } from "@/utils/guest-count";
import type { ItemPrice } from "@/utils/item-pricing";

interface ItemText {
  /** How many there are and what each one costs, for example "4 × $200.00". */
  readonly amounts: (item: ItemPrice) => string;
  /** What it costs in total, or what is missing to know it. */
  readonly total: (item: ItemPrice) => string;
}

export function useItemText(currency: string, guests: PartyGuests): ItemText {
  const { agreed: t, party } = useMessages();
  const money = (amount: number): string => formatMoney(amount, currency);
  const people = guests.expected_guests;

  function amounts({ price, quantity, pricing }: ItemPrice): string {
    if (pricing === null) return price === null ? t.quantityIs(quantity) : t.timesPrice(quantity, money(price));
    if (pricing.kind === "range") return people === null ? t.bySize : t.guests(people);
    const [adult, kid] = [money(pricing.adult), pricing.kid === null ? null : money(pricing.kid)];
    if (people === null) return kid === null ? t.perGuest(adult) : t.perAdultAndKid(adult, kid);
    if (kid === null) return t.guestsTimes(people, adult);
    return t.adultsAndKidsTimes(adultsOf(guests) ?? 0, adult, guests.expected_kids, kid);
  }

  function total(item: ItemPrice): string {
    const known = itemTotal(item, guests);
    if (known !== null) return money(known);
    const reason = unpricedReason(item, guests);
    if (reason === "no_guests") return t.needsGuests;
    return reason === "out_of_range" ? party.decide.outOfRange(people ?? 0) : t.noPrice;
  }

  return { amounts, total };
}
