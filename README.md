# Digital World API

Backend foundation for **Digital World**, an online phone tycoon game.

## Technology

- NestJS 12 with TypeScript (ES modules)
- Node.js 26 LTS
- npm
- GitHub Actions for build and unit-test checks

Supabase is the planned database and authentication platform. It is **not connected yet**; database access will be added in a later implementation step.

## Requirements

- Node.js 26 or later
- npm (bundled with Node.js)

## Run locally

```bash
npm install
npm run start:dev
```

The API listens on port `3000` by default. Set the `PORT` environment variable when another port is required.

## Deploy on Altare

Configure the app with:

- Runtime: Node.js 26
- Install command: `npm install --include=dev`
- Build command: `npm run build`
- Start command: `npm run start:prod`

The explicit `--include=dev` ensures the NestJS CLI, which is currently a development dependency, is installed for the build.

## Initial endpoint

- `GET /api/health` — confirms that the API process is responding.

Example response:

```json
{
  "status": "ok",
  "service": "digital-world-api",
  "timestamp": "2026-11-28T12:00:00.000Z"
}
```

This is a process-liveness endpoint only. It does not claim that Supabase or any other external dependency is available.

## Useful commands

```bash
npm run start:dev  # Start with watch mode
npm run build      # Compile the application
npm test           # Run unit tests
npm run format     # Format TypeScript source and tests
npm run start:prod # Run the compiled application
```

## Configuration

Copy `.env.example` to `.env` for local settings. Never commit real credentials, API keys, database passwords, or Supabase service-role keys.

## Repository boundary

- `GODOT` contains the Godot game client.
- `API-GODOT` contains this backend.
- Supabase `digitalworld` is the planned persistence and authentication layer.

Gameplay rules, economy logic, multiplayer synchronization, and database schema are intentionally not implemented in this foundation commit.
