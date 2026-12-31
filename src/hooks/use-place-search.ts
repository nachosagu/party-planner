import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import type { PlaceDetails, PlaceSuggestion } from "@/app/api/places/route";

export const MAX_PLACE_LENGTH = 300;
const MIN_SEARCH_LENGTH = 3;

async function getPlaces<T>(params: Record<string, string>, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/places?${new URLSearchParams(params)}`, { signal });
  if (!response.ok) throw new Error(`Place search failed: ${response.status}`);
  return response.json();
}

interface SavedPlace {
  readonly value: string;
  readonly placeId: string;
}

/** A business or landmark from Google, which becomes a vendor when it is saved. */
export interface Venue {
  readonly name: string;
  readonly address: string;
  readonly city: string;
}

interface PlaceSearch extends SavedPlace {
  /** Null for an address, for typed text, and for the saved place until another is chosen. */
  readonly venue: Venue | null;
  readonly suggestions: ReadonlyArray<PlaceSuggestion>;
  /** Index of the highlighted suggestion, or -1. */
  readonly active: number;
  readonly showList: boolean;
  readonly failed: boolean;
  readonly setActive: (index: number) => void;
  readonly type: (text: string) => void;
  readonly choose: (place: PlaceSuggestion) => Promise<void>;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly onBlur: () => void;
}

/** What is typed in the place field, with suggestions from Google. `searchOnOpen` searches for the saved text right away. */
export function usePlaceSearch(saved: SavedPlace, searchOnOpen: boolean): PlaceSearch {
  const [value, setValue] = useState(saved.value);
  const [placeId, setPlaceId] = useState(saved.placeId);
  const [venue, setVenue] = useState<Venue | null>(null);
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
    setVenue(null);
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
    setValue(place.text.slice(0, MAX_PLACE_LENGTH));
    setPlaceId(place.id);
    setVenue(place.named ? { name: place.main, address: place.secondary, city: place.secondary } : null);
    setSuggestions([]);
    close();
    try {
      const { address, city } = await getPlaces<PlaceDetails>({ id: place.id, session: token }, signal);
      if (signal.aborted || !address) return;
      if (place.named) setVenue({ name: place.main, address, city: city || place.secondary });
      setValue((place.named ? `${place.main}, ${address}` : address).slice(0, MAX_PLACE_LENGTH));
    } catch {
      // What the suggestion says is good enough.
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
      const place = suggestions[active];
      if (place) choose(place);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  function onBlur(): void {
    // Stop a search still in progress from opening the list after the user has moved on.
    if (session.current) cancelPending();
    close();
  }

  const showList = open && suggestions.length > 0;
  return { value, placeId, venue, suggestions, active, showList, failed, setActive, type, choose, onKeyDown, onBlur };
}
