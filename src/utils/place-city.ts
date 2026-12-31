/** Part of an address, as Google returns it. */
export interface AddressComponent {
  readonly longText?: string;
  readonly types?: ReadonlyArray<string>;
}

/** What to use as the city, the best first. Not every place is in what Google calls a locality. */
const CITY_TYPES = [
  "locality",
  "postal_town",
  "administrative_area_level_3",
  "administrative_area_level_2",
  "administrative_area_level_1",
  "country",
] as const;

/** The city of an address, or the smallest larger area it says. Empty when there is none. */
export function placeCity(components: ReadonlyArray<AddressComponent> = []): string {
  for (const type of CITY_TYPES) {
    const city = components.find(({ types, longText }) => longText && types?.includes(type))?.longText;
    if (city) return city;
  }
  return "";
}
