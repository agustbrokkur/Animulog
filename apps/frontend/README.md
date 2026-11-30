# Animulog frontend

The React app for Animulog. For setup, running both apps and where the data lives, see the [root README](../../README.md).

## Stack

- **React 19** + **TypeScript**, built with **Vite**
- **TanStack Query** for server state: the whole library is one cached query (`["animu"]`)
- **styled-components** for styling, **lucide-react** for icons
- **react-router** for pages, **sonner** for toasts, **fuse.js** for fuzzy search, **recharts** for statistics

## Scripts

Run these from this folder, or from the repo root with `-w animulog-frontend`:

| Script | What it does |
|--------|--------------|
| `npm run dev` | Dev server on <http://localhost:5173> |
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Vitest, once (tests are the `*.test.ts` files next to the code) |
| `npm run preview` | Serves the built `dist/` |

The API address comes from `VITE_API_URL` in `.env` (default `http://localhost:3001/api`).

## Layout

```
src/
  pages/        one component per route (App.tsx lists the routes)
  components/
    entry/      entry cards in grid, list and detail views, the side panel, the entry page
    layout/     app shell: sidebar, toolbar, filter/sort/view controls, entry menus
    source/     the AniList match picker
    statistics/ charts and stat cards
    ui/         shared dialogs, the cover viewer
  hooks/        data hooks (useAnime, useSources, useSettings) and UI hooks
  services/     API calls; every request goes through request() in api.ts
  context/      the entry side panel's provider
  types/        display details (colours, icons, sort menu labels) and the filter menu's state; the data types are in @animulog/shared
  utils/        filtering, sorting, statistics, error toasts
```

## How data flows

- **Reading:** `useAnimu()` loads the whole library once and every page works from that cache.
- **Writing:** each change is a mutation hook in `hooks/useAnime.ts` that calls a function in `services/`. Quick actions update the cache optimistically, then refetch. If the save fails, the change is rolled back and a toast shows the server's message.
- **Errors:** `request()` throws an `ApiError` carrying the server's `message`. The `QueryClient` in `main.tsx` turns failed saves into toasts, and failed loads too while nothing is on screen yet.
