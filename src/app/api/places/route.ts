import type { NextRequest } from "next/server";
import { LANGUAGE_COOKIE, toLanguage } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { placeCity, type AddressComponent } from "@/utils/place-city";

// Proxies Google Places so the API key stays on the server and only signed-in users can spend its quota.
//   ?q=<text>&session=<uuid>   suggestions while typing
//   ?id=<placeId>&session=<uuid>   full address and city of the chosen suggestion, which ends the billing session

export type PlaceSuggestion = {
  id: string;
  text: string;
  main: string;
  secondary: string;
  /** Businesses and landmarks have a name worth showing before their address. */
  named: boolean;
};

export type PlaceDetails = { address: string; city: string };

type Autocomplete = {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      text: { text: string };
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
      types?: string[];
    };
  }[];
};

const API = "https://places.googleapis.com/v1";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return Response.json({ error: "Sign in first" }, { status: 401 });

  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    console.error("GOOGLE_PLACES_API_KEY is not set. See README.md.");
    return Response.json({ error: "Place search is not set up" }, { status: 503 });
  }

  const params = request.nextUrl.searchParams;
  const id = params.get("id");
  const q = params.get("q")?.trim().slice(0, 300);
  const session = params.get("session") ?? "";
  if ((!id && !q) || !/^[\w-]{1,36}$/.test(session)) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const headers = {
    "Content-Type": "application/json",
    "X-Goog-Api-Key": key,
    "Accept-Language": toLanguage(request.cookies.get(LANGUAGE_COOKIE)?.value),
  };

  try {
    if (id) {
      const place = await google<{ formattedAddress?: string; addressComponents?: AddressComponent[] }>(
        `/places/${encodeURIComponent(id)}?sessionToken=${session}`,
        { headers: { ...headers, "X-Goog-FieldMask": "formattedAddress,addressComponents" } },
      );
      const details: PlaceDetails = { address: place.formattedAddress ?? "", city: placeCity(place.addressComponents) };
      return Response.json(details);
    }

    const found = await google<Autocomplete>("/places:autocomplete", {
      method: "POST",
      headers,
      body: JSON.stringify({ input: q, sessionToken: session }),
    });
    const suggestions = (found.suggestions ?? []).flatMap(({ placePrediction: p }): PlaceSuggestion[] =>
      p
        ? [
            {
              id: p.placeId,
              text: p.text.text,
              main: p.structuredFormat?.mainText?.text ?? p.text.text,
              secondary: p.structuredFormat?.secondaryText?.text ?? "",
              named: p.types?.some((t) => t === "establishment" || t === "point_of_interest") ?? false,
            },
          ]
        : [],
    );
    return Response.json({ suggestions });
  } catch (error) {
    console.error("Google Places request failed:", error);
    return Response.json({ error: "Place search failed" }, { status: 502 });
  }
}

async function google<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(API + path, { ...init, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  return response.json();
}
