import { getMessages } from "@/i18n/server";

/** Links to the place in Google Maps. Shows nothing for a place typed by hand, which may not be on the map. */
export async function MapLink({ location, placeId }: { location: string; placeId: string }) {
  if (!location || !placeId) return null;
  const { place } = (await getMessages()).party;
  const query = new URLSearchParams({ api: "1", query: location, query_place_id: placeId });
  return (
    <a
      href={`https://www.google.com/maps/search/?${query}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center text-sm underline"
    >
      {place.openMap}
    </a>
  );
}
