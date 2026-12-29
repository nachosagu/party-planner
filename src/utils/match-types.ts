import type { VendorType } from "@/lib/vendor-types";
import { matchesSearch, plain } from "./matches-search";

export interface TypeMatches {
  readonly types: ReadonlyArray<VendorType>;
  /** The typed text, tidied up, when no type has exactly that name in either language. */
  readonly proposal: string | null;
}

export function matchTypes(types: ReadonlyArray<VendorType>, text: string): TypeMatches {
  const typed = text.trim().replace(/\s+/g, " ");
  const isExact = types.some(({ name }) => [name.es, name.en].some((other) => plain(other) === plain(typed)));
  return {
    types: types.filter(({ name }) => matchesSearch(typed, [name.es, name.en])),
    proposal: typed === "" || isExact ? null : typed,
  };
}
