# Data files

The exact fields are defined in the shared package, [`packages/shared/src/`](../../../../packages/shared/src/), which is the source of truth for both apps. This file describes the shape of each file and the rules the types alone don't show.

## animu.json

```jsonc
{
  "entries":    { "<EntryId>": Entry, ... },
  "sections":   { "<SectionId>": Section, ... },
  "franchises": { "<FranchiseId>": Franchise, ... },
  "relations":  [ Relation, ... ],
  "dismissedRelations":            [ { "from": "<EntryId>", "to": "<EntryId>" }, ... ],
  "dismissedFranchiseSuggestions": [ [ "<EntryId>", ... ], ... ]
}
```

The two `dismissed…` lists are missing from libraries (and backups) written before they existed; the server adds them, empty, when it reads the file.

Containers own membership. Sections and franchises store their entries' ids; entries don't store which sections or franchise they're in. Reverse lookups are worked out when needed (`buildIndex` in the shared `library.ts`) and never saved.

### Ids

| Kind | Format | Example |
|------|--------|---------|
| Entry | `ent_` + 16 characters | `ent_V04W5S8K3XV1DQQN` |
| Section | `sec_` + 16 characters | `sec_J1BR7G06WDFTEM5X` |
| System section | `sec_sys_` + a name | `sec_sys_unsorted` |
| Franchise | `fr_` + 16 characters | `fr_7HKD2M9QX0B4TN5R` |

The 16 characters are random, from an alphabet without I, L, O and U so they can't be mistaken for 1 and 0. Ids are never reused. Relations have no id of their own.

In TypeScript the ids are "branded" ([`ids.ts`](../../../../packages/shared/src/ids.ts)), so an entry id can't be used where a section id is expected. An id from outside the typed data, like a URL, is converted once with `asEntryId`, `asSectionId` or `asFranchiseId`.

### Entry ([`entry.ts`](../../../../packages/shared/src/entry.ts))

- `title` is the title you chose. It's always set and is what source searches use.
- `status` is one of `unsorted`, `backlog`, `watching`, `on_hold`, `watched`, `dropped`.
- `mediaType` is one of `film`, `tv`, `ova`, `special`, `other`.
- `progress` (episodes watched) and `status` are independent. Changing one never changes the other.
- `source` is a **cache** of AniList data (titles, synopsis, studios, genres, cover, episode count, air dates, minutes per episode, and AniList's links to other anime). Deleting every `source` loses nothing you typed. `null` means not fetched yet, and `provider: "legacy"` marks a placeholder that still needs fetching. `episodeDuration` and `relations` are missing on sources fetched before they were added; a refetch fills them in.
- `coverOverride` and `totalEpisodesOverride` take priority over the same values from `source` when set.
- `timestamps`:
  - `added`, and `updated` (set by the server on every write).
  - Watch history: `firstStarted`, `lastStarted`, `firstFinished`, `lastFinished`, `lastDropped` and `finishedCount`. The server fills these in from status changes (rules in [`services/statusHistory.ts`](../services/statusHistory.ts)). `null` means unknown.
  - The rewatch count is `finishedCount - 1`.

All times are milliseconds since 1970 (UTC).

### Section ([`library.ts`](../../../../packages/shared/src/library.ts))

- `kind: "manual"` sections list their entries in `entryIds`, in display order. An entry is in at most one manual section; moving it (`POST /entries/:id/move`) takes it out of the others.
- `kind: "smart"` sections have a `filter` (the same `EntryFilters` a list page's filter menu uses, in [`filters.ts`](../../../../packages/shared/src/filters.ts)) and a `sort` instead. Their entries are never stored: the frontend works them out from the rule when it shows them (`utils/sectionMembership.ts`). `sort` is never `custom`, and the server checks the filter has exactly the known fields.
- `group` (`watching`, `watched`, `backlog`, `other`) only decides where the section appears in the sidebar and its colour.
- `order` is the section's position across all sections.
- `system: true` sections can be renamed but not deleted. Only the server creates them.
- **Unsorted** always has the id `sec_sys_unsorted`. Entries that aren't in any manual section *show* in it, but aren't stored in its `entryIds` (`withUnsortedFallback` in `utils/fileUtils.ts`).

### Franchise ([`library.ts`](../../../../packages/shared/src/library.ts))

- `entryIds` lists the franchise's entries. Its order only counts when `customOrder` is `true`.
- `customOrder` is `true` once you've reordered the franchise by hand (`PUT /franchises/:id/entries`), and `false` or missing otherwise. Without it, the franchise is shown in its **watch order**, worked out when shown (`franchiseWatchOrder` in the shared [`relations.ts`](../../../../packages/shared/src/relations.ts)): every sequel after the entry it follows, and otherwise by air date. "Reset to watch order" sets it back to `false`.
- An entry is in at most one franchise; adding it to one takes it out of the other. A franchise left with no entries is deleted.
- **Suggestions** aren't stored. The Franchises page works them out from the relations (`franchiseSuggestions`), leaving out `related`, which AniList also uses for loose links such as shared characters. `dismissedFranchiseSuggestions` holds the entry ids of dismissed suggestions; a suggestion stays hidden while all its entries are in one of these lists, so it comes back if the group gains an entry.

### Relation ([`library.ts`](../../../../packages/shared/src/library.ts))

- `{ from, to, kind }`, stored in one direction only, e.g. `from` the first season `to` its sequel with `kind: "sequel"`. The reverse ("prequel") is worked out when needed.
- Deleting an entry removes every relation that mentions it, and takes it out of both `dismissed…` lists.
- At most one relation per pair of entries.
- Saving an AniList source (a fetch, a match picked by hand, or an entry added with a match) adds relations to the library's other AniList-matched entries, from the links in `source.relations` on both ends ([`services/sourceRelations.ts`](../services/sourceRelations.ts)). It never removes one, only replaces a plain `related` with a more specific kind, and skips pairs in `dismissedRelations`.
- Relations can also be added and removed by hand (`POST` / `DELETE /relations`). Adding one replaces the pair's old relation. Removing one adds the pair to `dismissedRelations`, so AniList doesn't relate them again; adding a relation by hand takes the pair back off that list.

## settings.json

Settings from the app's Settings page ([`settings.ts`](../../../../packages/shared/src/settings.ts)): the default status for new entries, the default sort and view, auto-backup (on/off, the interval in hours, and how many automatic backups to keep), and the AniList request rate. Fields missing from the file fall back to the defaults in `DEFAULT_SETTINGS`.

## backups/

Copies of `animu.json` named `animu-YYYYMMDDHHMMSSmmm.json` (the creation time in UTC), with `-auto` or `-safety` before `.json` for automatic and safety backups; manual backups, and every backup made before kinds existed, have no suffix. See the root README for how backups are made and restored.
