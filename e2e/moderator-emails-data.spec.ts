import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
import { expect, test as base } from "./fixtures";

interface Fixtures {
  /** Skips row-level security, like someone working directly in the database. */
  readonly admin: SupabaseClient<Database>;
  /** Puts an email nobody else uses on the list of moderators. */
  readonly listEmail: () => Promise<string>;
  /** Creates an account and returns its ID. */
  readonly signUp: (email: string, confirmed: boolean) => Promise<string>;
}

const newEmail = (): string => `e2e-${crypto.randomUUID()}@example.com`;

const test = base.extend<Fixtures>({
  admin: async ({ local }, provide) => {
    await provide(createClient<Database>(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } }));
  },
  listEmail: async ({ admin }, provide) => {
    const hashes: string[] = [];
    await provide(async () => {
      const email = newEmail();
      const email_hash = createHash("sha256").update(email).digest("hex");
      hashes.push(email_hash);
      const { error } = await admin.from("moderator_emails").insert({ email_hash, label: "e2e" });
      expect(error).toBeNull();
      return email;
    });
    for (const hash of hashes) await admin.from("moderator_emails").delete().eq("email_hash", hash);
  },
  signUp: async ({ admin }, provide) => {
    const ids: string[] = [];
    await provide(async (email, confirmed) => {
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: confirmed });
      if (error) throw error;
      ids.push(data.user.id);
      return data.user.id;
    });
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  },
});

const isModerator = async (admin: SupabaseClient<Database>, id: string): Promise<boolean> => {
  const { data, error } = await admin.from("moderators").select("user_id").eq("user_id", id);
  expect(error).toBeNull();
  return data?.length === 1;
};

test("a listed email becomes a moderator when it is confirmed, not before", async ({ admin, listEmail, signUp }) => {
  const id = await signUp(await listEmail(), false);
  expect(await isModerator(admin, id), "before confirming").toBe(false);

  const confirmed = await admin.auth.admin.updateUserById(id, { email_confirm: true });

  expect(confirmed.error).toBeNull();
  expect(await isModerator(admin, id), "after confirming").toBe(true);
});

test("a listed email counts however it is capitalised, and others do not count", async ({ admin, listEmail, signUp }) => {
  const listed = await signUp((await listEmail()).toUpperCase(), true);
  const other = await signUp(newEmail(), true);

  expect(await isModerator(admin, listed)).toBe(true);
  expect(await isModerator(admin, other)).toBe(false);
});

test("no user can read or change the list", async ({ createUser }) => {
  const user = await createUser();

  const read = await user.db.from("moderator_emails").select("email_hash");
  const added = await user.db.from("moderator_emails").insert({ email_hash: "0".repeat(64), label: "me" });

  for (const { error } of [read, added]) expect(error?.code).toBe("42501");
});
