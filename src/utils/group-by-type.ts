import type { EventItemRow, ItemProposal } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";

export interface TypeGroup<Item> {
  /** Null for items whose type is not approved. */
  readonly type: VendorType | null;
  /** What a moderator still has to review, for items that wait for it. */
  readonly proposal: ItemProposal | null;
  readonly items: ReadonlyArray<Item>;
}

/** Items by type, in the order of the types, then by waiting proposal, then untyped. Leaves out empty groups. */
export function groupByType<Item extends Readonly<Pick<EventItemRow, "type_id" | "proposal_id">>>(
  items: ReadonlyArray<Item>,
  types: ReadonlyArray<VendorType>,
  proposals: ReadonlyArray<ItemProposal> = [],
): ReadonlyArray<TypeGroup<Item>> {
  const known = new Set(types.map(({ id }) => id));
  const waiting = new Set(proposals.map(({ id }) => id));
  const untyped = items.filter((item) => item.type_id === null || !known.has(item.type_id));
  return [
    ...types.map((type) => ({ type, proposal: null, items: items.filter((item) => item.type_id === type.id) })),
    ...proposals.map((proposal) => ({
      type: null,
      proposal,
      items: untyped.filter((item) => item.proposal_id === proposal.id),
    })),
    {
      type: null,
      proposal: null,
      items: untyped.filter((item) => item.proposal_id === null || !waiting.has(item.proposal_id)),
    },
  ].filter((group) => group.items.length > 0);
}
