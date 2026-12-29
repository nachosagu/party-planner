import { execSync } from "node:child_process";
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/database.types";
import { AUTH_COOKIE } from "../src/lib/supabase/auth-cookie";

const statusSchema = z.object({ API_URL: z.string(), PUBLISHABLE_KEY: z.string(), SECRET_KEY: z.string() });
type LocalSupabase = z.infer<typeof statusSchema>;

export interface TestUser {
  /** Queries the database as this user, under row-level security. */
  readonly db: SupabaseClient<Database>;
  readonly cookies: ReadonlyArray<{ name: string; value: string }>;
}

interface Fixtures {
  /** Creates a throwaway account. It is deleted with all its data after the test. */
  readonly createUser: () => Promise<TestUser>;
  /** The account `page` is signed in with. */
  readonly user: TestUser;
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
      return { db, cookies: [...jar].map(([name, value]) => ({ name, value })) };
    });
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  },
  user: async ({ createUser, context, baseURL }, provide) => {
    const user = await createUser();
    await context.addCookies(user.cookies.map((cookie) => ({ ...cookie, url: baseURL ?? "" })));
    await provide(user);
  },
});

/** Fails on horizontal scrolling and on controls in `area` that are smaller than 44 by 44 pixels. */
export async function expectFitsSmallScreens(page: Page, area: Locator): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "horizontal overflow in pixels").toBeLessThanOrEqual(0);

  const tooSmall = await area.locator("a, button, summary, select, input:not([type=hidden])").evaluateAll((controls) =>
    controls.flatMap((control) => {
      if (!control.checkVisibility()) return [];
      // Tapping the label around a checkbox works too.
      const target = control.matches("[type=checkbox]") ? (control.closest("label") ?? control) : control;
      const { width, height } = target.getBoundingClientRect();
      return width < 44 || height < 44 ? [`${control.outerHTML.slice(0, 120)}: ${width}x${height}`] : [];
    }),
  );
  expect(tooSmall, "controls smaller than 44x44").toEqual([]);
}

export { expect };
