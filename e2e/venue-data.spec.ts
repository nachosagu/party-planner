import type { EventItemRow, EventRow } from "../src/lib/database.types";
import { expect, test, type TestUser } from "./fixtures";

interface Venue {
  readonly placeId: string;
  readonly name: string;
  readonly city: string;
}

function newVenue(values: Partial<Venue> = {}): Venue {
  const id = crypto.randomUUID().slice(0, 8);
  return { placeId: `venue-${id}`, name: `Retiro Hall ${id}`, city: "Madrid", ...values };
}

async function createParty(user: TestUser): Promise<string> {
  const { data, error } = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", currency: "EUR" })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data?.id ?? "";
}

const setVenue = (user: TestUser, eventId: string, { placeId, name, city }: Venue) =>
  user.db.rpc("set_event_place", {
    p_event_id: eventId,
    p_location: `${name}, Plaza 7, ${city}`,
    p_place_id: placeId,
    p_name: name,
    p_address: `Plaza 7, ${city}`,
    p_city: city,
  });

const setAddress = (user: TestUser, eventId: string, location: string, placeId = "") =>
  user.db.rpc("set_event_place", {
    p_event_id: eventId, p_location: location, p_place_id: placeId, p_name: "", p_address: "", p_city: "",
  });

async function itemsOf(user: TestUser, eventId: string): Promise<ReadonlyArray<EventItemRow>> {
  const { data, error } = await user.db.from("event_items").select("*").eq("event_id", eventId).order("created_at");
  expect(error).toBeNull();
  return data ?? [];
}

async function placeOf(user: TestUser, eventId: string): Promise<Pick<EventRow, "location" | "location_place_id"> | null> {
  return (await user.db.from("events").select("location, location_place_id").eq("id", eventId).single()).data;
}

async function pay(user: TestUser, eventId: string, itemId: string): Promise<void> {
  const payment = { event_id: eventId, item_id: itemId, amount: 100, method: "cash", paid_on: "2027-01-01" } as const;
  expect((await user.db.from("payments").insert(payment)).error).toBeNull();
}

test("adds a venue to the ideas and to the vendors, without a price or items", async ({ createUser }) => {
  const ana = await createUser();
  const party = await createParty(ana);
  const venue = newVenue();

  expect((await setVenue(ana, party, venue)).error).toBeNull();

  const [idea, ...others] = await itemsOf(ana, party);
  expect(others).toEqual([]);
  expect(idea).toMatchObject({ name: venue.name, vendor_name: venue.name, price: null, pricing: null, kept: true, is_place: true });
  const vendor = await ana.db.from("vendors").select("name, city, address, source, currency").eq("id", idea?.vendor_id ?? "").single();
  expect(vendor.data).toEqual({ name: venue.name, city: "Madrid", address: "Plaza 7, Madrid", source: "community", currency: "EUR" });
  const type = await ana.db.from("vendor_types").select("name_es, name_en, is_basic, is_place").eq("id", idea?.type_id ?? "").single();
  expect(type.data).toEqual({ name_es: "Lugar", name_en: "Place", is_basic: false, is_place: true });
  const found = await ana.db.rpc("search_vendor_offers", { p_query: venue.name, p_type_id: idea?.type_id ?? null });
  expect(found.data).toMatchObject([{ vendor_id: idea?.vendor_id, name: venue.name }]);
  expect(await placeOf(ana, party)).toEqual({ location: `${venue.name}, Plaza 7, Madrid`, location_place_id: venue.placeId });
});

test("shares one vendor between everyone who chooses the same venue, even at once", async ({ createUser }) => {
  const [ana, ben] = [await createUser(), await createUser()];
  const parties = [await createParty(ana), await createParty(ben)] as const;
  const venue = newVenue();

  // Google gives each person the name in their own language.
  const renamed = { ...venue, name: `${venue.name} Park` };
  const saved = await Promise.all([setVenue(ana, parties[0], venue), setVenue(ben, parties[1], renamed)]);

  expect(saved.map(({ error }) => error)).toEqual([null, null]);
  const [anas, bens] = [await itemsOf(ana, parties[0]), await itemsOf(ben, parties[1])];
  expect(anas[0]?.vendor_id).toBeTruthy();
  expect(bens[0]?.vendor_id).toBe(anas[0]?.vendor_id);
  expect(bens[0]?.name).toBe(renamed.name);
});

test("uses a vendor with the same name and city, but not one from another city", async ({ createUser }) => {
  const [ana, ben] = [await createUser(), await createUser()];
  const venue = newVenue();
  const food = await ana.db.from("vendor_types").select("id").eq("name_en", "Food").single();
  const vendor = await ana.db.rpc("create_vendor", {
    p_source: "store", p_name: venue.name.toUpperCase(), p_city: "madrid", p_phone: "600 111 222", p_email: "", p_currency: "EUR",
    p_offer: "Dinner", p_pricing: null, p_type_id: food.data?.id ?? null, p_proposed_type: null,
  });
  expect(vendor.error).toBeNull();
  const [party, elsewhere] = [await createParty(ben), await createParty(ben)];

  // Its namesake first, because it must not take the vendor over.
  await setVenue(ben, elsewhere, newVenue({ name: venue.name, city: "Sevilla" }));
  await setVenue(ben, party, venue);

  const [idea] = await itemsOf(ben, party);
  expect(idea).toMatchObject({ vendor_id: vendor.data, vendor_contact: "600 111 222" });
  const [other] = await itemsOf(ben, elsewhere);
  expect(other?.vendor_id).toBeTruthy();
  expect(other?.vendor_id).not.toBe(vendor.data);
});

test("replaces the venue's idea when the place changes, and leaves the rest of the plan alone", async ({ createUser }) => {
  const ana = await createUser();
  const party = await createParty(ana);
  await ana.db.from("event_items").insert({ event_id: party, name: "Cake" });
  await setVenue(ana, party, newVenue());
  const second = newVenue();

  expect((await setVenue(ana, party, second)).error).toBeNull();
  expect((await itemsOf(ana, party)).map(({ name }) => name)).toEqual(["Cake", second.name]);

  expect((await setAddress(ana, party, "My house")).error).toBeNull();
  expect((await itemsOf(ana, party)).map(({ name }) => name)).toEqual(["Cake"]);
  expect(await placeOf(ana, party)).toEqual({ location: "My house", location_place_id: "" });
});

test("keeps the idea and its price when the same place is saved again", async ({ createUser }) => {
  const ana = await createUser();
  const party = await createParty(ana);
  const venue = newVenue();
  await setVenue(ana, party, venue);
  const [idea] = await itemsOf(ana, party);
  await ana.db.from("event_items").update({ price: 300 }).eq("id", idea?.id ?? "");

  // As the party's form does when only something else was changed.
  await setAddress(ana, party, `${venue.name}, Plaza 7, Madrid`, venue.placeId);
  await setVenue(ana, party, venue);

  expect(await itemsOf(ana, party)).toEqual([{ ...idea, price: 300 }]);
});

test("gives a venue from before venues had vendors its vendor when it is chosen again", async ({ createUser }) => {
  const ana = await createUser();
  const party = await createParty(ana);
  const venue = newVenue();
  await setVenue(ana, party, venue);
  const [idea] = await itemsOf(ana, party);
  const before = { vendor_id: null, vendor_name: "", name: "Retiro", price: 300 };
  expect((await ana.db.from("event_items").update(before).eq("id", idea?.id ?? "")).error).toBeNull();

  expect((await setVenue(ana, party, venue)).error).toBeNull();

  expect(await itemsOf(ana, party)).toEqual([{ ...idea, price: 300 }]);
});

test("cancels a venue with payments instead of deleting it", async ({ createUser }) => {
  const ana = await createUser();
  const party = await createParty(ana);
  const venue = newVenue();
  await setVenue(ana, party, venue);
  const [idea] = await itemsOf(ana, party);
  await pay(ana, party, idea?.id ?? "");

  expect((await ana.db.rpc("remove_event_place", { p_event_id: party })).error).toBeNull();

  expect(await itemsOf(ana, party)).toEqual([{ ...idea, kept: false, is_place: false }]);
  expect((await ana.db.from("payments").select("status").eq("event_id", party)).data).toEqual([{ status: "lost" }]);
  expect(await placeOf(ana, party)).toEqual({ location: "", location_place_id: "" });

  // Choosing it again brings the same idea back.
  await setVenue(ana, party, venue);
  expect(await itemsOf(ana, party)).toEqual([idea]);
});

test("makes an idea already in the plan the venue, instead of adding it twice", async ({ createUser }) => {
  const [ana, ben] = [await createUser(), await createUser()];
  const [anas, bens] = [await createParty(ana), await createParty(ben)];
  const venue = newVenue();
  await setVenue(ana, anas, venue);
  const [source] = await itemsOf(ana, anas);
  const { type_id = null, vendor_id = null } = source ?? {};
  await ben.db.from("event_items").insert({ event_id: bens, type_id, vendor_id, name: venue.name, vendor_name: venue.name, price: 250 });

  await setVenue(ben, bens, venue);

  expect(await itemsOf(ben, bens)).toMatchObject([{ vendor_id, price: 250, is_place: true }]);
});

test("lets only the planners change the place", async ({ createUser }) => {
  const [ana, eve] = [await createUser(), await createUser()];
  const party = await createParty(ana);
  const venue = newVenue();
  await setVenue(ana, party, venue);
  const [idea] = await itemsOf(ana, party);

  const refused = [
    await setVenue(eve, party, newVenue()),
    await setAddress(eve, party, "Eve’s house"),
    await eve.db.rpc("remove_event_place", { p_event_id: party }),
    // Only the functions decide which idea is the place, and which vendor a Google place is.
    await ana.db.from("event_items").update({ is_place: false }).eq("id", idea?.id ?? ""),
    await ana.db.rpc("find_or_create_venue" as never),
  ];

  expect(refused.slice(0, 4).map(({ error }) => error?.code)).toEqual(["42501", "42501", "42501", "42501"]);
  expect(refused[4]?.error).not.toBeNull();
  expect(await itemsOf(ana, party)).toEqual([idea]);
});
