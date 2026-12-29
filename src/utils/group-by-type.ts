import type { VendorType } from "@/lib/vendor-types";

export interface TypeGroup<Item> {
  /** Null for items whose type is not approved yet. */
  readonly type: VendorType | null;
  readonly items: ReadonlyArray<Item>;
}

/** Items by type, in the order of the types, with untyped ones at the end. Leaves out types without items. */
export function groupByType<Item extends { readonly type_id: string | null }>(
  items: ReadonlyArray<Item>,
  types: ReadonlyArray<VendorType>,
): ReadonlyArray<TypeGroup<Item>> {
  const known = new Set(types.map(({ id }) => id));
  return [
    ...types.map((type) => ({ type, items: items.filter((item) => item.type_id === type.id) })),
    { type: null, items: items.filter((item) => item.type_id === null || !known.has(item.type_id)) },
  ].filter((group) => group.items.length > 0);
}
