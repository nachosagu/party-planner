"use client";

import { useEffect, useState, type ReactElement } from "react";
import { useSetPlace } from "@/hooks/use-set-place";
import { useVendorTypes } from "@/hooks/use-vendor-types";
import { useLanguage, useMessages } from "@/i18n/client";
import type { PlanItem } from "@/lib/vendor-types";
import type { VendorIdea } from "@/lib/vendors";
import { labelWithVendor } from "@/utils/item-label";
import type { PartySize } from "@/utils/pricing";
import { PlaceInput } from "../place-input";
import { SubmitButton } from "../submit-button";
import { OwnIdeaButtons } from "./own-idea-buttons";
import { VendorResults } from "./vendor-results";

interface IdeaSearchProps {
  readonly eventId: string;
  /** What is already in the plan. */
  readonly items: ReadonlyArray<PlanItem>;
  /** Names of the user's categories that wait for a moderator. */
  readonly pending: ReadonlyArray<string>;
  /** To show what each idea comes to. */
  readonly party: PartySize;
  readonly hasPlace: boolean;
  /** The vendor is null for something the owner typed, and the type for a vendor whose type isn't approved. */
  readonly addItem: (typeId: string | null, name: string, vendorId: string | null) => Promise<void>;
  readonly setPlace: (form: FormData) => Promise<void>;
}

/** A type is identified by its ID. */
type Filter = "all" | "place" | (string & {});

const MAX_TYPE_FILTERS = 6;

export function IdeaSearch(props: IdeaSearchProps): ReactElement {
  const { eventId, items, pending, party, hasPlace, addItem, setPlace } = props;
  const language = useLanguage();
  const texts = useMessages().party;
  const t = texts.ideas;
  const { data: types = [] } = useVendorTypes();
  const { mutateAsync: savePlace } = useSetPlace(setPlace);
  const [search, setSearch] = useState("");
  const [chosenFilter, setFilter] = useState<Filter>("all");
  const [added, setAdded] = useState("");
  // Next.js keeps visited pages alive but hidden, so reset on leaving to start fresh on the next visit.
  useEffect(
    () => () => {
      setSearch("");
      setFilter("all");
      setAdded("");
    },
    [],
  );

  // Once the party has a place, there is nothing left to look for there.
  const filter = hasPlace && chosenFilter === "place" ? "all" : chosenFilter;

  const typed = search.trim();
  const isTypedPlanned = items.some((item) => item.vendor_id === null && item.name.toLowerCase() === typed.toLowerCase());
  const isPlanned = ({ name, vendorId }: VendorIdea): boolean =>
    items.some((item) => item.vendor_id === vendorId && item.name === name);

  async function addOffer({ typeId, name, vendorId, vendorName }: VendorIdea): Promise<void> {
    await addItem(typeId, name, vendorId);
    setAdded(labelWithVendor(name, vendorName, texts));
  }

  function finishTyped(name: string): void {
    setAdded(name);
    setSearch("");
  }

  async function addTyped(typeId: string): Promise<void> {
    await addItem(typeId, typed, null);
    finishTyped(typed);
  }

  const filters: ReadonlyArray<{ readonly id: Filter; readonly label: string }> = [
    { id: "all", label: t.all },
    // Places have their own search, which finds every venue and not only the ones already here.
    ...types.filter(({ isPlace }) => !isPlace).slice(0, MAX_TYPE_FILTERS).map(({ id, name }) => ({ id, label: name[language] })),
    ...(hasPlace ? [] : [{ id: "place", label: t.places } as const]),
  ];

  return (
    <div className="grid gap-4">
      <div role="group" aria-label={t.kind} className="flex flex-wrap gap-2">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={filter === id ? "btn" : "btn-secondary"}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {filter === "place" ? (
        <form action={(form) => savePlace(form)} className="grid gap-3">
          <PlaceInput defaultValue={typed} searchOnOpen />
          <SubmitButton className="btn justify-self-start">{t.setPlace}</SubmitButton>
        </form>
      ) : (
        <>
          <input
            className="input w-full"
            type="search"
            aria-label={t.search}
            placeholder={t.searchHint}
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <VendorResults
            filters={{ text: typed, typeId: filter === "all" ? null : filter }}
            party={party}
            isPlanned={isPlanned}
            onAdd={addOffer}
          />
          {isTypedPlanned && <p className="text-sm text-muted">{t.alreadyPlanned}</p>}
          {typed && (
            <div className="flex flex-wrap gap-2">
              {!isTypedPlanned && (
                <OwnIdeaButtons
                  eventId={eventId}
                  name={typed}
                  types={types}
                  pending={pending}
                  onlyTypeId={filter === "all" ? null : filter}
                  addToType={addTyped}
                  onAdded={finishTyped}
                />
              )}
              {!hasPlace && filter === "all" && (
                <button type="button" className="btn-secondary max-w-full py-2" onClick={() => setFilter("place")}>
                  <span className="min-w-0 break-words">{t.searchPlaces(typed)}</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
      <p role="status" className="text-sm text-muted empty:hidden">
        {added && t.added(added)}
      </p>
    </div>
  );
}
