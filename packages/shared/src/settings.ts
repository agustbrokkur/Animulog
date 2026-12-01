import { DEFAULT_SORT, type EntrySort, type Status, type ViewMode } from "./constants.ts";
import type { ShortcutKeys } from "./shortcuts.ts";
import { DEFAULT_OVERVIEW_SHELVES, type OverviewShelf } from "./overviewShelves.ts";

/** settings.json: what's on the Settings page. */
export type Settings = {
	/** Status for entries created without one. */
	defaultEntryStatus: Status;
	/** Sort and view a list page starts with. */
	defaultSort: EntrySort;
	defaultViewMode: ViewMode;
	/** `keepCount`: how many automatic backups to keep; older ones are deleted. Manual and safety backups are never deleted automatically. */
	autoBackup: { enabled: boolean; intervalHours: number; keepCount: number };
	/** Throttle for AniList requests (search and batch source fetching). AniList's normal limit is 90/min, currently degraded to 30/min — keep this under that. */
	anilistRequestsPerMinute: number;
	/** Whether keyboard shortcuts (Ctrl+K, `/`, `+` / `-`, `?`) are on. The toolbar's search button opens the command palette either way. */
	keyboardShortcuts: boolean;
	/** Shortcuts given other keys in Settings; the rest use `DEFAULT_SHORTCUT_KEYS`. */
	shortcutKeys: ShortcutKeys;
	/** The Overview page's shelves, in order. See `withOverviewShelfDefaults` for reading a stored list. */
	overviewShelves: OverviewShelf[];
};

/** Used for any field missing from settings.json, so files written before a field existed still work. */
export const DEFAULT_SETTINGS: Settings = {
	defaultEntryStatus: "unsorted",
	defaultSort: DEFAULT_SORT,
	defaultViewMode: "grid",
	autoBackup: { enabled: false, intervalHours: 24, keepCount: 10 },
	anilistRequestsPerMinute: 24,
	keyboardShortcuts: true,
	shortcutKeys: {},
	overviewShelves: DEFAULT_OVERVIEW_SHELVES,
};
