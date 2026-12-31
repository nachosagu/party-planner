"use client";

import { useId } from "react";
import { MAX_PLACE_LENGTH, usePlaceSearch } from "@/hooks/use-place-search";
import { useMessages } from "@/i18n/client";

/**
 * The event's `location` field with Google Places suggestions. Free text such as "My house" stays valid.
 * Also submits `location_place_id`, which is empty unless the text came from a suggestion, and
 * `venue_name`, `venue_address` and `venue_city`, which are empty unless a venue was just chosen.
 */
export function PlaceInput({
  defaultValue = "",
  defaultPlaceId = "",
  searchOnOpen = false,
}: {
  defaultValue?: string;
  defaultPlaceId?: string;
  /** Focuses the field and searches for its text right away. */
  searchOnOpen?: boolean;
}) {
  const { place: t } = useMessages().party;
  const id = useId();
  const search = usePlaceSearch({ value: defaultValue, placeId: defaultPlaceId }, searchOnOpen);
  const { value, placeId, venue, suggestions, active, showList, failed, setActive, type, choose, onKeyDown, onBlur } = search;
  return (
    <>
      <div className="field">
        <label htmlFor={id}>{t.label}</label>
        <input type="hidden" name="location_place_id" value={placeId} />
        <input type="hidden" name="venue_name" value={venue?.name ?? ""} />
        <input type="hidden" name="venue_address" value={venue?.address ?? ""} />
        <input type="hidden" name="venue_city" value={venue?.city ?? ""} />
        <div className="relative">
          <input
            id={id}
            className="input w-full"
            name="location"
            value={value}
            maxLength={MAX_PLACE_LENGTH}
            placeholder={t.hint}
            autoComplete="off"
            autoFocus={searchOnOpen}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={`${id}-list`}
            aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
          />
          <div hidden={!showList} className="card absolute inset-x-0 top-full z-10 mt-1 p-1 shadow-lg">
            <ul id={`${id}-list`} role="listbox" aria-label={t.results}>
              {suggestions.map((place, i) => (
                <li
                  key={place.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`cursor-pointer rounded-lg px-3 py-2 break-words ${i === active ? "bg-line" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  // Keeps focus in the field, so blur doesn't close the list before the click.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(place)}
                >
                  {place.main}
                  {place.secondary && <span className="block font-normal text-muted">{place.secondary}</span>}
                </li>
              ))}
            </ul>
            {/* Google requires this exact attribution, in one of its approved colors, next to its results. */}
            <p
              translate="no"
              className="px-3 py-1 text-right text-xs font-normal whitespace-nowrap text-[light-dark(#5e5e5e,#ffffff)]"
            >
              Google Maps
            </p>
          </div>
        </div>
        <p role="status" className="font-normal text-muted empty:hidden">
          {failed && t.failed}
        </p>
      </div>
    </>
  );
}
