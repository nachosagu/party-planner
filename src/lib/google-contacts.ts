import { z } from "zod";

// Reads contacts once, right after the user agrees. The access token is never stored.
// Uses the same Google OAuth client as sign-in. See README.md.

export const GOOGLE_STATE_COOKIE = "google-contacts-state";
const TIMEOUT = 15_000;

export interface GoogleContact {
  readonly google_id: string;
  readonly name: string;
  readonly phone: string;
  readonly email: string;
}

const values = z
  .array(z.object({ value: z.string().default(""), metadata: z.object({ primary: z.boolean().optional() }).optional() }))
  .default([]);
const connectionsSchema = z.object({
  connections: z
    .array(
      z.object({
        resourceName: z.string(),
        names: z.array(z.object({ displayName: z.string().default("") })).default([]),
        organizations: z.array(z.object({ name: z.string().default("") })).default([]),
        phoneNumbers: values,
        emailAddresses: values,
      }),
    )
    .default([]),
  nextPageToken: z.string().optional(),
});
type Person = z.infer<typeof connectionsSchema>["connections"][number];

function googleClient(): { id: string; secret: string } | null {
  const id = process.env.SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID;
  const secret = process.env.SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET;
  return id && secret ? { id, secret } : null;
}

export const isGoogleImportReady = (): boolean => googleClient() !== null;

/** Google's consent page, or null when Google is not set up. */
export function googleConsentUrl({ state, redirectUri }: { state: string; redirectUri: string }): string | null {
  const client = googleClient();
  if (!client) return null;
  const query = new URLSearchParams({
    client_id: client.id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/contacts.readonly",
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

async function google<T>(url: string, init: RequestInit, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`Google answered ${response.status}: ${await response.text()}`);
  return schema.parse(await response.json());
}

const primary = (list: z.infer<typeof values>): string =>
  (list.find((item) => item.metadata?.primary) ?? list[0])?.value.trim() ?? "";

function toContact(person: Person): GoogleContact | null {
  const phone = primary(person.phoneNumbers).slice(0, 50);
  const email = primary(person.emailAddresses).slice(0, 320);
  const name = person.names[0]?.displayName.trim() || person.organizations[0]?.name.trim() || email || phone;
  return name ? { google_id: person.resourceName, name: name.slice(0, 100).trim(), phone, email } : null;
}

export async function fetchGoogleContacts({
  code,
  redirectUri,
}: {
  code: string;
  redirectUri: string;
}): Promise<GoogleContact[]> {
  const client = googleClient();
  if (!client) throw new Error("Google is not set up");
  const { access_token } = await google(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: client.id,
        client_secret: client.secret,
      }),
    },
    z.object({ access_token: z.string() }),
  );

  const contacts: GoogleContact[] = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      personFields: "names,organizations,phoneNumbers,emailAddresses",
      pageSize: "1000",
      ...(pageToken && { pageToken }),
    });
    const page = await google(
      `https://people.googleapis.com/v1/people/me/connections?${query}`,
      { headers: { Authorization: `Bearer ${access_token}` } },
      connectionsSchema,
    );
    contacts.push(...page.connections.flatMap((person) => toContact(person) ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return contacts;
}
