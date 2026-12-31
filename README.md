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

`npm run dev` refuses to start if `NEXT_PUBLIC_SUPABASE_URL` is not a local address. `npm run start:dev` does the same as `npm run dev`.

## Run it against the hosted Supabase

`npm run start:prod` runs your code, with hot reload, against the hosted project at http://localhost:3300. **Everything you create, change or delete there is real.** Migrations you haven't pushed are missing there.

1. Copy `.env.hosted.example` to `.env.hosted` and fill in the hosted project's URL and publishable key. Other values still come from `.env.local`.
2. In the hosted project, under **Authentication > URL Configuration**, add `http://localhost:3300/auth/callback` to the redirect URLs. Otherwise sign-in sends you to the deployed site.
3. To import Google contacts, also add `http://localhost:3300/contacts/google/callback` as an authorized redirect URI in the Google OAuth client.

Stop `npm run dev` first, because only one of them can run at a time. They share the login cookie, so you may have to sign in again when you switch.

## Set up place search

The **Place** field suggests venues and addresses from Google. Without a key it still accepts typed text.

A venue chosen there also becomes a vendor of the type **Place**, shared by everyone who picks it, and an idea of the party, where people add what it charges. An address or typed text is only saved as the party's place. `set_event_place` does all of this in the database. It matches vendors by Google's place ID, and otherwise by name and city.

1. In a Google Cloud project with billing turned on, enable **Places API (New)**.
2. Create an API key and restrict it to **Places API (New)**. The key is only used on the server, so don't add a website restriction.
3. Set `GOOGLE_PLACES_API_KEY` in `.env.local`, and in your hosting provider when you deploy. Never give it a `NEXT_PUBLIC_` prefix.

Google charges for usage beyond its free allowance, so set a quota on the API.

## Set up Google contacts import

**Contacts > Import from Google** copies the contacts of any Google account the user picks. It uses the same OAuth client as Google sign-in, and also works for people who sign in by email. The button only shows when the client is set.

1. In the Google Cloud project of the OAuth client, enable the **People API**.
2. In the OAuth client, add `http://localhost:3200/contacts/google/callback` as an authorized redirect URI, and `<your site>/contacts/google/callback` for the hosted app.
3. On the consent screen, add the scope `https://www.googleapis.com/auth/contacts.readonly`. While the app is in testing, also add each person who will import as a test user.
4. Set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in `.env.local`, and in your hosting provider when you deploy.

Google treats this scope as sensitive, so it must verify the app before you open it to the public.

The import runs once and no Google token is stored. Importing again adds new contacts and updates the name, phone and email of the ones imported before. It never deletes anyone, and a contact removed here comes back if it is still in Google.

## Languages and currency

The app is in Spanish until someone picks English at the bottom of a page, which is remembered in a cookie. New parties and vendors start in Mexican pesos. Amounts are written like `$4,800.50` in both languages, and dollars or other pesos add their code, as in `$4,800.50 USD`.

Texts live in `src/i18n/messages`, with one Spanish and one English file per area. Add a text to the Spanish file first: the type check fails until the English one has it too. Pages are in `src/app/[lang]`, but addresses don't show the language, because `src/proxy.ts` adds it.

Sign-in emails use `supabase/templates/sign-in.html`. Locally, run `npm run db:stop` and `npm run db:start` after changing it. For the hosted project, paste it in Supabase under **Authentication > Emails**, in both **Confirm signup** and **Magic link**, with the subjects from `supabase/config.jsonc`.

## Vendors

Ideas come only from vendors that people add. To show a paid vendor first, set `promoted_until` in the `vendors` table to the date its promotion ends. To take a vendor out of the app, set `hidden` to `true`.

Anyone signed in can fill in a vendor's missing details and add offers. Changes to details that are already there wait for a moderator, unless the vendor's creator makes them.

What a vendor sells is priced per item, per person or by group size. A party keeps the price from when the item was added, and only adds up prices in its own currency. The vendor's creator, or whoever added the offer, can change its price.

Offers with a `price_from` are from before that. It is shown as "From", but not added to any total.

Moderators see a "Moderation" link in the header, where they approve new vendor types, decide on suggested changes and undo additions. To make someone a moderator in one environment, add their user ID to the `moderators` table.

To make someone a moderator in every environment, even before they sign up, add a migration with the hash of their email. It applies when they confirm their email. For accounts that already exist, also repeat the last statement of `20261229150000_moderator_emails.sql`. To get the hash, run this in the SQL editor:

```sql
select public.hash_email('someone@example.com');
```

Keep **Confirm email** turned on in the hosted project, under **Authentication > Sign In / Providers > Email**. Without it, anyone could sign up with a listed address and become a moderator.

## Items

In every step, each idea can list its items: what you have in mind for the party, or already agreed on with the vendor. An item has a description, a price once you know it, and an optional security deposit. They can be anything, and don't change what the vendor offers in the app.

Once every item has a price, their total replaces the price in the Decide step, which comes back if you remove them all. Until then the estimate stays, unless the priced items already cost more, and the idea counts as "without a price". Items live in the `agreed_items` table.

The deposit is on top of the price and isn't a cost, because it comes back. It is only what the vendor asks for: record it as a payment once you hand it over.

## Payments

Each idea has its payments, in the party's currency, in the Decide and Plan steps. A commission is added on top of the amount. Taking an idea out of the plan marks its payments as lost, and they still count as spent. An idea with payments can't be deleted.

A payment can include a security deposit, for a part or all of it. That part isn't a cost while it should come back. It is listed under "Security deposits to get back", which asks for it from a day after the party starts. Whatever the vendor keeps becomes a cost.

Receipts are pictures or PDFs of up to 10 MB in the private `payment-attachments` storage bucket. The browser sends them straight to storage, and `/api/attachments/<id>` opens them for the party's planners.

## Run the tests

- `npm test` runs the unit and integration tests.
- `npm run test:e2e` runs the browser tests at desktop and mobile sizes. It needs the local Supabase stack, and starts the app if it isn't running. Run `npx playwright install chromium` once first.

## Change the database

1. Run `npx supabase migration new <name>` and write the SQL in the new file.
2. Run `npm run db:reset` and test locally.
3. To release it, run `npx supabase link --project-ref <project-ref>` once, then `npx supabase db push --remote`. This is the step that changes the hosted project. It asks for the database password.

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

- Row-level security limits each account to its own parties and the ones it collaborates on.
- Collaborators join from the `/join/…` link, after signing in. They can edit everything except deleting the party or removing people. Removing someone replaces the link.
- Guests have no account. The `get_invitation` and `submit_rsvp` database functions check the token in their link. Anyone with a link can use it.
- The schema is in `supabase/migrations`. Update `src/lib/database.types.ts` when it changes.
