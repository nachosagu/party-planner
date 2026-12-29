import { expect, test, type TestUser } from "./fixtures";

const BUCKET = "payment-attachments";
const PNG = { contentType: "image/png" };

interface Party {
  readonly eventId: string;
  readonly itemId: string;
}

async function createParty(user: TestUser): Promise<Party> {
  const event = await user.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  if (event.error) throw event.error;
  const item = await user.db.from("event_items").insert({ event_id: event.data.id, name: "Cake" }).select("id").single();
  if (item.error) throw item.error;
  return { eventId: event.data.id, itemId: item.data.id };
}

const payment = ({ eventId, itemId }: Party) =>
  ({ event_id: eventId, item_id: itemId, amount: 300, method: "cash", paid_on: "2026-12-01" }) as const;

async function addPayment(user: TestUser, party: Party): Promise<string> {
  const { data, error } = await user.db.from("payments").insert(payment(party)).select("id").single();
  if (error) throw error;
  return data.id;
}

async function join(user: TestUser, owner: TestUser, { eventId }: Party): Promise<void> {
  const { data } = await owner.db.from("events").select("collaborator_token").eq("id", eventId).single();
  const { error } = await user.db.rpc("join_event", { p_token: data?.collaborator_token ?? "", p_name: "Ana" });
  if (error) throw error;
}

test("only the party's planners reach its payments and files", async ({ createUser }) => {
  const [owner, ana, stranger] = [await createUser(), await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(ana, owner, party);
  const id = await addPayment(owner, party);
  const path = `${party.eventId}/${id}/${crypto.randomUUID()}`;
  const upload = (user: TestUser, to: string) => user.db.storage.from(BUCKET).upload(to, Buffer.from("x"), PNG);
  const attach = (user: TestUser) =>
    user.db.from("payment_attachments").insert({ event_id: party.eventId, payment_id: id, name: "a.png" });

  expect((await stranger.db.from("payments").select("id").eq("id", id)).data).toEqual([]);
  expect((await stranger.db.from("payments").insert(payment(party))).error?.code).toBe("42501");
  expect((await attach(stranger)).error?.code).toBe("42501");
  expect((await upload(stranger, path)).error).not.toBeNull();
  expect((await upload(ana, path)).error).toBeNull();
  expect((await stranger.db.storage.from(BUCKET).download(path)).error).not.toBeNull();
  expect((await stranger.db.storage.from(BUCKET).createSignedUrl(path, 60)).error).not.toBeNull();
  await stranger.db.storage.from(BUCKET).remove([path]);

  expect((await owner.db.storage.from(BUCKET).download(path)).error).toBeNull();
  expect((await attach(ana)).error).toBeNull();
  expect((await ana.db.from("payments").select("id").eq("id", id)).data).toHaveLength(1);
  expect((await ana.db.storage.from(BUCKET).remove([path])).data).toHaveLength(1);
});

test("refuses files of other kinds or without a payment", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  const id = await addPayment(user, party);
  const upload = (paymentId: string, contentType: string, size = 1) =>
    user.db.storage
      .from(BUCKET)
      .upload(`${party.eventId}/${paymentId}/${crypto.randomUUID()}`, Buffer.alloc(size), { contentType });

  expect((await upload(id, "text/html")).error).not.toBeNull();
  expect((await upload(id, "image/png", 10 * 1024 * 1024 + 1)).error).not.toBeNull();
  expect((await upload(crypto.randomUUID(), "image/png")).error).not.toBeNull();
  expect((await upload(id, "application/pdf")).error).toBeNull();
});

test("refuses payments that make no sense", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  const wrong: ReadonlyArray<Record<string, unknown>> = [
    { amount: 0 },
    { amount: -1 },
    { commission: -1 },
    { commission: 0, commission_by: "bank" },
    { deposit: 301 },
    { deposit: -1 },
    { deposit: 100, deposit_returned: 101 },
    { labels: [""] },
    { labels: ["x".repeat(51)] },
    { labels: Array.from({ length: 11 }, (_, i) => `Label ${i}`) },
  ];

  for (const values of wrong) {
    const { error } = await user.db.from("payments").insert({ ...payment(party), ...values });
    expect(error?.code, JSON.stringify(values)).toBe("23514");
  }
  const card = await user.db.from("payments").insert({ ...payment(party), method: "card" as "cash" });
  expect(card.error?.code).toBe("22P02");
});

test("a payment belongs to an idea of the same party, and stays there", async ({ createUser }) => {
  const user = await createUser();
  const [party, other] = [await createParty(user), await createParty(user)];

  const mixed = await user.db.from("payments").insert({ ...payment(party), item_id: other.itemId });
  const id = await addPayment(user, party);
  const moved = await user.db.from("payments").update({ item_id: other.itemId, event_id: other.eventId }).eq("id", id);

  expect(mixed.error?.code).toBe("23503");
  expect(moved.error?.code).toBe("42501");
});

test("cancelling an idea loses its payments, except what is only a deposit", async ({ createUser }) => {
  const [user, stranger] = [await createUser(), await createUser()];
  const party = await createParty(user);
  const paid = await addPayment(user, party);
  const deposit = await user.db.from("payments").insert({ ...payment(party), deposit: 300 }).select("id").single();
  const statuses = async () => {
    const { data } = await user.db.from("payments").select("id, status").eq("event_id", party.eventId);
    return Object.fromEntries((data ?? []).map((row) => [row.id, row.status]));
  };

  await stranger.db.rpc("cancel_item", { p_item_id: party.itemId });
  expect(await statuses()).toEqual({ [paid]: "paid", [deposit.data?.id ?? ""]: "paid" });
  expect((await user.db.rpc("cancel_item", { p_item_id: party.itemId })).error).toBeNull();

  expect(await statuses()).toEqual({ [paid]: "lost", [deposit.data?.id ?? ""]: "paid" });
  const item = await user.db.from("event_items").select("kept").eq("id", party.itemId).single();
  expect(item.data?.kept).toBe(false);
});

test("an idea with payments can't be deleted, but its party can", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  await addPayment(user, party);

  const item = await user.db.from("event_items").delete().eq("id", party.itemId);
  expect(item.error?.code).toBe("23503");

  expect((await user.db.from("events").delete().eq("id", party.eventId)).error).toBeNull();
  expect((await user.db.from("payments").select("id").eq("event_id", party.eventId)).data).toEqual([]);
});

test("deleting a party also deletes its files, but not when a collaborator tries", async ({ page, user, createUser, openAs }) => {
  const ana = await createUser();
  const party = await createParty(user);
  await join(ana, user, party);
  const id = await addPayment(user, party);
  const attachment = await user.db
    .from("payment_attachments")
    .insert({ event_id: party.eventId, payment_id: id, name: "a.png" })
    .select("id")
    .single();
  const folder = `${party.eventId}/${id}`;
  const path = `${folder}/${attachment.data?.id}`;
  expect((await user.db.storage.from(BUCKET).upload(path, Buffer.from("x"), PNG)).error).toBeNull();

  const stranger = await openAs(await createUser());
  expect((await stranger.request.get(`/api/attachments/${attachment.data?.id}`)).status()).toBe(404);
  const hers = await openAs(ana);
  expect((await hers.request.get(`/api/attachments/${attachment.data?.id}`)).status()).toBe(200);
  await hers.goto(`/events/${party.eventId}`);
  await hers.getByText("Edit party").click();
  await expect(hers.getByRole("button", { name: "Delete party" })).toHaveCount(0);

  await page.goto(`/events/${party.eventId}`);
  await page.getByText("Edit party").click();
  const signed = await user.db.storage.from(BUCKET).createSignedUrl(path, 600);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete party" }).click();
  await page.waitForURL("**/events");

  expect((await page.request.get(signed.data?.signedUrl ?? "")).ok()).toBe(false);
});

test("the party's planners edit payments, within the same limits", async ({ createUser }) => {
  const [owner, ana, stranger] = [await createUser(), await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(ana, owner, party);
  const id = await addPayment(owner, party);
  const saved = async () => (await owner.db.from("payments").select("amount, method, labels").eq("id", id).single()).data;
  const values = {
    amount: 500, commission: 5, commission_by: "bank", method: "transfer", paid_on: "2026-11-20", labels: ["Extra"], deposit: 200,
  } as const;

  await stranger.db.from("payments").update({ amount: 1 }).eq("id", id);
  expect(await saved()).toEqual({ amount: 300, method: "cash", labels: [] });
  const edited = await ana.db.from("payments").update({ ...values, labels: [...values.labels] }).eq("id", id);
  expect(edited.error).toBeNull();
  expect(await saved()).toEqual({ amount: 500, method: "transfer", labels: ["Extra"] });

  expect((await owner.db.from("payments").update({ deposit_returned: 150 }).eq("id", id)).error).toBeNull();
  for (const wrong of [{ amount: 0 }, { amount: 199 }, { deposit: 149 }, { labels: [""] }]) {
    const { error } = await owner.db.from("payments").update(wrong).eq("id", id);
    expect(error?.code, JSON.stringify(wrong)).toBe("23514");
  }
});
