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

export interface CustomTypeMatches extends TypeMatches {
  /** Names that wait for a moderator. */
  readonly pending: ReadonlyArray<string>;
}

/** Like `matchTypes`, but only what people created. A basic type is still found by its exact name. */
export function matchCustomTypes(
  types: ReadonlyArray<VendorType>,
  pending: ReadonlyArray<string>,
  text: string,
): CustomTypeMatches {
  const matches = matchTypes(types, text);
  const typed = plain(text.trim().replace(/\s+/g, " "));
  const isTyped = (name: string): boolean => plain(name) === typed;
  return {
    types: matches.types.filter(({ name, isBasic }) => !isBasic || isTyped(name.es) || isTyped(name.en)),
    pending: pending.filter((name) => matchesSearch(text.trim(), [name])),
    proposal: pending.some(isTyped) ? null : matches.proposal,
  };
}
