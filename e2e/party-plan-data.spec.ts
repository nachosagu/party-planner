import { expect, test } from "./fixtures";

test("another account cannot see or change what is in someone else's party", async ({ createUser }) => {
  const [owner, stranger] = await Promise.all([createUser(), createUser()]);
  const event = await owner.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  const pizza = { event_id: event.data?.id ?? "", category: "food", name: "Pizza" } as const;
  const own = await owner.db.from("event_items").insert(pizza);

  const seen = await stranger.db.from("event_items").select("id");
  const added = await stranger.db.from("event_items").insert({ ...pizza, name: "Sushi" });
  await stranger.db.from("event_items").update({ price: 1, vendor_name: "Mine" }).eq("name", "Pizza");
  await stranger.db.from("event_items").delete().eq("name", "Pizza");
  const left = await owner.db.from("event_items").select("name, price, vendor_name");

  expect(own.error).toBeNull();
  expect(seen.data).toEqual([]);
  expect(added.error).not.toBeNull();
  expect(left.data).toEqual([{ name: "Pizza", price: null, vendor_name: "" }]);
});
