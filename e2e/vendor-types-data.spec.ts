import { expect, test, type TestUser } from "./fixtures";

/** Adds a vendor that proposes a type, and returns the vendor's ID. */
async function propose(user: TestUser, typeName: string): Promise<string> {
  const { data, error } = await user.db.rpc("create_vendor", {
    p_source: "community",
    p_name: `Luigi ${crypto.randomUUID().slice(0, 8)}`,
    p_city: "Madrid",
    p_phone: "",
    p_email: "",
    p_currency: "EUR",
    p_offer: "Photo album",
    p_price_from: null,
    p_type_id: null,
    p_proposed_type: typeName,
  });
  expect(error).toBeNull();
  return String(data);
}

const typeOf = async (user: TestUser, vendorId: string): Promise<string | null | undefined> =>
  (await user.db.from("vendor_offers").select("type_id").eq("vendor_id", vendorId).single()).data?.type_id;

/** What a moderator sees of the proposals whose name contains some text, in the order shown. */
async function proposals(moderator: TestUser, text: string) {
  const { data, error } = await moderator.db.rpc("list_type_proposals");
  expect(error).toBeNull();
  return (data ?? []).filter(({ name }) => name.toLowerCase().includes(text.toLowerCase()));
}

const idIn = (name: string): string => name.slice(-8);

test("counts different people, whatever the accents and capitals", async ({ createUser, makeModerator, newTypeName }) => {
  const [ana, ben, moderator] = [await createUser(), await createUser(), await createUser()];
  await makeModerator(moderator);
  const name = newTypeName();

  await propose(ana, name);
  await propose(ana, name.toUpperCase());
  await propose(ben, ` ${name.replace("ó", "o")} `);

  expect(await proposals(moderator, idIn(name))).toMatchObject([{ name, status: "pending", people: 2, vendors: 3 }]);
});

test("lists first what most people propose, not what one person repeats", async ({ createUser, makeModerator, newTypeName }) => {
  const [ana, ben, moderator] = [await createUser(), await createUser(), await createUser()];
  await makeModerator(moderator);
  const group = crypto.randomUUID().slice(0, 8);
  const [repeated, popular] = [newTypeName(`Uno ${group}`), newTypeName(`Dos ${group}`)];

  for (let i = 0; i < 3; i++) await propose(ana, repeated);
  await propose(ana, popular);
  await propose(ben, popular);

  expect((await proposals(moderator, group)).map(({ name }) => name)).toEqual([popular, repeated]);
});

test("gives an approved type to everyone who proposed it, before or after", async ({ createUser, makeModerator, newTypeName }) => {
  const [ana, moderator] = [await createUser(), await createUser()];
  await makeModerator(moderator);
  const name = newTypeName();
  const before = await propose(ana, name);
  expect(await typeOf(ana, before)).toBeNull();
  const [proposal] = await proposals(moderator, idIn(name));

  const approved = await moderator.db.rpc("approve_type_proposal", {
    p_proposal_id: proposal?.id ?? "", p_name_es: name, p_name_en: `${name} EN`,
  });
  const after = await propose(ana, name.toUpperCase());

  expect(approved.error).toBeNull();
  expect(await typeOf(ana, before)).toBe(approved.data);
  expect(await typeOf(ana, after)).toBe(approved.data);
  expect(await proposals(moderator, idIn(name))).toMatchObject([{ status: "approved" }]);
});

test("does not approve a type without both names, or with a name that is taken", async ({ createUser, makeModerator, newTypeName }) => {
  const [ana, moderator] = [await createUser(), await createUser()];
  await makeModerator(moderator);
  const name = newTypeName();
  await propose(ana, name);
  const [proposal] = await proposals(moderator, idIn(name));
  const approve = (p_name_es: string, p_name_en: string) =>
    moderator.db.rpc("approve_type_proposal", { p_proposal_id: proposal?.id ?? "", p_name_es, p_name_en });

  const [blank, taken] = [await approve(name, "  "), await approve("COMÍDA", name)];

  expect(blank.error?.code).toBe("23514");
  expect(taken.error?.code).toBe("23505");
  expect(await proposals(moderator, idIn(name))).toMatchObject([{ status: "pending" }]);
});

test("uses the existing type when someone proposes its name", async ({ createUser }) => {
  const ana = await createUser();
  const food = await ana.db.from("vendor_types").select("id").eq("name_en", "Food").single();

  const vendor = await propose(ana, "comida");

  expect(food.error).toBeNull();
  expect(await typeOf(ana, vendor)).toBe(food.data?.id);
});

test("only moderators can see and decide proposals", async ({ createUser, makeModerator, newTypeName }) => {
  const [ana, moderator] = [await createUser(), await createUser()];
  await makeModerator(moderator);
  const name = newTypeName();
  await propose(ana, name);
  const [proposal] = await proposals(moderator, idIn(name));
  const p_proposal_id = proposal?.id ?? "";
  const { data: me } = await ana.db.auth.getUser();
  const food = await ana.db.from("vendor_types").select("id").eq("name_en", "Food").single();

  const refused = [
    await ana.db.rpc("list_type_proposals"),
    await ana.db.rpc("approve_type_proposal", { p_proposal_id, p_name_es: name, p_name_en: name }),
    await ana.db.rpc("merge_type_proposal", { p_proposal_id, p_type_id: food.data?.id ?? "" }),
    await ana.db.rpc("reject_type_proposal", { p_proposal_id }),
    await ana.db.from("vendor_type_proposals").select("name"),
    await ana.db.from("moderators").insert({ user_id: me.user?.id ?? "" }),
    await ana.db.from("vendor_types").insert({ name_es: name, name_en: name }),
    await ana.db.from("vendor_types").update({ name_en: "Mine" }).eq("name_en", "Food"),
  ];

  expect(refused.map(({ error }) => error?.code)).toEqual(refused.map(() => "42501"));
  expect(await proposals(moderator, idIn(name))).toMatchObject([{ status: "pending" }]);
});

test("keeps the three original types in both languages", async ({ createUser }) => {
  const ana = await createUser();

  const { data } = await ana.db.from("vendor_types").select("name_es, name_en").eq("is_basic", true).order("name_en");

  expect(data).toEqual([
    { name_es: "Entretenimiento", name_en: "Entertainment" },
    { name_es: "Comida", name_en: "Food" },
    { name_es: "Aperitivos", name_en: "Snacks" },
  ]);
});
