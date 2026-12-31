import { execSync } from "node:child_process";
import { expect, test as base, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/database.types";
import type { Pricing } from "../src/utils/pricing";
import { AUTH_COOKIE } from "../src/lib/supabase/auth-cookie";

const statusSchema = z.object({ API_URL: z.string(), PUBLISHABLE_KEY: z.string(), SECRET_KEY: z.string(), MAILPIT_URL: z.string() });
type LocalSupabase = z.infer<typeof statusSchema>;

export interface TestUser {
  readonly email: string;
  /** Queries the database as this user, under row-level security. */
  readonly db: SupabaseClient<Database>;
  readonly cookies: ReadonlyArray<{ name: string; value: string }>;
}

interface Fixtures {
  /** Creates a throwaway account. It is deleted with all its data after the test. */
  readonly createUser: () => Promise<TestUser>;
  /** The account `page` is signed in with. */
  readonly user: TestUser;
  /** Marks a vendor as paid until a date, which no user can do. */
  readonly promote: (vendorId: string, until: string) => Promise<void>;
  /** Lets a user review types, which is only done in the database. */
  readonly makeModerator: (user: TestUser) => Promise<void>;
  /** Adds this many throwaway collaborators to a party. */
  readonly fillCollaborators: (eventId: string, count: number) => Promise<void>;
  /** A type name nobody else uses. Whatever it became is deleted after the test. */
  readonly newTypeName: (prefix?: string) => string;
  /** Opens a browser window signed in as another user. */
  readonly openAs: (user: TestUser) => Promise<Page>;
  /** Waits for the sign-in email and returns its link. */
  readonly signInLink: (email: string) => Promise<string>;
}

export const test = base.extend<Fixtures, { local: LocalSupabase }>({
  local: [
    async ({}, provide) => {
      // Always the stack on this computer, never the hosted project.
      const output = execSync("npx supabase status -o json", { stdio: ["ignore", "pipe", "ignore"] }).toString();
      await provide(statusSchema.parse(JSON.parse(output)));
    },
    { scope: "worker" },
  ],
  createUser: async ({ local }, provide) => {
    const admin = createClient(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });
    const ids: string[] = [];
    await provide(async () => {
      const credentials = { email: `e2e-${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
      const created = await admin.auth.admin.createUser({ ...credentials, email_confirm: true });
      if (created.error) throw created.error;
      ids.push(created.data.user.id);

      const jar = new Map<string, string>();
      const db = createServerClient<Database>(local.API_URL, local.PUBLISHABLE_KEY, {
        cookieOptions: { name: AUTH_COOKIE },
        cookies: {
          getAll: () => [...jar].map(([name, value]) => ({ name, value })),
          setAll: (cookies) => cookies.forEach(({ name, value }) => jar.set(name, value)),
        },
      });
      const { error } = await db.auth.signInWithPassword(credentials);
      if (error) throw error;
      return { email: credentials.email, db, cookies: [...jar].map(([name, value]) => ({ name, value })) };
    });
    for (const id of ids) {
      // Vendors stay in the catalogue when their creator leaves, so they are deleted on their own.
      await admin.from("events").delete().eq("owner_id", id);
      await admin.from("vendors").delete().eq("created_by", id);
      await admin.auth.admin.deleteUser(id);
    }
  },
  promote: async ({ local }, provide) => {
    const admin = createClient(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });
    await provide(async (vendorId, until) => {
      const { error } = await admin.from("vendors").update({ promoted_until: until }).eq("id", vendorId);
      if (error) throw error;
    });
  },
  makeModerator: async ({ local }, provide) => {
    const admin = createClient(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });
    await provide(async ({ email, db }) => {
      const { data } = await db.auth.getUser();
      const { error } = await admin.from("moderators").insert({ user_id: data.user?.id ?? "" });
      if (error) throw new Error(`Could not make ${email} a moderator: ${error.message}`);
    });
  },
  fillCollaborators: async ({ local }, provide) => {
    const admin = createClient<Database>(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });
    const ids: string[] = [];
    await provide(async (eventId, count) => {
      for (let i = 0; i < count; i++) {
        const { data, error } = await admin.auth.admin.createUser({ email: `e2e-${crypto.randomUUID()}@example.com` });
        if (error) throw error;
        ids.push(data.user.id);
      }
      const people = ids.map((id, i) => ({ event_id: eventId, user_id: id, name: `Person ${i}` }));
      const { error } = await admin.from("event_collaborators").insert(people);
      if (error) throw error;
    });
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  },
  newTypeName: async ({ local }, provide) => {
    const admin = createClient(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });
    const ids: string[] = [];
    await provide((prefix = "Fotógrafo") => {
      const id = crypto.randomUUID().slice(0, 8);
      ids.push(id);
      return `${prefix} ${id}`;
    });
    for (const id of ids) {
      await admin.from("vendor_type_proposals").delete().ilike("name", `%${id}%`);
      await admin.from("vendor_types").delete().ilike("name_es", `%${id}%`);
    }
  },
  openAs: async ({ browser, baseURL }, provide) => {
    const contexts: BrowserContext[] = [];
    await provide(async ({ cookies }) => {
      const context = await browser.newContext();
      contexts.push(context);
      await context.addCookies(cookies.map((cookie) => ({ ...cookie, url: baseURL ?? "" })));
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },
  signInLink: async ({ local, request }, provide) => {
    await provide(async (email) => {
      const inbox = `${local.MAILPIT_URL}/api/v1`;
      let id = "";
      await expect(async () => {
        const found = await request.get(`${inbox}/search`, { params: { query: `to:${email}` } });
        const { messages } = z.object({ messages: z.array(z.object({ ID: z.string() })).min(1) }).parse(await found.json());
        id = messages[0]?.ID ?? "";
      }).toPass();
      const message = await request.get(`${inbox}/message/${id}`);
      const { HTML } = z.object({ HTML: z.string() }).parse(await message.json());
      return z.string().parse(/href="([^"]*\/verify[^"]*)"/.exec(HTML)?.[1]).replaceAll("&amp;", "&");
    });
  },
  user: async ({ createUser, context, baseURL }, provide) => {
    const user = await createUser();
    await context.addCookies(user.cookies.map((cookie) => ({ ...cookie, url: baseURL ?? "" })));
    await provide(user);
  },
});

export interface TestVendor {
  readonly id: string;
  readonly name: string;
}

interface VendorSeed {
  readonly offer?: string;
  readonly source?: "store" | "community";
  readonly pricing?: Pricing;
  readonly currency?: string;
}

/** Adds a food vendor with a unique name to the catalogue, created by this user. */
export async function createVendor(user: TestUser, seed: VendorSeed = {}): Promise<TestVendor> {
  const { offer = "Pizza", source = "community", pricing, currency } = seed;
  const name = `Luigi ${crypto.randomUUID().slice(0, 8)}`;
  const vendor = await user.db.from("vendors").insert({ name, city: "Madrid", source, ...(currency && { currency }) }).select("id").single();
  if (vendor.error) throw vendor.error;
  const food = await user.db.from("vendor_types").select("id").eq("name_en", "Food").single();
  if (food.error) throw food.error;
  const added = await user.db
    .from("vendor_offers")
    .insert({ vendor_id: vendor.data.id, type_id: food.data.id, name: offer, ...(pricing && { pricing }) });
  if (added.error) throw added.error;
  return { id: vendor.data.id, name };
}

/** Changes how many people are expected on the guests page, and goes back to the ideas. */
export async function setExpectedGuests(page: Page, { adults, kids = 0 }: { adults: number; kids?: number }): Promise<void> {
  const nav = page.getByRole("navigation", { name: "Party pages" });
  await nav.getByRole("link", { name: "Guests" }).click();
  await expect(page.getByRole("heading", { name: "Guests", level: 1 })).toBeVisible();
  await page.getByLabel("Adults").fill(String(adults));
  await page.getByLabel("Kids").fill(kids === 0 ? "" : String(kids));
  await page.getByLabel("Kids").blur();
  await expect(page.getByText(`${adults + kids} people expected`)).toBeVisible();
  await nav.getByRole("link", { name: "Ideas" }).click();
}

/** Fails on horizontal scrolling and on controls in `area` that are smaller than 44 by 44 pixels. */
export async function expectFitsSmallScreens(page: Page, area: Locator): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "horizontal overflow in pixels").toBeLessThanOrEqual(0);

  const tooSmall = await area.locator("a, button, summary, select, textarea, input:not([type=hidden])").evaluateAll((controls) =>
    controls.flatMap((control) => {
      if (!control.checkVisibility()) return [];
      // Tapping the label around a checkbox or radio button works too.
      const target = control.matches("[type=checkbox], [type=radio]") ? (control.closest("label") ?? control) : control;
      const { width, height } = target.getBoundingClientRect();
      return width < 44 || height < 44 ? [`${control.outerHTML.slice(0, 120)}: ${width}x${height}`] : [];
    }),
  );
  expect(tooSmall, "controls smaller than 44x44").toEqual([]);
}

export { expect };
