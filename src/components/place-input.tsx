"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PlaceSuggestion } from "@/app/api/places/route";
import { useMessages } from "@/i18n/client";

const MAX_LENGTH = 300;
const MIN_SEARCH_LENGTH = 3;

async function getPlaces<T>(params: Record<string, string>, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/places?${new URLSearchParams(params)}`, { signal });
  if (!response.ok) throw new Error(`Place search failed: ${response.status}`);
  return response.json();
}

/**
 * The event's `location` field with Google Places suggestions. Free text such as "My house" stays valid.
 * Also submits `location_place_id`, which is empty unless the text came from a suggestion.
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
  const [value, setValue] = useState(defaultValue);
  const [placeId, setPlaceId] = useState(defaultPlaceId);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);
  // Google bills all typing up to a choice as one session, so the token is replaced after each choice.
  const session = useRef("");

  function cancelPending() {
    clearTimeout(timer.current);
    request.current?.abort();
  }
  useEffect(() => cancelPending, []);

  function startRequest() {
    cancelPending();
    session.current ||= crypto.randomUUID();
    request.current = new AbortController();
    return request.current.signal;
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function type(text: string) {
    setValue(text);
    // Edited text may name somewhere else, so it no longer counts as the chosen place.
    setPlaceId("");
    setActive(-1);
    const q = text.trim();
    if (q.length < MIN_SEARCH_LENGTH) {
      cancelPending();
      setSuggestions([]);
      close();
      return;
    }
    searchSoon(q);
  }

  function searchSoon(q: string) {
    const signal = startRequest();
    timer.current = setTimeout(async () => {
      try {
        const found = await getPlaces<{ suggestions: PlaceSuggestion[] }>({ q, session: session.current }, signal);
        if (signal.aborted) return;
        setSuggestions(found.suggestions);
        setActive(-1);
        setOpen(true);
        setFailed(false);
      } catch {
        if (signal.aborted) return;
        setSuggestions([]);
        close();
        setFailed(true);
      }
    }, 300);
  }

  async function choose(place: PlaceSuggestion) {
    const signal = startRequest();
    const token = session.current;
    session.current = "";
    // Usable right away; the full address replaces it when it arrives, unless the user types again.
    setValue(place.text.slice(0, MAX_LENGTH));
    setPlaceId(place.id);
    setSuggestions([]);
    close();
    try {
      const { address } = await getPlaces<{ address: string }>({ id: place.id, session: token }, signal);
      if (signal.aborted || !address) return;
      setValue((place.named ? `${place.main}, ${address}` : address).slice(0, MAX_LENGTH));
    } catch {
      // The suggestion's own text stays in the field.
    }
  }

  const onOpen = useEffectEvent(() => {
    const q = value.trim();
    if (searchOnOpen && !placeId && q.length >= MIN_SEARCH_LENGTH) searchSoon(q);
  });
  useEffect(() => onOpen(), []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing || suggestions.length === 0) return;
    const count = suggestions.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (event.key === "ArrowDown") setActive((active + 1) % count);
      else setActive(active <= 0 ? count - 1 : active - 1);
    } else if (event.key === "Enter" && open && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  const showList = open && suggestions.length > 0;
  return (
    <div className="field">
      <label htmlFor={id}>{t.label}</label>
      <input type="hidden" name="location_place_id" value={placeId} />
      <div className="relative">
        <input
          id={id}
          className="input w-full"
          name="location"
          value={value}
          maxLength={MAX_LENGTH}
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
          onBlur={() => {
            // Stop a search still in progress from opening the list after the user has moved on.
            if (session.current) cancelPending();
            close();
          }}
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
  );
}
