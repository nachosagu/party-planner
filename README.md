# Party Planner

Plan parties with a guest list, RSVP links, to-do and shopping lists, and a budget. Built with Next.js and Supabase.

## Run it locally

You need Docker running. Everything here stays on your computer.

1. Run `npm install`, then `npm run db:start`.
2. Copy `.env.example` to `.env.local` and add the publishable key that `npx supabase status` shows.
3. Run `npm run dev` and open http://localhost:3200.
4. Sign in with any email address. The message arrives in the local inbox at http://localhost:55324, not in real email. For Google, see [Set up sign-in](#set-up-sign-in).

| Local service | Address |
| --- | --- |
| App | http://localhost:3200 |
| Supabase API | http://127.0.0.1:55321 |
| Database | port 55322 |
| Supabase Studio | http://localhost:55323 |
| Email inbox | http://localhost:55324 |

`npm run db:stop` stops the stack and keeps its data. `npm run db:reset` erases the local data and applies all migrations again.

`npm run dev` refuses to start if `NEXT_PUBLIC_SUPABASE_URL` is not a local address.

## Set up place search

The **Place** field suggests venues and addresses from Google. Without a key it still accepts typed text.

1. In a Google Cloud project with billing turned on, enable **Places API (New)**.
2. Create an API key and restrict it to **Places API (New)**. The key is only used on the server, so don't add a website restriction.
3. Set `GOOGLE_PLACES_API_KEY` in `.env.local`, and in your hosting provider when you deploy. Never give it a `NEXT_PUBLIC_` prefix.

Google charges for usage beyond its free allowance, so set a quota on the API.

## Change the database

1. Run `npx supabase migration new <name>` and write the SQL in the new file.
2. Run `npm run db:reset` and test locally.
3. To release it, run `npx supabase link --project-ref <project-ref>` once, then `npx supabase db push`. This is the step that changes the hosted project. It asks for the database password.

## Deploy

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the hosted project's values in your hosting provider. The app never uses the database password. Keep it in `.env`, which git ignores.

## Set up sign-in

These steps are for the hosted project. In Supabase, under **Authentication > URL Configuration**, set the site URL and add `<your site>/auth/callback` to the redirect URLs.

For Google:

1. In Google Cloud, create an OAuth client of type **Web application**.
2. Add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. In Supabase, under **Authentication > Sign In / Providers**, turn on Google and paste the client ID and secret.

To use Google locally too:

1. In the same OAuth client, add `http://127.0.0.1:55321/auth/v1/callback` as another authorized redirect URI.
2. Add `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` to `.env`.
3. In `supabase/config.jsonc`, set `auth.external.google.enabled` to `true`.
4. Run `npm run db:stop`, then `npm run db:start`.

The login page shows the Google button only when Google is turned on.

Email links work without Google, but Supabase's built-in email service is only meant for testing. Add your own SMTP server before inviting other people to sign up.

## How access works

- Row-level security limits each account to its own parties.
- Guests have no account. The `get_invitation` and `submit_rsvp` database functions check the token in their link. Anyone with a link can use it.
- The schema is in `supabase/migrations`. Update `src/lib/database.types.ts` when it changes.
