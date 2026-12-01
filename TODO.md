# Animulog — Work List

A prioritised list of bugs, fixes, improvements and features, ordered from **most to least important**.
Work top to bottom where you can; the tiers are explained below.

## How to use this file

- `- [ ]` = not done, `- [x]` = done. Tick an item in the same commit that finishes it.
- **IDs are permanent.** Never renumber. New items go at the end of their tier with the next free number (e.g. `B12`).
- If an item is partly done, leave it unticked and add a `> Progress:` line under it saying what's left.
- If an item turns out to be wrong or unwanted, change it to `- [x] ~~title~~` and add a `> Dropped:` line with the reason.
- File paths are relative to the repo root. Line hints (`~L218`) are approximate; they drift as code changes, so search for the function name if the line doesn't match.
- **Picking an item up in a new AI chat:** point the AI at this file and the item ID, e.g. *"Read TODO.md and implement D1. Tick it when done."* Each item is written to be understandable on its own.

### Code conventions

Follow these in all new code, and in code shown in guides:

- **Arrow functions, not `function` declarations:** `export const sortEntries = (entries: Entry[]): Entry[] => { … }`. This covers components, hooks, helpers and services. Classes and their methods stay as they are. Generic arrows in `.tsx` files need a trailing comma (`<Item,>`) so they aren't read as JSX.
- **Descriptive variable names:** `sectionEntryIds`, `downloadLink`, `newer`/`older`, not `ids`, `a`, `tmp`, `e` or `err`.

### Tiers

| Tier | Meaning |
|------|---------|
| **D** — Data safety | Can lose or corrupt library data, or breaks the build. Do these first. |
| **C** — Core | Broken or missing behaviour you'll hit in normal use. |
| **B** — Smaller bugs | Real bugs, but narrower or less frequent. |
| **I** — Foundations | Refactors that make everything after them easier. Best done before the features. |
| **L** — Cleanup | Consistency, hygiene and small gaps. |
| **F** — Features | New functionality (only items that have been agreed on). |

---

## D — Data safety

- [x] **D1 · Changing an entry's franchise can delete another franchise**
  - **Problem:** New franchises get the id `fr_of_<entryId>` (`franchiseIdFor`). If entry A creates franchise "X", entry B joins "X", and A is then moved to a new franchise "Y", the new "Y" reuses the id of "X" and overwrites it. "X" disappears and B is left without a franchise.
  - **Where:** `apps/server/src/routes/entries.ts`, `PUT /:id/franchise` (~L218); `franchiseIdFor` in `apps/server/src/models/ids.ts` (~L47).
  - **Fix:** Create new franchises with `newFranchiseId(Object.keys(data.franchises))`. Remove `franchiseIdFor` once nothing uses it.
  - **Done when:** the A/B/X/Y scenario above leaves "X" intact with B in it.

- [x] **D2 · Backups made in the same minute overwrite each other; restoring can destroy the backup**
  - **Problem:** Backup filenames only go down to the minute (`animu-YYYYMMDDHHMM.json`). Two backups in one minute share a name. Restoring a backup from the current minute first writes the "safety backup" over that same file, so the restore copies the current data back onto itself and the chosen backup is lost.
  - **Where:** `apps/server/src/utils/backup.ts` — `createBackup` (~L15), `restoreBackup` (~L48), `BACKUP_FILENAME` regex.
  - **Fix:** Add seconds and milliseconds to the filename, and refuse to overwrite an existing file (`fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL)`, or add a suffix). ~~Update `BACKUP_FILENAME` so it accepts both the old 12-digit names and the new ones.~~
  > Done differently: the 4 existing 12-digit backups were renamed to the 17-digit format (`00000` appended) instead of supporting both formats, so `BACKUP_FILENAME_PATTERN` only accepts 17 digits. Also fixed: on Windows `copyFileSync` keeps the source file's modified time, so backups showed the wrong date; `createBackup` now sets it with `fs.utimesSync`, and the renamed backups had their modified time set to the time in their name.
  - **Done when:** two backups taken within one second produce two files, and restoring the newest backup works.

- [x] **D3 · Data writes aren't atomic, and data paths depend on the working directory**
  - **Problem:** `writeAnimuData`/`writeSettings` write directly over the file, so a crash or power loss mid-write leaves a truncated `animu.json`. All data paths are `./src/database/...`, so they only work if the server is started from `apps/server`.
  - **Where:** `apps/server/src/utils/fileUtils.ts` (`DATA_FILE`, `SETTINGS_FILE`, `writeAnimuData`, `writeSettings`); `apps/server/src/utils/backup.ts` (`DATA_FILE`, `BACKUP_DIR`).
  - **Fix:** Write to `<file>.tmp`, then `fs.renameSync` it over the real file. Build paths from the module location (`path.join(import.meta.dirname, "../database/...")`), defined once and shared by both files.
  - **Done when:** writes go through a temp file + rename, and the server works when started from the repo root.

- [x] **D4 · Updating an entry saves whatever fields the browser sends**
  - **Problem:** The entry update route spreads the request body straight into storage, so any extra field gets saved. This is already happening: search results add a `displayTitle` field (`useEntrySearch` returns its own `{ ...entry, displayTitle }` copies), and editing an entry reached from a search saves it. One entry in the current data has it. Settings `PUT` and the source `PUT` (which stores AniList's `format` field) have the same problem.
  - **Where:** `apps/server/src/routes/entries.ts` `PUT /:id` (~L131) and `PUT /:id/source` (~L260); `apps/server/src/routes/settings.ts` (~L31); `apps/frontend/src/hooks/useEntrySearch.ts` (~L37, ~L57).
  - **Fix:**
    - Server: build the saved object from an explicit list of allowed fields, the way `POST /entries` already does. Do the same for settings and sources.
    - Frontend: make `useEntrySearch` return the original `Entry` objects rather than its internal search copies.
    - Clean-up: in `readAnimuData`, delete any stray `displayTitle`/`displayCover` keys so the existing bad entry heals itself on its next save.
  - **Done when:** sending an extra field to any of these routes doesn't end up in `animu.json`.
  > Done differently: the clean-up was a one-off script run by hand on `animu.json` instead of code in `readAnimuData`, so nothing is left behind that only mattered once. The entry route became `PATCH` (C4), which rejects unknown fields with a 400 instead of dropping them; the allowed list is `ENTRY_FIELD_CHECKS` / `TIMESTAMP_FIELD_CHECKS` in `validators.ts`. The source and settings routes copy their fields by name.

- [x] **D5 · Folder name casing differs between disk and git — the build breaks on Linux/macOS**
  - **Problem:** Git tracks `apps/frontend/src/components/layout/Sidebar/` and `.../Toolbar/`, but the folders on disk and the imports in `Layout.tsx` (~L3-4) use `sidebar`/`toolbar`. Windows doesn't care; a clone on any case-sensitive system fails to resolve the imports.
  - **Fix:** Rename in git in two steps, because a case-only rename doesn't register on Windows. Shown for Sidebar; do the same for Toolbar:
    `git mv apps/frontend/src/components/layout/Sidebar apps/frontend/src/components/layout/sidebar_tmp`, then `git mv apps/frontend/src/components/layout/sidebar_tmp apps/frontend/src/components/layout/sidebar`.
  - **Done when:** `git ls-files apps/frontend/src/components/layout` shows lowercase `sidebar/` and `toolbar/`.
  > Done differently: `git mv` refused ("source directory is empty") because the folders on disk were already lowercase. Removing the old paths from the index and re-adding the folders from disk recorded the same renames.

---

## C — Core

- [x] **C1 · Applying an AniList match by hand silently fails for some titles**
  - **Problem:** `validateEntrySource` requires a non-empty English title, Japanese title and synopsis. AniList often has no native title or no description for obscure or unreleased entries, so the manual picker's save is rejected with a 400 and nothing tells you. The batch job doesn't validate, so the same match saves fine there.
  - **Where:** `apps/server/src/utils/validators.ts` `validateEntrySource` (~L222-230).
  - **Fix:** Require `japaneseTitle` and `synopsis` to be strings, but allow them to be empty. Keep `englishTitle` required (the mapper already falls back to the romaji title). Error visibility is handled by C5.
  - **Done when:** a candidate with an empty synopsis or native title can be applied from the picker.

- [x] **C2 · Identify "Unsorted" (and other system sections) by a fixed id, not by name**
  - **Problem:**
    - Entries that aren't in any section are folded into the section *labelled* "Unsorted" (`withUnsortedFallback`).
    - Nothing stops you renaming or deleting that section. If you do, new entries created from the Library page or an import stop appearing in any section.
    - The `system` flag is set on 7 sections but has no effect anywhere.
  - **Where:** `apps/server/src/utils/fileUtils.ts` `withUnsortedFallback` (~L45); `apps/server/src/routes/sections.ts` `PUT /:id` and `DELETE /:id`; `systemSectionId()` in `apps/server/src/models/ids.ts`.
  - **Fix:**
    - One-time migration in `readAnimuData`: if no `sec_sys_unsorted` exists, re-key the section labelled "Unsorted" to `systemSectionId("unsorted")` (or create it if it's missing).
    - Make the fallback look the section up by that id.
    - Decide what `system` means; suggested: system sections can be renamed but not deleted. Enforce that on the server and hide the Delete button in the UI.
  - **Why it's better:** the section can be renamed safely, lookups are a direct `sections[id]`, and the frontend can link to or check Unsorted by a known id.
  - **Done when:** renaming Unsorted keeps unsectioned entries showing in it, and deleting a system section is refused.
  > Done: `UNSORTED_SECTION_ID` is in `ids.ts`. The migration ran once on `animu.json`, then was removed; the backups were rewritten by a one-off script instead, so nothing is left behind that only mattered once. The three backups from before the current data model (`animu-20260719…`, `animu-20260801…`, `animuBackup.json`) were left as they are, since the app can't restore them anyway. System sections can be renamed but not deleted: the server refuses with a 400 and the Sections page hides Delete. `system` is no longer part of the create request; the server always creates sections with `system: false`.

- [x] **C3 · Moving an entry between sections should be one request**
  - **Problem:** A move is two separate requests: remove the entry from the old section, then add it to the new one. If the second request fails, the entry is removed from the old section but never added to the new one. The frontend also builds both requests from possibly stale section data.
  - **Where:** `apps/frontend/src/hooks/useAnime.ts` `useMoveEntryToSection` (~L51-66).
  - **Fix:** Add `POST /api/animu/entries/:id/move` with body `{ targetSectionId }`. In a single write, it removes the entry from every manual section and appends it to the target. Point `useMoveEntryToSection` at it, and add an optimistic update like the other mutations have.
  - **Done when:** a move is one request and one file write.
  > Done: the route reads the stored data, not the Unsorted fallback, so moving an entry that only appears in Unsorted no longer stores it in Unsorted as well. `sectionsAfterMove` in `useAnime.ts` applies the same rule to the cache for the optimistic update. The callers no longer pass `sections`.

- [x] **C4 · Partial updates (PATCH) instead of sending the whole entry**
  - **Problem:** Every quick action (progress +1, status, media type) sends a full copy of the entry. Two actions in flight can overwrite each other with stale values, and this is also how D4's stray fields get in.
  - **Where:** `apps/server/src/routes/entries.ts`; `apps/frontend/src/hooks/useAnime.ts` (`useAdjustEntryProgress`, `useUpdateEntryMediaType`, `useUpdateEntry`, `useUpdateEntryStatus`); `apps/frontend/src/services/animuService.ts`.
  - **Fix:** Add `PATCH /api/animu/entries/:id`, which accepts any subset of the editable fields, validates only the fields it was sent, and merges them in. The server sets `timestamps.updated` itself (see B10). Switch the frontend mutations to send only what changed. Keep the old `PUT` until nothing uses it, then remove it.
  - **Done when:** quick actions send only the field they change.
  > Done: the old `PUT /entries/:id` is removed, along with `validateUpdateEntry`, `UpdateEntry` and the `updateEntry` service. `useUpdateEntry` now takes `{ entryId, patch }` instead of `{ entry, patch }`.

- [x] **C5 · Show errors to the user (toasts)**
  - **Problem:**
    - No failed save is ever shown. Optimistic updates roll back silently.
    - The service functions throw generic messages and throw away the server's `message`.
    - `handleExport` and `handleFileSelected` in Settings can throw unhandled promise rejections.
  - **Where:** `apps/frontend/src/main.tsx` (QueryClient), `apps/frontend/src/services/*.ts`, `apps/frontend/src/pages/SettingsPage.tsx`.
  - **Fix:**
    - Add a small toast system: a context and portal, or a tiny library such as `sonner`.
    - Give the `QueryClient` a `MutationCache` with a global `onError` that shows a toast.
    - Add one shared `request()` helper in `services/` that reads `{ message }` from error responses and throws it. Use it for every call.
    - Wrap the Settings export and import handlers in try/catch.
  - **Done when:** a rejected save shows a toast with the server's message.
  > Done with `sonner` (`<Toaster>` in `main.tsx`). `request()` and `ApiError` live in `services/api.ts`; every service call goes through them. The toast title is what was being attempted ("Couldn't save the entry") and the server's `message` is the description; "Can't reach the server" when the request never got a response. `showErrorToast` (`utils/showErrorToast.ts`) merges identical errors into one toast. Besides the `MutationCache`, a `QueryCache` `onError` toasts failed loads, but only when nothing is on screen yet, so a failing background refetch stays quiet. `handleFileSelected` uses `mutate` with `onSuccess` instead of `mutateAsync`, so there's no promise left to reject. Tested in the browser: an unreachable server on "+1" shows one toast and rolls back; a first load with no server shows "Couldn't load your library".

- [x] **C6 · Record started / finished / dropped dates automatically**
  - **Problem:** No code anywhere sets `firstStarted`, `lastStarted`, `firstFinished`, `lastFinished`, `lastDropped` or `finishedCount`, and none of the existing entries have them. As a result, all of these show nothing: "Date Started/Finished" sorting, the started/finished/dropped filters, the "finished" line in the activity chart, and the rewatch statistics.
  - **Principle:** dates are filled in automatically from status changes; the user never has to set them. **Status and episode progress stay independent:** changing progress never changes the status or any date, and changing status never touches progress. A user may leave Watching or Watched with progress incomplete because they'll continue from where they left off.
  - **Rules** (applied when the status *changes*; setting the same status again does nothing):

    | Change | Effect |
    |--------|--------|
    | Watched → Watching | A rewatch starts: `lastStarted = now`. |
    | Unsorted / Backlog / Dropped → Watching | A watch starts: `lastStarted = now`; `firstStarted` is set too if it's empty. |
    | On Hold → Watching | A resume, not a new start: no date changes. |
    | Anything → Watched | `lastFinished = now`; `firstFinished` set if empty; `finishedCount += 1`. |
    | Anything → Dropped | `lastDropped = now`. |
    | New entry created as Watched | `finishedCount = 1`, dates left empty (it was probably watched in the past). |
    | New entry created as Watching | `lastStarted` and `firstStarted` = now. |

    Rewatch count stays `finishedCount - 1`, so no separate "Rewatch" button is needed.
  - **Undo guard:**
    - If an entry's status is changed back to its previous value within **5 minutes**, restore the timestamps from before the first change. That way a mis-click (e.g. accidentally setting Watched, then switching back) doesn't count as a finish or rewatch.
    - Keep the "before" snapshot in an in-memory map on the server, keyed by entry id: `{ at, previousStatus, previousTimestamps }`. Losing it on a server restart is fine.
  - **Where it runs:**
    - On the server, in one helper (e.g. `applyStatusChange(entry, newStatus, now)` in a new `apps/server/src/services/statusHistory.ts`).
    - Call it from every route that can change status: entry `PATCH` (C4), entry create, and text-import commit (B1). Then it behaves the same from cards, the panel and imports.
    - Set `timestamps.updated` here too (B10).
  - **One-time backfill** in `readAnimuData`: every entry with status Watched and `finishedCount === 0` gets `finishedCount = 1`, with its dates left empty (shown as "Unknown").
  - **Manual corrections (optional, never required):**
    - Add a **"Watch history"** section at the bottom of the entry edit panel (`EntryDetailBody.tsx`), **collapsed by default**.
    - It holds date inputs for first/last started, first/last finished and last dropped, plus a number input for times finished. Empty dates show as "Unknown".
    - Saving these edits sends the timestamps directly and does **not** run the status rules.
  - **Done when:**
    - Status changes fill in the dates as in the table above.
    - Reverting a status within 5 minutes leaves the dates as they were.
    - The existing Watched entries count as finished once.
    - The Date Started/Finished sorts, the activity chart and the rewatch stats start showing data.
  > Done in `services/statusHistory.ts`, called from entry `PATCH`, entry create and the text-import commit.
  > - Undo guard: each entry keeps a list of its status changes from the last 5 minutes. Changing the status back to what it was before the latest change undoes that change, so reverting several changes in a row undoes them one at a time. A first version merged all changes inside the window into one, but that lost the start date when an entry went Backlog → Watching → Watched within 5 minutes.
  > - The undo restores only the watch-history fields, so a Date Added edit made in between is kept. Editing watch history by hand (or deleting the entry) clears the entry's undo list, so a later revert can't overwrite the edit.
  > - `timestamps.updated` stays with the routes (B10), not the helper.
  > - Backfill: done as a one-off script instead of in `readAnimuData`; all 480 Watched entries got `finishedCount = 1`.
  > - "Watch history" sits at the bottom of the edit panel as a `<details>`, collapsed by default. Save sends only the history fields that changed, so saving other edits doesn't round stored times down to midnight.

- [x] **C7 · Favorite toggle on existing entries**
  - **Problem:** You can only set favorite when creating an entry. The Favorites page says "Mark entries as favorite to see them here", but there's no way to do it.
  - **Constraint:** don't change the look or flow of the cards.
  - **Fix:**
    - Grid cards: add a star button to the existing hover overlay, next to the other actions, so it only appears on hover like they do.
    - List and detail rows: add it to the existing actions row.
    - Side panel and detail page: make it clickable next to the status badge or in the actions row.
    - Leave the existing star badge on covers as an indicator only.
    - Save with `useUpdateEntry().mutate({ entryId, patch: { favorite } })`, which sends a `PATCH` (C4).
  - **Done when:** favorite can be toggled from cards, rows and the panel, and the cards look unchanged when not hovered.
  > Done with a shared `FavoriteButton` (`components/layout/entry/`), a star-only toggle with `aria-pressed`. On grid cards it shares a row with the episode stepper in the hover overlay; in List and Detail view it sits before "Open"; in the panel and on the entry page it sits before "Refetch Source", since Delete has to stay last. The panel and the entry page both use `EntryDetailBody`, so one change covers both. The Favorites page's empty hint now says to use the star.

- [x] **C8 · A fresh clone doesn't run, and the docs are stale**
  - **Problem:**
    - Data files are gitignored and there's no seed, so a fresh clone 500s on every request.
    - The auto-backup check (`copyFileSync` inside `setInterval`) crashes the server when `animu.json` is missing.
    - The root README is one line, the frontend README is the Vite template, and `apps/server/src/database/SCHEMAS.md` still describes the old Jikan format.
  - **Where:** `apps/server/src/utils/fileUtils.ts` `readAnimuData`, `apps/server/src/utils/backup.ts`, `README.md`, `apps/frontend/README.md`, `SCHEMAS.md`.
  - **Fix:**
    - If `animu.json` is missing, create the database folder and an empty library containing the system Unsorted section (see C2).
    - Make backup creation skip cleanly when there's no data file.
    - Write a README covering prerequisites, `npm install`, `npm run dev` / `npm run stop`, ports (3001/5173), where the data lives, the `.env` file and backups.
    - Replace the frontend README.
    - Rewrite `SCHEMAS.md` for the current model, or delete it and point to `apps/server/src/models/`.
  - **Done when:** deleting `animu.json` and starting the server gives an empty, working app.
  > Progress: the code part is done — a missing `animu.json` creates the database folder and an empty library with the system Unsorted section (`sec_sys_unsorted`), and auto-backup skips cleanly with no data file. Remaining: the root README, the frontend README, and `SCHEMAS.md`.
  > Done: the root README covers setup, ports, `.env`, the data files and backups; the frontend README replaces the Vite template. `SCHEMAS.md` was rewritten to describe the file's shape and the rules the types don't show (ids, who owns membership, Unsorted, system sections, watch history), and points to `models/` for the exact fields so it can't drift.

- [x] **C9 · Linting is broken; fix the config, then the 19 findings**
  - **Problem:**
    - Both `eslint.config.js` files use `__dirname`, which doesn't exist in ES modules, so `npm run lint` crashes immediately.
    - The frontend config also points `parserOptions.project` at `tsconfig.json`, which contains only references and no files.
    - The server config uses browser globals instead of Node's.
  - **Fix:**
    - Configs: replace `__dirname` with `import.meta.dirname`, and use `projectService: true` instead of `project`. In the server config, use `globals.node`.
    - Frontend findings to fix after that:
      - `react-hooks/refs` — refs read during render in `EntryDetailPanel.tsx`, `ImageLightbox.tsx`, `useAnchoredPanel.ts`.
      - `react-hooks/set-state-in-effect` — `useEntryEditor.ts`, `SectionIndexPage.tsx`, `SourceManagerPage.tsx`.
      - Memoization and missing effect dependency in `SourceManagerPage.tsx` (~L525-530).
      - Unused destructured `source` in `useAnime.ts` (×4) and `_format` in `SourceMatchPicker.tsx`.
      - `any` in `useEntrySearch.ts`.
      - Unneeded `isLoading` dependencies in `SidebarBody.tsx` and `SidebarHeader.tsx`.
      - Fast-refresh export warnings in `EntryRenderer.tsx` and `EntryPanelContext.tsx`.
    - Server finding: unused `_format` in `services/anilist.ts`. Allow `_`-prefixed unused variables in the config, or restructure the code.
  - **Done when:** `npm run lint` passes in both apps.
  > Done: both configs fixed, and both apps allow `_`-prefixed unused variables. The 14 frontend findings left after C4:
  > - Refs: the two resize handlers read `width` directly when a drag starts; the panel keeps the width to save in a ref only its mouse handler writes. `useAnchoredPanel` updates its callback ref in an effect.
  > - `useEntryEditor`: the reset effect is gone; both callers render `EntryDetailBody` with `key={entry.id}`, which also closes the source picker and cover viewer when switching entries.
  > - Section order boxes keep a draft only while typing (like B3), so nothing syncs props into state.
  > - Source Manager: a lost job is worked out from the query (`isError`) instead of being copied into state by an effect; Dismiss clears the job id, and `useBatchJob` stops polling after an error.
  > - Fast refresh: `ViewMode` moved to `types/viewMode.ts` (part of what I1 asks for). The context and `useEntryPanel` moved to `hooks/useEntryPanel.ts`; the provider is now `context/EntryPanelProvider.tsx`.
  > - `any` in `useEntrySearch` became `unknown` with a type check; unneeded `isLoading` dependencies removed from the sidebar.

---

## B — Smaller bugs

- [x] **B1 · Text import/export problems**
  - **Where:** `apps/server/src/routes/textLog.ts`, `apps/frontend/src/pages/SettingsPage.tsx`.
  - **Problems and fixes:**
    - **Tabs or newlines in titles/notes break the export** (2 current notes contain them). Escape them on export (`\t` → `\\t`, `\n` → `\\n`) and unescape on import.
    - **`/import/commit` doesn't validate rows.** Check each row: title is a non-empty string, status and media type are valid values, numbers are ≥ 0 or null, favorite is a boolean. Return a 400 that names the bad rows.
    - **Editing the title of an "Update" row is ignored.** Either apply the new title or make the title read-only for matched rows.
    - **The same unmatched title twice in one file creates duplicates.** Flag duplicates in the preview.
    - **You can't remove a row from the preview.** Add a remove button.
  > Done: the format and parsing moved to `utils/textLog.ts` (pure, so it's testable). Backslashes are escaped too (`\\`), and unescaping is one pass, so a literal `\t` in a title survives. `validateImportRows` (in `validators.ts`) checks every row and also rejects a row whose matched entry was deleted after the preview; the 400 names each bad row by number and title, and nothing is written. Edited titles on Update rows rename the entry. In the preview, rows show their number (the one errors refer to), rows sharing a title are tagged "Duplicate" with a count above the list, and each row has a remove button.

- [x] **B2 · Validation crashes on wrong types instead of returning 400**
  - **Problem:** `isValidString` calls `.trim()` on any value, so sending `title: 123` throws and returns a 500.
  - **Where:** `apps/server/src/utils/validators.ts` (~L15).
  - **Fix:** `typeof value === "string" && value.trim().length > 0`. Check the other helpers for the same problem.

- [x] **B3 · Settings number fields save on every keystroke and can't be cleared**
  - **Problem:** Each keystroke sends a settings save, and emptying a field snaps it to 1, so you can't clear it and type a new number.
  - **Where:** `apps/frontend/src/pages/SettingsPage.tsx` (~L285, ~L305).
  - **Fix:** Keep the value as local text while typing; validate and save on blur or Enter.
  > Done: `SettingsNumberInput` in `SettingsPage.tsx` keeps a draft while focused and shows the saved value otherwise, so there's no effect syncing props into state. Invalid input (empty, below the minimum, not whole) shows a toast and falls back to the saved value; an unchanged value sends nothing.

- [x] **B4 · "Fetch All" can undo matches you picked by hand, and auto-matching is weak**
  - **Problem:** The batch job re-searches every entry by title, so "Fetch All" can replace a correct match you picked by hand. The best match is simply the first result with the right format, with no title or year check.
  - **Where:** `apps/server/src/services/sourceJobs.ts` `runJob` (~L113-135); `apps/server/src/services/anilist.ts` `pickBestMatch` (~L147).
  - **Fix:**
    - For entries that already have an AniList source, refresh by id with a `Media(id: …)` query instead of searching.
    - For title search, score candidates by normalised title similarity (English, romaji, native and synonyms) plus format. If nothing scores above a threshold, log the entry as "skipped — low confidence, pick manually" instead of saving a guess.
    - While in this file: remove finished jobs from the in-memory `jobs` map after a while.
  > Done:
  > - Matched entries are refreshed by AniList id, 50 per request (`fetchAnilistByIds`), so "Fetch All" on ~800 matched entries takes about 16 requests instead of 800, and a hand-picked match can never change. An id AniList no longer lists is skipped, not cleared.
  > - Title search ranks results with `services/titleMatching.ts`: Sørensen–Dice similarity over normalised titles (English, romaji, native and AniList's synonyms) plus a small format bonus. Below 0.85 similarity the entry is skipped with "Low confidence — closest was … (N% similar). Pick a match manually." The threshold is deliberately high: "Monogatari" vs "Bakemonogatari" scores 0.82.
  > - Also fixed: films never got their format preference, because the old code looked for AniList format `FILM`; AniList calls it `MOVIE`.
  > - Finished jobs are forgotten an hour after they end; the frontend no longer refetches a finished job on window focus, so that can't show a false "lost job" notice.
  > - The Source Manager shows the full skip/error message on hover (errors used to show only "Error").
  > - Tested with AniList faked; not run against the real AniList.

- [x] **B5 · Deleting an entry leaves references behind**
  - **Problem:** Relations that point to the deleted entry stay in the data, and franchises left with no entries aren't deleted. The franchise route does delete empty franchises, so the two behave differently.
  - **Where:** `apps/server/src/routes/entries.ts` `DELETE /:id` (~L162-168).
  - **Fix:** Also filter out `data.relations` where `from` or `to` is the deleted id, and delete franchises that end up empty.
  > Done.

- [x] **B6 · Escape closes several layers at once**
  - **Problem:** Pressing Escape in the cover viewer also closes the side panel, because both listen on `document`. Form and confirm dialogs don't respond to Escape at all.
  - **Where:** `apps/frontend/src/components/ui/ImageLightbox.tsx` (~L26), `apps/frontend/src/components/entry/EntryDetailPanel.tsx` (~L68), `FormDialog.tsx`, `ConfirmDialog.tsx`.
  - **Fix:** Keep a small "layer stack" (a context or module-level array) so only the topmost open layer handles Escape. Register the dialogs in it too.
  > Done with a module-level stack in `hooks/useModalLayer.ts`, used by the panel, the cover viewer and both dialogs. One shared `keydown` listener exists while any layer is open; a component inside a layer can call `event.preventDefault()` to keep Escape for itself. The panel was split into `EntryDetailPanel` (decides whether anything is open) and `OpenEntryPanel`, so the layer only exists while the panel is open. Dropdowns aren't layers yet; see B15.

- [x] **B7 · Dialogs close when a text selection is dragged outside them**
  - **Problem:** Closing is triggered by `onClick` on the backdrop. If you press the mouse inside the dialog (e.g. selecting text in an input) and release it outside, the click lands on the backdrop and the dialog closes, losing what you typed.
  - **Where:** `FormDialog.tsx` (~L21), `ConfirmDialog.tsx`, `ImageLightbox.tsx`, and the side panel's `Backdrop`.
  - **Fix:** Close only when both `mousedown` and `mouseup` happen on the backdrop itself. Track the `mousedown` target in a ref.
  > Done: `useModalLayer` returns `backdropProps` (`onMouseDownCapture` + `onClick`). The capture phase means a child that stops propagation can't skip the check. Also fixed: releasing a cover-viewer resize drag over the backdrop no longer closes the viewer.

- [x] **B8 · Statistics page errors**
  - **Where:** `apps/frontend/src/utils/computeStatistics.ts`.
  - **Problems and fixes:**
    - **"Top Franchises" is always empty.** It's built from `relations` (there are none) instead of your stored franchises (~L185). Use `animu.franchises`, ranked by `entryIds.length`.
    - **Media type labels show as `FILM`, `SPECIAL`, etc.** (~L151). Use `MEDIA_TYPE_LABELS`.
    - **Metadata coverage counts legacy placeholder sources as fetched** (~L196). Use `!needsSourceFetch(entry)`.
  > Done: `computeStatistics` now takes the franchises instead of the relations; the old relation-clustering code is gone. Franchises are ranked by how many of their entries still exist, ties alphabetical. Tests cover all three fixes.

- [x] **B9 · Score and progress aren't range-checked**
  - **Problem:** The rating input says 1–10, but any number is accepted on both sides. A negative number is rejected by the server and rolls back silently. Progress can go above the episode total.
  - **Where:** `apps/frontend/src/hooks/useEntryEditor.ts` `handleSave` (~L73); `apps/server/src/utils/validators.ts` (~L132).
  - **Fix:** Server: score is null or between 1 and 10; progress is a whole number ≥ 0. Frontend: clamp the values before saving. Optionally, stop the +1 button at the episode total when it's known.
  > Done, including the optional part (`progressAfterStep` in `useAnime.ts`). `totalEpisodesOverride` and `timestamps.finishedCount` must also be whole numbers now. Create and `PATCH` share the same checks.

- [x] **B10 · The server trusts the browser's "last updated" time**
  - **Problem:** `timestamps.updated` is taken from whatever the client sends.
  - **Fix:** The server sets `timestamps.updated = Date.now()` on every entry write. The client stops sending it. Do this alongside C4.

- [x] **B11 · Inconsistent server responses**
  - **Where:** `apps/server/src/routes/entries.ts`, `sections.ts`, `franchises.ts`.
  - **Problems and fixes:**
    - Entry `PUT` and `DELETE` return 201; they should return 200 (or 204).
    - Entry `PUT` logs "Error creating entry" on failure.
    - The rename messages have the old and new names swapped (`sections.ts` ~L182, `franchises.ts` ~L92).
    - The section-label duplicate check is case-sensitive while the franchise one isn't. Make both case-insensitive.
    - `POST /sections` doesn't return the new section's id. Return it, like `POST /entries` does.
    - `PUT /sections/:id/entries` doesn't check that the entry ids exist. Ignore or reject unknown ids.
  > Done: the entry `PUT` problems went away when C4 replaced that route with `PATCH`; entry `DELETE` now returns 200. Unknown entry ids are rejected with a 400 that lists them, so a stale frontend list shows up as a toast instead of being silently dropped. The frontend `createSection` returns the new id too. Also fixed: `PUT /sections/:id/entries` logged failures as "Error fetching section".

- [x] **B12 · Bad request bodies return an HTML error page with a stack trace**
  - **Problem:** If a request body isn't valid JSON, or is a bare `null`, `express.json()` throws before any route runs (its strict mode only accepts objects and arrays). Express's default error handler then answers with an HTML page holding the full stack trace and local file paths (e.g. `D:\Backlogs\...\body-parser\...`). The frontend expects JSON with a `message`, and leaking paths is bad practice if the server is ever reachable beyond localhost.
  - **Where:** `apps/server/src/server.ts` (no error-handling middleware is registered).
  - **Fix:** Register an error handler after `app.use("/api", routes)`, using Express's 4-argument signature `(error, request, response, next)`:
    - If `error.type === "entity.parse.failed"`, respond `400 { message: "Request body must be valid JSON" }`.
    - Otherwise log the error on the server and respond `500 { message: "Internal server error" }`, without the stack.
  - **Done when:** `curl -X POST localhost:3001/api/animu/entries -H "Content-Type: application/json" -d 'null'` returns a JSON 400, not HTML.
  > Done. Also added: a body over the 10 MB limit returns `413 { message }`, and an unknown `/api` route returns `404 { message: "No route for GET /api/…" }` instead of Express's HTML page. Route `catch` blocks still send the raw error text; see B14.

- [x] **B13 · A library that fails to load looks empty**
  - **Problem:** If the server can't be reached, list pages show "No entries found" and a count of 0, as if the library were empty. C5's toast says the load failed, but the toast disappears after a few seconds and the page keeps saying the library is empty.
  - **Where:** the list pages (Library, Section, Favorites, Search, Franchise) and anything else that reads `useAnimu()` and treats missing data as "no entries".
  - **Fix:** Tell the three states apart with `isPending` / `isError` from `useAnimu()`: loading, failed to load (with a "Retry" button that calls `refetch()`), and genuinely empty. Best done with I2's shared `EmptyState`, so every list page gets it at once.
  - **Done when:** with the server stopped, the Library page says it couldn't load and offers a retry, rather than "No entries found".
  > Done with `LibraryLoadState` (`components/layout/page/`), shown whenever `useAnimu().data` is missing: "Loading your library…", or "Couldn't load your library" with a Retry button. Retry refetches every failed query, not just the library, since Settings fail too when the server is down. Used on every page that reads the library: the five list pages, Overview, Sections, Franchises, Statistics, Source Manager and the entry page. A failed *background* refresh keeps showing the data already loaded; before, Overview and the entry page replaced it with an error. Section and Franchise pages also show "not found" for a bad id instead of a blank page. Checked in the browser: the error appears ~7.7 s after loading with the server down (L8 would shorten that), and Retry loads the library once the server is back.

- [x] **B14 · Server errors send internal error text to the browser**
  - **Problem:** `handleError` responds with `` `${message}: ${error.message}` ``. For file-system errors that message holds full local paths (e.g. `ENOENT: no such file or directory, open 'D:\Backlogs\…\animu.json'`), and C5 now shows it in a toast. It's the same leak B12 fixed for parse errors, just in the routes' own `catch` blocks.
  - **Where:** `apps/server/src/utils/errorUtils.ts`.
  - **Fix:** Log the full error on the server as now, but respond with only the route's own message (e.g. `500 { message: "Error updating entry" }`).
  - **Done when:** a failing file read returns a 500 whose `message` contains no path.
  > Done with a `UserFacingError` class in `errorUtils.ts` (message plus status). `handleError` sends only the route's message for any other error, but adds a `UserFacingError`'s message and uses its status, so deliberate messages still reach the user: "Backup … not found" (404), "There is no library data to back up yet" (409), "A source-fetch job is already running" (409), and AniList failures (502, including a new "Couldn't reach AniList" when there's no network). The batch job's log in the Source Manager had the same leak and now uses the same rule. Tested with a corrupted data file and directly.

- [x] **B15 · Escape while a dropdown is open closes the layer underneath**
  - **Problem:** `SelectMenu` and `MoveMenu` (both use `useAnchoredPanel`) aren't modal layers. Pressing Escape with one open inside the entry panel closes the whole panel instead of just the dropdown.
  - **Where:** `apps/frontend/src/hooks/useAnchoredPanel.ts`, `apps/frontend/src/hooks/useModalLayer.ts`.
  - **Fix:** Register open dropdowns in the `useModalLayer` stack for Escape only, without the focus trap or the backdrop handling (e.g. an option on the hook, or a lighter `useEscapeLayer` that shares the same stack).
  - **Done when:** Escape with a dropdown open in the panel closes only the dropdown; a second Escape closes the panel.
  > Done with `useEscapeLayer(isOpen, onEscape)` in `useModalLayer.ts`, which `useAnchoredPanel` calls, so every dropdown (status, media type, Move, sort and filter) is covered. Escape-only layers share the stack but don't trap focus; Tab stays trapped in the topmost layer that does. Dropdowns outside any panel now close on Escape too. Checked in headless Edge.

- [x] **B16 · A date filter's end date leaves out that day**
  - **Problem:** A date input gives midnight UTC of the chosen day, and `inDateRange` keeps only values up to that moment. So "Finished … to 10 May" leaves out anything finished during 10 May itself. The start date has the matching problem in time zones behind UTC.
  - **Where:** `apps/frontend/src/utils/applyEntryFilters.ts` `inDateRange`; `dateInputToMs` in `components/layout/actions/FilterMenu/FilterRangeSection.tsx`.
  - **Fix:** Treat the end as inclusive: compare against the start of the next day (`to + 24h`, exclusive). Decide whether days are local or UTC, and use the same rule for both ends. Keep the stored and URL values as the chosen date, so links don't change.
  - **Done when:** an entry finished at 15:00 on 10 May matches a range ending 10 May.
  > Done: both ends are whole days now, so a range runs from the start of `from` to the start of the day after `to`. Air dates are calendar dates stored as midnight UTC, so they're compared as UTC days; started, finished and dropped are moments in time, so they're compared as days on your own clock. The stored and URL values are unchanged. Tests build their times with local `Date`s and pass at UTC−7 and UTC+14.

---

## I — Foundations

- [x] **I1 · Shared types package for frontend and server**
  - **Problem:** Both apps define the same models and constants separately, and they've already drifted apart: two different sort-key vocabularies (`added` vs `addedAt`), status lists defined twice, and `ViewMode` living inside a component file.
  - **Fix:**
    - Add a workspace package (e.g. `packages/shared`, named `@animulog/shared`) containing the model types, constants (statuses, media types, group types, relation kinds, labels) and pure helpers (`resolveEntry`, `needsSourceFetch`).
    - Make both apps import from it, and settle on one set of sort keys.
    - Do this before the F-tier features, which add more model fields.
  > Done: `packages/shared` (`@animulog/shared`), added to the npm workspaces and imported as TypeScript source by both apps (no build step; nodemon now watches it too).
  > - Holds the model types, the branded ids and `as…Id` helpers, the status/media/group/relation constants with their labels, one set of sort keys, `Settings` and `DEFAULT_SETTINGS`, the API shapes (source jobs, AniList candidates, import rows, backups), and `resolveEntry`, `needsSourceFetch`, `buildIndex`, `sortedSections`, `sectionEntryIds`.
  > - Sort keys: the frontend's set won (`addedAt`, `startedAt`, …), since that's what Settings store. Smart sections now use the same `EntrySort`, and the server checks sort keys and view modes against the shared lists. `GROUP_TYPES` is in sidebar order.
  > - Ids stay branded and the frontend now uses them too: ids from a URL are converted once with `asEntryId` etc., and component and hook props take `EntryId`/`SectionId`/`FranchiseId`.
  > - The server keeps only id generation in `models/ids.ts`; the other model files are gone. The frontend's `types/` keeps only display details (colours, icons, sort menu labels) and the filter menu's state. Renamed in the frontend: `ENTRY_STATUSES` → `STATUSES`, `GROUP_TYPE_MAPPINGS` → `GROUP_TYPE_LABELS`, `Backup` → `BackupInfo`; on the server, `isManual` → `isManualSection`.
  > - The `buildIndex` tests moved into the package; the root `npm test` runs them.

- [x] **I2 · Shared page layout and list controls**
  - **Problem:**
    - Library, Section, Favorites, Search and Franchise pages each copy the same header, count badge, toolbar row, entry grid and empty state, as styled-components.
    - They also behave differently: Favorites, Search and Franchise pages ignore the default sort and view mode from Settings; Library and Section pages apply them.
  - **Fix:**
    - Extract a `PageHeader`, `EntryGrid` and `EmptyState` component.
    - Add a `useListControls()` hook that owns search, filters, sort and view mode and applies the defaults from Settings.
    - Use them on every list page. The Sections, Franchises and Settings pages can reuse the header and empty state too.
  - **Done when:** every list page applies the default sort and view, and the copied styled blocks are gone.
  > Done:
  > - `components/layout/page/`: `PageHeader` (icon, title, count, description, title-row actions, toolbar row), `EmptyState`, `EntryGrid`, `ListToolbar` and `LibraryLoadState` (B13).
  > - `hooks/useListControls.ts`: `useListControls(entries, searchScope)` and the smaller `useViewMode()`. Only a choice made on the page is kept in state, so the Settings defaults apply as soon as Settings load, without the effect Library and Section used to copy them in.
  > - All five list pages use them; Favorites and Search now apply the default sort and view. Franchise has no search, filter or sort (it's always in watch order) but now uses the default view instead of always starting in List.
  > - Overview, Sections, Franchises and Statistics use `PageHeader` and `EmptyState` too. Settings and Source Manager keep their own headers.
  > - Empty states now tell "nothing here yet" (e.g. "No favorites yet") apart from "nothing matches your search".
  > - Checked in headless Edge against a copy of the data: every page renders with the right header and count, no console errors. On a cold load where the library arrives before Settings and the default view isn't Grid, the list renders once in Grid and switches about 2 s later; Library and Section did the same before.

- [x] **I3 · Keep search, filters, sort and view in the URL**
  - **Fix:** Have `useListControls()` (from I2) read and write `useSearchParams`, so a reload or a shared link keeps the current view. Do after I2.
  > Done: the URL is now the only place these are kept, e.g. `/anime?q=bebop&status=watching&status=backlog&score=7..10&aired=2020-01-01..&sort=score-desc&view=list`. The format is in `utils/listUrlParams.ts`:
  > - Lists repeat their parameter (`genre=A&genre=B`), so names with commas survive. Ranges are `min..max` with either side optional; dates are `YYYY-MM-DD`. Unrecognised values are ignored, so an old or hand-edited link still opens.
  > - Sort and view are left out of the URL when they match the Settings default, so a plain `/anime` still follows Settings. The Franchise page keeps `view` too.
  > - Changes use `replace`, so Back still goes to the previous page rather than undoing filters one by one. Expand → entry page → Back returns to the filtered list.
  > - The sidebar link to the page you're on clears search and filters, and switching sections starts each one clean.
  > - React Router applies URL changes inside `startTransition`, and a text input whose value arrives in a transition drops characters when typed into fast. The search box and the filter menu's range inputs therefore show what was typed while focused (`hooks/useTypingDraft.ts`).
  > - Checked in headless Edge: fast typing in search and range inputs, reload, Back, the sidebar link, junk values, and all list pages; no console errors.

- [x] **I4 · Accessibility basics**
  - **Fix:**
    - Dialogs (`FormDialog`, `ConfirmDialog`, `ImageLightbox`, the side panel): add `role="dialog"`, `aria-modal`, a label, a focus trap, and return focus to the trigger on close.
    - Clickable `div`s (e.g. the grid card in `EntryGridItem.tsx`) become buttons or get keyboard handlers.
    - Covers get `alt` text.
    - Hover-only action rows also appear on `:focus-within`, so keyboard users can reach them.
  > Done:
  > - Dialogs: `FormDialog`, `ConfirmDialog` (`alertdialog`), `ImageLightbox` and the side panel have `role`, `aria-modal`, a label, a focus trap and focus return, all via `useModalLayer` (see B6). Icon-only close buttons have `aria-label="Close"`.
  > - Grid card: the cover is the button (`CoverButton`). The overlay and badges sit on top with `pointer-events: none`, so clicks pass through to it; only the overlay's rows take clicks, and only while the overlay is visible.
  > - Other clickable `div`s are now buttons: `EntryCover`, `EntryCoverCompact` (a plain `div` when it has no `onClick`), the panel cover (disabled when there's no cover) and the notes box.
  > - In compact mode, the full-card button has an `aria-label` and the title has `tabIndex={-1}`, so each card is one Tab stop.
  > - Hover action rows (and the grid overlay) also show on `:focus-within`.
  > - Covers next to a visible title use `alt=""`, since the title or the button's `aria-label` already names them.

- [x] **I5 · Cache AniList search results**
  - **Problem:** Reopening the match picker repeats the same AniList search, which uses up the rate limit.
  - **Fix:** Set `staleTime` (e.g. 10 minutes) in `useSourceSearch` (`apps/frontend/src/hooks/useSources.ts`).
  > Done: `staleTime` and `gcTime` of 10 minutes, so results are also kept after the picker closes (with only `staleTime`, the default 5-minute `gcTime` would drop them first).

- [x] **I6 · Add tests**
  - **Problem:** There are no tests anywhere.
  - **Fix:** Add Vitest to both apps. First targets:
    - the validators;
    - text-log parse/export round-trips, including tabs and newlines;
    - `sortEntries`, `applyEntryFilters`, `computeStatistics`, `buildIndex`;
    - the data migrations in `readAnimuData`;
    - the D1 franchise scenario.
  > Done with Vitest 5 in both apps; `npm test` at the root runs both. 77 tests:
  > - Server (61): validators, text-log round trips, the C6 status rules, `buildIndex`, `readAnimuData` and `withUnsortedFallback`, and the API over real HTTP (D1, C2, C3, B5, C6, B1) against a temporary data folder (`testUtils/testDatabase.ts`).
  > - Frontend (16): `sortEntries`, `applyEntryFilters`, `computeStatistics`. The three B8 bugs aren't tested, so the tests don't lock them in; add those tests with the B8 fix.
  > - Installing into the frontend workspace hit an npm bug ("Cannot read properties of null (reading 'location')"); adding `vitest` to its `package.json` by hand and running `npm install` worked.

---

## L — Cleanup

- [x] **L1 · Remove the temporary diagnostics**
  - **Where:** `apps/server/src/server.ts` (~L9-22: `BOOT_ID`, the `X-Server-Boot` header, and the boot id in the startup log); `apps/server/src/services/sourceJobs.ts` `getJob` warning (~L34).
  > Done.

- [x] **L2 · Dependency and leftover-file hygiene**
  - **Server:** move `@types/*`, `typescript`, `nodemon` and `ts-node` to `devDependencies`. Remove the unused `uuid`. Fix `"main": "server.ts"` (should be `src/server.ts`, or remove it).
  - **Root:** move `@tanstack/react-query` from the root `package.json` to `apps/frontend/package.json`.
  - **Frontend:**
    - Remove Tailwind (`tailwindcss`, `@tailwindcss/vite`, and the plugin in `vite.config.ts`); it's installed but never used.
    - Delete the unused template files: `src/assets/hero.png`, `react.svg`, `vite.svg`, `public/icons.svg`.
    - ~~Delete the empty `src/services/api.ts`.~~
      > Dropped: it now holds `request()` and `ApiError` (C5).
    - Give `index.html` a proper `<title>`.
    - `index.css` still has the Vite template's `#root { text-align: center }`, so any wrapping text is centred unless it opts out (I2's `PageHeader` description does). Remove it and check the pages that relied on it.
  > Progress: the `<title>` is now "Animulog", and the `#root` rule is gone, along with the two opt-outs that only existed because of it (the side panel and `PageHeader`'s description). Every page was checked in headless Edge; the only visible change is on Statistics, whose headings, chart titles, stat values and bar labels were centred by accident and are now left-aligned like the rest of the app. Remaining: the server and root dependency moves, removing Tailwind, and the unused template files.
  > Done: the server's `@types/*`, `typescript`, `nodemon` and `ts-node` are dev dependencies, `uuid` and `"main"` are gone, `@tanstack/react-query` lives in the frontend, and Tailwind and the four template files are removed. The frontend still builds and both apps' tests and lint pass.

- [x] **L3 · Breadcrumb fixes**
  - **Where:** `apps/frontend/src/components/layout/toolbar/Breadcrumb.tsx` (~L65).
  - **Problems and fixes:**
    - Entries that aren't in a section show an "N/A" crumb linking to `/sections/N/A`. Leave the section crumb out when there's no section.
    - Search, Favorites, Statistics, Settings and Source Manager pages show only "Overview". Add crumbs for them.
  > Done: the fixed-path pages share one `PAGE_LABELS` map, with labels matching the sidebar.

- [x] **L4 · Naming and display consistency**
  - **Problems and fixes:**
    - The sidebar says "Dashboard" but the page and breadcrumb say "Overview". Pick one.
    - Order boxes on cards and section tiles start at 0. Display `index + 1` and convert back when saving.
    - The section dialog says "Rename Section" even when you're only changing the description or group. Call it "Edit Section".
  > Done:
  > - "Overview" everywhere, since the page, breadcrumb and code already used it.
  > - Order boxes (Grid and List cards, section tiles) and the Detail view's `#` pill count from 1; `order` and `onReorder` still count from 0. The entry cards now keep a draft only while typing, like the section tiles, instead of copying `order` into state with an effect.
  > - The section card's button says "Edit" too, since it opens the same dialog.

- [x] **L5 · One set of status colours**
  - **Problem:** Status colours are defined three times with slightly different values.
  - **Where:** `apps/frontend/src/types/status.ts`, `components/entry/EntryDetailBody.tsx` (~L66), `components/entry/EntryDetailItem.tsx` (~L24).
  - **Fix:** Use `STATUS_COLORS` everywhere. Derive the background and border shades with `color-mix()`.
  > Done: both local copies are gone. `EntryDetailItem` mixes the pill's background (15%) and border (40%) from the one colour.

- [x] **L6 · Backup management**
  - **Problem:** Backups are never cleaned up (6 files and about 5 MB so far), and you can't delete or download one.
  - **Fix:**
    - Add a retention setting, e.g. "keep the last N automatic backups". Never auto-delete manual or safety backups, or count them separately.
    - Add `DELETE /api/animu/backups/:filename` and a download route.
    - Add Delete and Download buttons on the Settings page.
  > Done:
  > - A backup's kind is in its name: `-auto` or `-safety` before `.json`, nothing for manual. The existing backups have no suffix, so they count as manual and nothing had to be renamed. `BackupInfo` has a `kind`, shown as a tag on each row.
  > - "Automatic backups to keep" (`autoBackup.keepCount`, default 10) sits under Auto-backup. `pruneAutoBackups` deletes the oldest automatic backups beyond it, ordered by the time in their names, after each automatic backup and after every settings save, so lowering the number applies at once. `readSettings` now merges `autoBackup` with its defaults too, since the stored `settings.json` has no `keepCount`.
  > - `GET` and `DELETE /backups/:filename`. Both, and restore, only accept names matching the backup pattern, so `../settings.json` is refused with a 400. Download fetches the file and saves it like Export does (`utils/downloadTextFile.ts`), so a failure shows a toast. Delete asks first.
  > - A manual backup still resets the auto-backup timer, as before.
  > - Checked in headless Edge against a copy of the data: the tags, lowering the keep count from 10 to 2 (deleted the oldest auto backup only), Download, Delete with its confirmation, and Back up now; no console errors.

- [x] **L7 · Convert `function` declarations to arrow functions**
  - **Problem:** The project convention is arrow functions (see *Code conventions* at the top), but older code mixes in `function` declarations. The frontend is mostly arrows already. The server is almost entirely `function`.
  - **Where:**
    - **Frontend** (26 declarations): `App.tsx`, `components/entry/EntryDetailPanel.tsx`, `components/layout/actions/FilterMenu/FilterChipSection.tsx`, `context/EntryPanelContext.tsx`, `hooks/` (`useAnchoredPanel`, `useAnime`, `useConfirm`, `useDebouncedValue`, `useEntryEditor`, `useEntrySearch`, `useOpenMenuTracker`), `pages/SourceManagerPage.tsx`, `types/` (`entry`, `filters`, `section`), `utils/` (`applyEntryFilters`, `computeStatistics`, `sortEntries`).
    - **Server** (63 declarations): `utils/validators.ts` (23), `models/ids.ts` (9), `services/anilist.ts` (9), `utils/fileUtils.ts` (7), `services/sourceJobs.ts` (6), `utils/backup.ts` (4), `models/entry.model.ts` (2), plus one each in `models/animu.model.ts`, `routes/textLog.ts` and `utils/errorUtils.ts`.
  - **Watch out for:** a `const` arrow can't be used before the line that defines it. Calls inside other functions are fine, but if a file calls a helper at the top level (e.g. `const DEFAULTS = buildDefaults()`), the helper has to be defined above that line.
  - **Find what's left:** search for `^(export )?(default )?(async )?function ` in `apps/`.
  - **Done when:** that search finds nothing.
  > Done: by the time this was picked up the list above had drifted (the server's model files were gone after I1); 67 declarations were left in 19 files. They were converted with a TypeScript-API codemod that also checked for module-level uses before a definition (there were none). Typecheck, lint and tests pass, and the server starts.

- [x] **L8 · A failed first load takes about 7 seconds to report**
  - **Problem:** TanStack Query retries a failed query 3 times by default (after about 1, 2 and 4 seconds). With the server down, the "Couldn't load your library" toast (C5) only appears about 7 seconds after the page opens.
  - **Where:** the `QueryClient` in `apps/frontend/src/main.tsx`.
  - **Fix:** Set `defaultOptions: { queries: { retry: 1 } }`. The server runs on the same machine, so most failures mean it's stopped, not a flaky network. Keep at least one retry so a page loaded while nodemon is restarting the server still succeeds.
  - **Done when:** with the server stopped, the toast appears within about 2 seconds.
  > Done. Measured in the browser: "Couldn't load your library" now appears after 1.5 s (it was 7.7 s).

- [x] **L9 · `npm run stop` kills whatever is using ports 3001 and 5173**
  - **Problem:** The root `stop` script kills every process listening on 3001 or 5173, whichever project it belongs to. Another project's server on 3001 would be killed without warning. (`stop:cmd` does the same.)
  - **Where:** root `package.json`, the `stop` and `stop:cmd` scripts.
  - **Fix:** Only stop processes whose command line points into this repo, e.g. filter `Get-CimInstance Win32_Process` on `CommandLine -like "*Animulog*"` before `Stop-Process`. Alternatively, move the script into a small `scripts/stop.ps1` so it's readable.
  - **Done when:** `npm run stop` leaves a non-Animulog process on port 3001 running.
  > Done with `scripts/stop.ps1`; `stop:cmd` is removed. Matching only the listening process's command line isn't enough: the server listens as `node src/server.ts`, with no repo path. So a process counts as Animulog's when it or any parent process (nodemon, vite, concurrently) has this folder in its command line. Tested: a node server started from another folder on 3001 was left running, and the Animulog server was stopped.

---

## F — Features

- [x] **F1 · Relations from AniList → franchise suggestions, watch order and "Next up"**
  - **Constraint:** don't become dependent on AniList. AniList is only used to *suggest* relations; everything is stored locally and keeps working if AniList is unreachable or goes away.
  - **Plan:**
    - When a source is fetched (manually or by batch), add `relations { edges { relationType node { id } } }` to the same query, so there are no extra requests.
    - Save relations as local `Relation` records, but only between entries that are already in your library (matched by `source.externalId`).
    - Map AniList relation types onto `RelationKind`: SEQUEL and PREQUEL become `sequel` (inverted for prequel), plus SIDE_STORY, SPIN_OFF, ADAPTATION and ALTERNATIVE; everything else becomes `related`.
    - Let you add and remove relations by hand in the entry panel, so you never need AniList for them.
  - **What it adds:**
    - **Franchise suggestions:** on the Franchises page, groups of related entries that aren't in a franchise yet, with an Accept button that creates the franchise.
    - **Watch order:** a franchise's default order follows the sequel chain, falling back to air date. A manual reorder still wins.
    - **"Next up":** on an entry's page, the first sequel you haven't watched.
  - **Depends on:** I1 is recommended first.
  > Progress: the data part is done; the screens are left. Remaining: adding and removing relations by hand in the entry panel, franchise suggestions, watch order and "Next up". Nothing in the app shows relations yet.
  > - The AniList query asks for `relations { edges { relationType node { id type } } }`. The links to other *anime* are kept on the source as `source.relations` (`{ externalId, relationType }`, AniList's raw type), so a relation can be made from either end whichever entry is fetched first. Manga and novels are left out.
  > - `syncSourceRelations` (`apps/server/src/services/sourceRelations.ts`) turns links between AniList-matched entries into `Relation` records. It runs whenever a source is saved: the batch job, `PUT /entries/:id/source`, and creating an entry with a match (F2). SOURCE is mapped too (to `adaptation`, reversed, like PREQUEL). It keeps one relation per pair of entries, never removes one, and only replaces a plain `related` with a specific kind.
  > - **For the hand-editing step:** a relation the user removes will come back on the next fetch unless it's remembered somewhere (e.g. a list of dismissed AniList links).
  > - Tried on a copy of the library: Fetch All refreshed the 793 matched entries in 17 requests and made 142 relations (100 sequels); `animu.json` grew from 1.63 to 1.86 MB. **Run Fetch All once to fill in your library.**
  >
  > Done: the screens. The rules are in the shared `relations.ts`, so both apps can use them.
  > - **By hand:** a "Related" list in the entry panel and on the entry page, read from that entry's side ("Prequel", "Main story", "Source", …), with an Add dialog (role + entry; it says when it replaces the pair's current relation) and a remove button whose toast offers Undo. `POST` / `DELETE /relations`. A removed pair goes on `dismissedRelations`, which the AniList sync skips; adding the relation by hand takes it off again.
  > - **Watch order:** `franchiseWatchOrder` puts every sequel after what it follows, and otherwise goes by air date, so films and side stories land where they aired. It's worked out when shown, so it follows new relations. A hand reorder stores the order and sets `customOrder: true`; "Reset to watch order" clears it. The order follows AniList's story order, not air dates: Dragon Ball Daima (2024) comes before Battle of Gods (2013), because AniList lists Battle of Gods as Daima's sequel.
  > - **Next up:** the first entry reachable through sequels that isn't Watched, taken in watch order, so it agrees with the franchise page where the chain branches (Dragon Ball Z → Daima, not Super). Where the chain branches, the other places you could continue from are listed under it ("The story branches. You could also continue with: …"): unwatched entries that don't follow another unwatched one, so an entry that comes after the main pick (Super, after Daima) isn't offered. `nextUpEntryIds` returns them all, main pick first. No entry in the current library branches yet.
  > - **Suggestions:** on the Franchises page, groups joined by any relation except `related`. On this library, including `related` (AniList's CHARACTER links) merged One Piece, Toriko, Dragon Ball and Dr. Slump into one group; without it there are 95 clean groups. Each card has an editable title (the words the titles share, e.g. "Dragon Ball", or else the first entry's title), entries you can leave out, Create (or "Add to X" when some of the group is already in exactly one franchise) and Dismiss. Dismissed groups are stored and come back only if the group gains an entry. Groups split over two franchises aren't suggested.
  > - New routes: `POST /franchises` (create with entries in one write; the Create dialog used to send one request per entry), `POST /franchises/:id/entries`, `POST /franchises/:id/reset-order`, `POST /franchises/suggestions/dismiss`. `PUT /franchises/:id/entries` now rejects unknown ids and takes entries out of any other franchise, as `PUT /entries/:id/franchise` already did.
  > - The franchise part of F3 (drag-and-drop) was done with this; see F3.
  > - Checked in headless Edge on a copy of the library: creating from a suggestion, the watch order, dragging, Reset, the Related list, remove + Undo, the Add dialog, and Next up on the page and in the panel; no console errors.

- [x] **F2 · "Find on AniList" button in the Add Entry dialog**
  - **Constraint:** search only when the button is clicked, never while typing.
  - **Plan:**
    - Add a "Find on AniList" button next to the title field. It opens the existing `SourceMatchPicker` with the typed title.
    - Choosing a candidate pre-fills the media type (from its format) and remembers the match.
    - After the entry is created, apply the match with `PUT /entries/:id/source`.
    - The dialog works exactly as it does now if you don't use the button.
  > Done differently: `POST /entries` takes an optional `source`, so the entry and its match are saved in one request and one write instead of a create followed by `PUT /entries/:id/source`.
  > - The chosen match shows under the title with a Remove button. Choosing one sets the media type from its format (`mediaTypeForAnilistFormat`, with `ANILIST_FORMATS_BY_MEDIA_TYPE` and `toEntrySource` now in the shared package), and fills in the title only if it's empty.
  > - The picker now hands back the whole result, `format` included, and takes a `confirmLabel` ("Use this match" here). It's opened beside the Add dialog rather than inside it, and `FormDialog` stops its submit event spreading, since React passes events up through portals.
  > - Checked in headless Edge on a copy of the library: Escape closes only the picker, and the created entry has its source, episode length and links.

- [x] **F3 · Drag-and-drop reordering**
  - **Where it applies:** entries in a manual section, a franchise's watch order, and sections within a group on the Sections page.
  - **Plan:**
    - Use a library such as `@dnd-kit/core` + `@dnd-kit/sortable`.
    - Only enable dragging when the sort is "Custom order" and no search or filter is active; otherwise show a short hint explaining why.
    - Keep the number boxes as a keyboard-friendly alternative.
  > Progress: the franchise page is done (with F1); entries in a manual section and sections on the Sections page are left.
  > - `@dnd-kit/core` + `@dnd-kit/sortable`. `EntryGrid` takes `sortable`, which wraps the entries in a sortable list and sends a drop to the same `onReorder` the order boxes use, so a manual section only needs to pass `sortable` when its sort is Custom order and nothing is filtered.
  > - Dragging starts after the pointer moves 6 px, so clicks on a card and its buttons still work, and dnd-kit swallows the click after a drop. A drag never starts in a text field, so the order boxes can still be typed in and selected. No keyboard dragging: the order boxes are the keyboard way.
  > - The franchise reorder is optimistic, so a dropped card stays where it was dropped.
  >
  > Done: manual sections and the Sections page.
  > - The drag pieces moved out of `EntryGrid` into `components/ui/Sortable.tsx` (`SortableList`, `SortableItem`), which both use.
  > - A manual section can be dragged when it's sorted by Custom order ascending, with no search and no filters. Otherwise, if it has more than one entry, a line under the toolbar says what to change. Descending is left out because a drop would land in the reverse place.
  > - On the Sections page each group is its own list, so a section can't be dragged into another group; Edit still changes the group.
  > - Reordering a section's entries and reordering sections are now optimistic too, so a drop doesn't jump back while the request runs.
  > - Fixed on the way: dnd-kit stops the click that ends a drop from reaching React, but not the browser's own action, so dropping a section card followed its link. `SortableList` now cancels that click.
  > - Checked in headless Edge on a copy of the data: dragging in a section, the hint when searching or sorted by title, dragging sections, a cross-group drag doing nothing, and clicks still opening entries and sections; no console errors.

- [x] **F4 · "Surprise me" — random pick from the backlog**
  - **Plan:** a button in the toolbar of list pages (Library, Section, Favorites, Search). It picks a random entry from the list currently shown, so it respects your search and filters (e.g. filter to films first), and opens it in the side panel with a "Pick again" button.
  > Done: the button is in `ListToolbar`, so the four list pages share it; it's disabled when nothing is shown. The panel context (`useEntryPanel`) remembers the list it picked from, and "Pick again" sits next to Expand, never repeats the entry on screen, and skips entries deleted since. Opening an entry any other way (or closing the panel) forgets the list, so Pick again only appears after Surprise me.

- [x] **F5 · Richer statistics: hours watched and year in review**
  - **Plan:**
    - **Hours watched:** add AniList's `duration` (minutes per episode) to the source query and an optional `episodeDuration` field on `EntrySource` (null for legacy sources). Hours watched = Σ progress × duration, with a note when some entries have no duration.
    - **Year in review:** a year selector on the Statistics page showing, for that year: entries finished, episodes, hours, top genres and studios, highest-rated, and the first and last thing finished.
  - **Depends on:** C6 (finish dates) for the year-in-review part.
  > Progress: hours watched is done; year in review is left.
  > - The AniList query asks for `duration`, saved as `source.episodeDuration` (minutes, optional, so older sources stay valid). Statistics has an "Hours watched" card, with a note giving how many counted entries have no episode length.
  > - Changed from the plan: an entry's episodes count as its progress, or, when progress was never set on something finished (`finishedCount > 0`), all of its episodes (`episodesSeen` in `computeStatistics.ts`). 466 of the 480 Watched entries have no progress, so Σ progress × duration would have been close to 0. "Episodes watched" uses the same rule, so the two agree. Rewatches aren't counted again.
  > - On a copy of the library after Fetch All: about 8,600 episodes and 3,400 hours, with 2 entries untimed.
  >
  > Done: year in review, a "Year in Review" group on Statistics after Activity, worked out in `utils/yearInReview.ts`.
  > - An entry counts as finished in a year when its first or latest finish falls in it, by your own clock (like B16). Only those two finishes are stored, so a rewatch between them is lost; an entry finished twice in one year counts once.
  > - Shows entries finished, episodes and hours (the same rules as the cards above, via the shared `addUpWatchTime` and `countGenresAndStudios`), the 5 highest-scored, the first and last finish with their dates, and top genres and studios. Clicking an entry opens it in the side panel (`StatEntryList`).
  > - The year menu lists only years with a finish. It defaults to this year if anything was finished in it, otherwise the latest year; another year is kept in the URL (`?year=2025`), and an unknown one falls back to the default.
  > - No entry in the library has a finish date yet (dates are only recorded since C6, and the backfilled Watched entries have none), so for now the group says so. It fills in as entries are set to Watched, or as dates are entered under Watch history.
  > - Checked in headless Edge against a copy of the data, after giving six entries finish dates in 2025 and 2026: the empty note, the default year, switching years, reload, a bad `?year`, and opening an entry; no console errors.

- [x] **F6 · Smart sections (sections that fill themselves from a rule)**
  - **What it is:** a section whose contents come from a rule instead of being added by hand. Examples: "Watched but unrated", "Favourite films", "Aired 2020 or later", "Backlog OVAs". The data model already has smart sections (`kind: "smart"` with `filter` and `sort`), but nothing works out which entries match and there's no way to create one. Today `sectionEntryIds()` in `apps/frontend/src/types/section.ts` returns `[]` for them.
  - **Plan:**
    - **Rules:** use the filter fields the filter menu already has: statuses, media types, favorite, genres, studios, tags, score range, aired range, and "not in any manual section".
      - The server's `EntryFilter` and the frontend's `EntryFilters` are currently different shapes. Settle on one, ideally in the shared package (I1).
        > Done with I3: `EntryFilters` (with `EMPTY_FILTERS`, `isFiltersActive` and the range types) is in `packages/shared/src/filters.ts`, and `SmartSection.filter` is an `EntryFilters`. The old `SmartSectionFilter` is gone; no stored section used it. Its `unsectioned` rule isn't in `EntryFilters` yet: add it (e.g. `unsectionedOnly`) when building F6, since `applyEntryFilters` will need the sections for it. A list page's URL uses the same shape, so new fields should default to "off" so old links keep working.
    - **Working out membership:** do it on the frontend with `applyEntryFilters` + `sortEntries` (all the data is already loaded). Make `sectionEntryIds()`, or a replacement that takes the entries, return the real list, so counts are correct in the sidebar, the Overview and the Sections page.
    - **Creating and editing:**
      - The Create Section dialog gets a Manual / Smart choice.
      - Smart shows a rule editor (reuse the filter menu's controls), a sort choice, and a live "N entries match" count.
      - Editing a smart section's rules goes through the same dialog. Add a server route to update `filter`/`sort`, and validate the filter contents on the server.
    - **How they behave:**
      - Smart sections show a small "Smart" badge.
      - They can't be "Move" targets (already true).
      - They have no custom order, so they hide the order boxes.
      - An entry can appear in a smart section *and* its manual section at the same time.
      - The Unsorted fallback only looks at manual sections.
  > Done:
  > - "Not in a section" is the new `unsectionedOnly` filter: entries in no manual section other than Unsorted. It's in the filter menu on every list page too (`unsectioned=1` in the URL). `sectionedEntryIds` in the shared package works this out for both apps.
  > - Membership: `sectionEntryIds(section, library)` in `utils/sectionMembership.ts` replaced the shared one; it runs `applyEntryFilters` + `sortEntries` for smart sections and caches the result per library object. The sidebar, Overview, Sections page and section page use it.
  > - Smart sections are left out where an entry should be counted once: the sidebar's group totals, Statistics' section chart, the Source Manager's grouping and an entry's breadcrumb all use manual sections only.
  > - The section dialog moved to `components/section/SectionDialog.tsx`. Creating offers Manual / Smart; Smart shows the filter controls (the filter menu's contents, now `FilterFields`), a sort without "Custom order", and a live "N entries match" count. The kind can't be changed later, since turning a manual section smart would drop its entries.
  > - Server: `PUT /sections/:id` also takes `filter` + `sort` (as a pair, smart sections only), and create and update both check the filter with `validateEntryFilters`. "custom" sort is refused.
  > - A smart section's page has "Edit rules" instead of Add, no order boxes, and its own sort as the default instead of the one in Settings. The Smart badge shows on the page, the Sections page, and as an icon in the sidebar and Overview.
  > - Dialogs are now capped at the window's height and scroll inside, so the long rule editor keeps its buttons in view.
  > - Checked in headless Edge against a copy of the data: creating, editing and saving rules, the counts, and the Library's "Not in a section" filter; no console errors.

- [x] **F7 · Bulk select and bulk actions**
  - **Plan:**
    - **Selecting:**
      - A "Select" toggle in the toolbar of list pages (Library, Section, Favorites, Search, Franchise).
      - While it's on, cards show a small checkbox in a corner. Clicking a card selects or deselects it instead of opening it. Shift-click selects everything between the last click and this one.
      - Esc or toggling "Select" off clears the selection, and so does leaving the page.
    - **Actions:** a bar fixed to the bottom of the page shows *"N selected · Move to section · Set status · Set type · Add to franchise · Fetch source · Favorite / Unfavorite · Delete · Clear"*.
      - Delete asks for confirmation.
      - Fetch source starts the existing batch job with the selected ids.
      - Set status goes through C6's status rules.
    - **Server:** one request per action, e.g. `POST /api/animu/entries/bulk { entryIds, action, value }`, done as a single file write.
  - **Depends on:** C3 (atomic move) and C4 (partial updates).
  > Progress: the server part is done; the screens are left.
  > - `POST /entries/bulk { entryIds, action }` takes one `BulkEntryAction` (shared package): `move`, `setStatus`, `setMediaType`, `setFavorite` or `delete`, in one write. Any unknown id refuses the whole request with a 400 that lists them. Moves append in the order sent. Status goes through `applyStatusChange`, and only entries whose value actually changes get a new `timestamps.updated`. It answers `{ ok, changedCount }`.
  > - Delete and move share `removeEntryFromLibrary` / `moveEntryIntoSection` (`services/entryEdits.ts`) with the single-entry routes, so they clean up the same way.
  > - "Add to franchise" and "Fetch source" need no new route: `POST /franchises`, `POST /franchises/:id/entries` and `POST /sources/batch` already take a list of entries.
  >
  > Done: the screens.
  > - `hooks/useEntrySelection.ts` holds Select mode for a page. Actions apply to `selectedEntryIds`: the selected entries that are still shown, in list order. A selection hidden by a search or filter drops out of the count and comes back when it's shown again. The selection is stored with the page's path, so moving to another page (even another section, which reuses the component) starts clean without an effect. Escape ends Select mode through `useEscapeLayer`, so an open dialog or dropdown takes Escape first.
  > - Select mode is a layer in `EntryGrid`, not a change to the three card components: a checkbox button covers each card, and the card underneath is `inert`, so its own buttons can't be clicked or tabbed to (one Tab stop per card; Space toggles). Shift-click selects the range from the last clicked card (`utils/selectionRange.ts`). Dragging is off while selecting, and the section page's drag hint is hidden.
  > - The Select button is in `ListToolbar` (Library, Section, Favorites, Search); the Franchise page has it beside the view switcher (`SelectToggleButton`). `ToolbarButton` gained a `pressed` state.
  > - `SelectionBar` sticks to the bottom of the page while the list scrolls: count, Select all, Clear, then Move to section, Set status, Set type (`ActionMenu`, a toolbar-style dropdown with no current value), Add to franchise, Favorite / Unfavorite (Unfavorite when every selected entry already is one), Fetch source and Delete (asks first). Each shows a toast saying what it did. `useBulkEntryAction` is optimistic.
  > - Add to franchise: type a name, with existing franchises suggested. A name matching one (ignoring case) adds the entries to it, otherwise a new franchise is created; the dialog says which before you confirm.
  > - Fetch source starts the batch job for the selection; its toast has "View progress", which opens `/source-manager?job=…`. The Source Manager now keeps the job it follows in the URL, so a reload keeps following it too.
  > - Checked in headless Edge on a copy of the data: Select on all five list pages, Shift-click, every action (dates recorded for Set status, moves in list order, the new franchise), the count when a search hides selected entries, Escape, Space, Delete's confirmation, dragging off while selecting, leaving the page, and View progress; no console errors.

- [x] **F8 · Keyboard shortcuts and a quick-jump search (command palette)**
  - **Plan:**
    - **Ctrl+K** opens a search box from anywhere. Typing fuzzy-finds entries, sections, franchises and pages; Enter opens the result.
    - The same box runs commands, e.g. "Add entry", "Open Settings", "Fetch missing sources".
    - **Single keys:**
      - `/` focuses the page's search box.
      - `+` / `-` change episodes while an entry's side panel is open.
      - `?` shows a list of all shortcuts.
    - Shortcuts are ignored while typing in an input or textarea.
  - **Keyboard layouts (important):** not everyone uses a US layout. The owner uses Icelandic, where `/` is Shift+7 and characters like `@ { } [ ] \` need AltGr.
    - Match character shortcuts on `event.key` (the character produced), not `event.code` (the physical key position). Then `/` works however a layout types it.
    - Never use shortcuts that need AltGr characters. Never use Ctrl+Alt combinations: on Windows, AltGr is sent as Ctrl+Alt, so these clash with normal typing.
    - Letter shortcuts with Ctrl (like Ctrl+K) are safe on layouts that have that letter. Avoid ones the browser already uses (Ctrl+P, Ctrl+F, Ctrl+L, …).
    - Show every shortcut in the `?` overlay, and ideally let them be rebound in Settings.
  > Done, including rebinding. Added: a Settings switch that turns every shortcut off.
  > - The default keys are `DEFAULT_SHORTCUT_KEYS` in the shared `shortcuts.ts`; what each shortcut does and where is `SHORTCUTS` (`types/shortcuts.ts`). `useShortcutKeys()` gives the keys in use (changes from Settings over the defaults), which `useShortcut` matches against and the `?` list, the toolbar hint and `aria-keyshortcuts` show. Matching is on `event.key`; anything with Alt is ignored (AltGr arrives as Ctrl+Alt), as is a character still being composed. Single keys are ignored while typing in a field and allow Shift (`/` is Shift+7 on Icelandic); Ctrl+K also accepts ⌘K and works inside fields.
  > - What may fire depends on what's in front: the Escape stack's layers now have a kind (`frontLayerKind()` in `useModalLayer.ts`). `/` needs the page itself; `+` / `−` the side panel (or the entry page with nothing over it); Ctrl+K and `?` the page or the panel. Dropdowns and dialogs block all of them, so leaving a page can't lose a half-filled form. Select mode is a `pageMode` layer: it takes Escape but doesn't block shortcuts.
  > - Palette (`components/commandPalette/`, held by `context/CommandPaletteProvider.tsx` in `Layout`): commands, pages, sections, franchises and entries (English and Japanese titles too), worked out in `utils/paletteItems.ts`. Nothing typed lists commands and pages; one or two letters match as plain text; longer queries are fuzzy, with titles that start with the query first. Groups are ordered by their best match and capped (8 entries, 6 sections, 6 franchises). Entries open in the side panel; pages, sections and franchises navigate and close it. A "Search… Ctrl K" button in the top bar opens it too, and works with shortcuts off.
  > - Commands: Add entry (on a manual section's page the entry goes into that section, like its Add button; the new entry then opens in the panel), Fetch missing sources (toast with the count and View progress), Back up now, Keyboard shortcuts.
  > - `+` / `−` skip a step that would change nothing (at 0 or the total). `APP_PAGES` (`types/pages.ts`) replaced the breadcrumb's page labels.
  > - Settings: "Keyboard shortcuts" switch (`keyboardShortcuts`, default on; older settings files get it from the defaults).
  > - Rebinding, under that switch: click a shortcut's keys, then press new ones (Escape cancels). Stored as `shortcutKeys`, only the changed ones; a shortcut set back to its default is dropped, so it follows any later change to the default. Allowed: one key that types a visible character (Shift counts, so `n` and `N` differ), or Ctrl with a letter browsers don't use (Ctrl+B, I, K, M, Q). Refused with the reason, both in Settings and by the server (`keyComboProblem` / `shortcutKeysProblem`): Alt and AltGr, Ctrl+Shift, dead keys, Enter/arrows/Space and other named keys, the browser's Ctrl shortcuts (Ctrl+P is Print, …), and keys another shortcut already uses. Each changed shortcut has Reset, and there's Reset all.
  > - Also fixed: in development, a dialog's `autoFocus` field (e.g. Add's Title) lost focus to the dialog box when something focusable had focus before it opened, because StrictMode's extra cleanup handed focus back. `useModalLayer` now hands focus back a moment after closing, and only if it was lost, which also keeps a closing layer from taking focus from one opening in its place.
  > - Checked in headless Edge against a copy of the data (58 checks): every shortcut and where it's blocked, Shift+7 as `/`, AltGr, the palette's results, keys and commands, layering and focus return, the Settings switch both ways; no console errors. Rebinding (31 more): recording, Escape, each kind of refused key, clashes, new keys working and old ones not, the `?` list and toolbar hint following, Reset and Reset all.

- [ ] **F9 · Import a list from MyAnimeList or AniList** — *lowest priority; do last.*
  - **What it is:** bring an existing list from those sites into Animulog (one-way, into Animulog only).
  - **Plan:**
    - **MAL:** upload the XML file from MAL's list export.
      - Status mapping: Watching → watching, Completed → watched, On-Hold → on_hold, Dropped → dropped, Plan to Watch → backlog.
      - Score, episodes watched, start/finish dates (MAL's `0000-00-00` means unknown) and times rewatched (becomes `finishedCount`) come across.
    - **AniList:** type a username and fetch that user's public anime list in one `MediaListCollection(userName, type: ANIME)` query. It includes status, score, progress, `startedAt`/`completedAt`, `repeat` and the media id.
    - **Sources:** attach them by exact id, with no title guessing. AniList items already have the AniList id. MAL items are looked up in batches with `Page { media(idMal_in: [...], type: ANIME) }`, 50 per request, using the existing rate limiter.
    - **Review screen:** reuse the text-import preview. Match existing entries by source id first, then by title; show New / Update and let rows be edited or removed before committing.
    - Imported dates are written directly and do **not** run C6's status rules.
