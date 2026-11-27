# DawaiYaad

DawaiYaad turns a photo of a handwritten prescription into a pharmacist-verified medicine schedule with Urdu voice alarms.

A patient (or a caregiver using the patient's account) photographs a prescription. The medicines are read automatically and the patient checks them. The patient then sends the prescription to up to five approved pharmacies. A pharmacist verifies each line, marks stock and prices, and replies. The patient reserves at one pharmacy and collects with a single-use QR code. The schedule becomes local alarms that play an Urdu voice clip at each dose.

Pharmacies sign up with their license documents and only receive requests once an admin has approved them in the web admin panel.

## Repository layout

```
.
├── app/            Expo app (Android, TypeScript, expo-router)
│   ├── src/app/    Routes: (auth), (patient), (pharmacy), alarm
│   ├── src/components, src/theme, src/lib, src/stores, src/types, src/i18n
│   ├── app.config.ts
│   └── eas.json
├── admin-web/      React + Vite admin panel and download page (added later)
├── supabase/
│   ├── migrations/ SQL migrations (schema, RLS, storage, realtime)
│   ├── functions/  Edge Functions (Deno)
│   ├── seed.sql    Medicine catalogue
│   └── config.jsonc
└── scripts/        Small Node helpers (type generation)
```

## Prerequisites

- Node.js 20 or newer and npm
- A hosted Supabase project (we don't run Supabase locally and don't use Docker)
- An Expo account and the EAS CLI (`npm i -g eas-cli`) for Android builds
- An Android phone with USB debugging or the ability to install an APK

## Setup

```bash
# from the repo root
npm install                 # installs the Supabase CLI locally
cd app && npm install && cd ..
```

Environment files:

```bash
cp .env.example .env              # SUPABASE_PROJECT_REF
cp app/.env.example app/.env      # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
```

Link the CLI to the hosted project (one time):

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
```

## Environment variables

| Where | Variable | Notes |
| --- | --- | --- |
| `.env` (root) | `SUPABASE_PROJECT_REF` | Used by `npm run types` |
| `app/.env` | `EXPO_PUBLIC_SUPABASE_URL` | Project URL from Dashboard > Project Settings > API |
| `app/.env` | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public anon key, safe to ship in the app |
| Shell / EAS | `EAS_PROJECT_ID` | Optional, read by `app.config.ts` once the EAS project exists |
| Edge Function secrets | `GEMINI_API_KEY`, `GEMINI_MODEL` | Set with `npx supabase secrets set`, never in `app/` or `admin-web/` |

The service role key is only ever available inside Edge Functions (Supabase injects it). Never put it in the app or the admin website.

## Database

```bash
npm run db:push     # applies supabase/migrations and seed.sql to the linked project
npm run types       # regenerates app/src/types/database.ts from the live schema
```

`app/src/types/database.ts` is hand-written until the project is linked; `npm run types` overwrites it.

To make someone an admin, run this in the Supabase SQL editor after they have signed up:

```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'person@example.com');
```

Admin can never be chosen at sign-up.

## Edge Functions

```bash
npm run deploy                                        # deploys every function
npx supabase functions deploy <name> --use-api        # deploys one function
npx supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=...
```

## Running the app

The app uses native modules (Notifee, camera, audio), so it needs a development build rather than Expo Go.

```bash
cd app
eas build --profile development --platform android   # install the APK on your phone
npm start                                             # starts Metro for the dev client
```

Open the DawaiYaad dev build on the phone and connect to the Metro server (same Wi-Fi, or scan the QR code). After changing `app.config.ts` or adding a native library, build a new development APK.

For a shareable test build:

```bash
eas build --profile preview --platform android
```

Checks before pushing:

```bash
cd app
npx tsc --noEmit
npx expo lint
```

## Review needed before real use

- The medicine list and `demo_price` values in `supabase/seed.sql` are estimates for the demo. A pharmacist should review names, strengths, forms and prices.
- The Urdu alarm text in `app/src/i18n/strings.ts` (and the voice clips that will match it) should be checked by a native speaker.
