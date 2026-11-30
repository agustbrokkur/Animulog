# Animulog

A personal app for keeping track of an anime backlog: what you're watching, what you've finished, and what's still waiting. It runs locally. A small Express server keeps the library in a JSON file, and a React frontend talks to it.

- Entries with status, episode progress, score, notes, tags and favorites
- Sections (e.g. "To Watch", "Watched Shows") and franchises for grouping entries
- Start, finish and drop dates filled in automatically from status changes
- Covers, synopses, studios and genres fetched from AniList
- Statistics, plain-text import/export, and JSON backups

## Prerequisites

- **Node.js 24** (what the project is developed on) and npm
- Windows for `npm run stop` (it uses PowerShell). Everything else is cross-platform.

## Getting started

```sh
npm install      # installs both apps (npm workspaces)
npm run dev      # starts the server and the frontend together
```

Then open <http://localhost:5173>.

| What | Where |
|------|-------|
| Frontend (Vite) | <http://localhost:5173> |
| Server (Express) | <http://localhost:3001>, API under `/api` |

`npm run stop` stops both (`scripts/stop.ps1`). It only stops processes on ports 3001 and 5173 that were started from this folder, so another project's server on those ports is left running.

A fresh clone has no data. On its first request the server creates an empty library containing just the Unsorted section.

## Configuration

The frontend reads the API address from `apps/frontend/.env`:

```sh
VITE_API_URL=http://localhost:3001/api
```

The server's port (3001) is set in `apps/server/src/server.ts`. The frontend origins it accepts (CORS) are listed there too. Everything else (default status, sort and view, auto-backup, the AniList request rate) is on the app's Settings page and is saved to `settings.json`.

## Your data

Everything lives in `apps/server/src/database/`, which git ignores:

| File | Contents |
|------|----------|
| `animu.json` | The library: entries, sections, franchises and relations. See [SCHEMAS.md](apps/server/src/database/SCHEMAS.md). |
| `settings.json` | Settings from the Settings page |
| `backups/` | Backups of `animu.json` |

Writes go to a temporary file first and then replace the real file in one step, so a crash mid-write can't leave a half-written library.

### Backups

- **Manual:** Settings → Backups → **Back up now**.
- **Automatic:** turn on Auto-backup in Settings and choose an interval in hours. The server checks once an hour and makes a backup when the newest backup of any kind is older than the interval. Only the newest automatic backups are kept (10 unless you change "Automatic backups to keep"); older ones are deleted.
- **Restore:** Settings → Backups → **Restore** next to a backup. Before restoring, the server makes a *safety* backup of the current library, so a restore can always be undone.
- **Download / Delete:** buttons next to each backup. Manual and safety backups are only ever deleted this way.
- Backups are named `animu-YYYYMMDDHHMMSSmmm.json` with the creation time in UTC, followed by `-auto` or `-safety` for those kinds (manual backups have no suffix). Only files named that way show up in the app.

Since the data is gitignored, the backups folder is the only copy unless you back it up somewhere else as well.

## Project layout

```
apps/
  frontend/   React + Vite app (see apps/frontend/README.md)
  server/
    src/
      database/   your data (gitignored) and SCHEMAS.md
      models/     id generation
      routes/     the REST API, mounted under /api
      services/   AniList client, batch source fetching, watch-date rules
      utils/      file access, backups, validation
packages/
  shared/     @animulog/shared: the data model, constants and pure helpers both apps import
TODO.md       prioritised work list, with the project's code conventions
```

`@animulog/shared` is the source of truth for the file format and the API's shapes. Both apps import its TypeScript source directly, so there's no build step: a change there is picked up by Vite, by the server (nodemon watches it too) and by both apps' type-checks.

## Development

```sh
npm test                             # runs the tests of both apps and the shared package (Vitest)
npm run lint -w animulog-server
npm run lint -w animulog-frontend
npm run build -w animulog-frontend   # type-checks and builds the frontend
```

Tests sit next to the code they test (`*.test.ts`). Server tests that read or write data use a temporary folder (`src/testUtils/testDatabase.ts`), never your real library.

[TODO.md](TODO.md) holds the work list and the code conventions (arrow functions, descriptive names).
