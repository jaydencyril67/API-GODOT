# Digital World API

Backend for **Digital World**, an online company-building game.

## Technology

- NestJS 12 with TypeScript (ES modules)
- Node.js 26 LTS
- Supabase Auth and PostgreSQL
- GitHub Actions for build and unit-test checks

## Supabase configuration

Set these environment variables in the API hosting service:

- `SUPABASE_URL` — the Digital World Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY` — the project's publishable key. This key is not a secret; the API uses it with each player's Supabase access token.
- `API_PUBLIC_URL` — the public HTTPS base URL of this API, used for Google OAuth callbacks.
- `PORT` — supplied by the hosting platform, or defaults to 3000.

Do not configure a Supabase secret/service-role key in the game client. This API uses the publishable key plus the player's access token; Supabase Auth verifies the token and PostgreSQL RLS enforces ownership.

## Authentication endpoints

All paths below are prefixed with `/api`.

- `POST /auth/signup` — create an email/password account.
- `POST /auth/signin` — sign in using email/password.
- `POST /auth/refresh` — rotate an expired access token using a refresh token.\n- `POST /auth/signout` — revoke the active Supabase session.\n- `GET /auth/email/confirmed` — confirmation landing page for email verification.
- `POST /auth/google/start` — start Google sign-in; returns a browser authorization URL and a short-lived flow ID.
- `POST /auth/google/link/start` — link Google to the currently signed-in user.
- `GET /auth/google/callback` — OAuth callback. The app polls the result endpoint after the browser completes.
- `GET /auth/google/result/:flowId` — poll and retrieve the completed OAuth result.

Google OAuth uses PKCE. Configure the Google provider in Supabase Auth with the OAuth Client ID and Secret from your Google Cloud project. Add the API callback URL shown in this repository's setup guide to the Supabase Auth redirect allow list. For manual linking of a Google identity to an existing account, enable Supabase manual identity linking.

The email confirmation redirect and Google OAuth callback must be added to the Supabase Auth redirect allow list. The email confirmation page is `https://api-godot.go.altare.global/api/auth/email/confirmed`; the Google callback is `https://api-godot.go.altare.global/api/auth/google/callback`.\n\nThe Google flow state is held in the running API process for up to five minutes. Run one API instance while using this initial flow; multiple instances will require shared flow storage.

## Career endpoints

All career endpoints require `Authorization: Bearer <supabase_access_token>`.

- `POST /careers` — create a player's career.
- `GET /careers/me` — load the authenticated player's career.
- `PUT /careers/me` — save the authenticated player's career snapshot.
- `DELETE /careers/me` — delete the authenticated player's career.

The owner ID is derived from the validated Supabase user, never accepted from the client. Career rows are protected by PostgreSQL Row Level Security.

## Deploy on Altare

Configure the app with:

- Runtime: Node.js 26
- Install command: `npm install --include=dev`
- Build command: `npm run build`
- Start command: `npm run start:prod`

Set all Supabase environment variables above in Altare's application environment settings. Never commit real credentials or secrets.

## Health check

- `GET /api/health` — confirms that the API process is responding only. It does not claim that Supabase is reachable.

## Run locally

```bash
npm install
npm run start:dev
npm run build
npm test
```

## Repository boundary

- `GODOT` contains the native Godot game client.
- `API-GODOT` contains this backend.
- Supabase `digitalworld` stores authenticated player careers.
