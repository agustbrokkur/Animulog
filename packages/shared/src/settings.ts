import { DEFAULT_SORT, type EntrySort, type Status, type ViewMode } from "./constants.ts";

/** settings.json: what's on the Settings page. */
export type Settings = {
	/** Status for entries created without one. */
	defaultEntryStatus: Status;
	/** Sort and view a list page starts with. */
	defaultSort: EntrySort;
	defaultViewMode: ViewMode;
	autoBackup: { enabled: boolean; intervalHours: number };
	/** Throttle for AniList requests (search and batch source fetching). AniList's normal limit is 90/min, currently degraded to 30/min — keep this under that. */
	anilistRequestsPerMinute: number;
};

/** Used for any field missing from settings.json, so files written before a field existed still work. */
export const DEFAULT_SETTINGS: Settings = {
	defaultEntryStatus: "unsorted",
	defaultSort: DEFAULT_SORT,
	defaultViewMode: "grid",
	autoBackup: { enabled: false, intervalHours: 24 },
	anilistRequestsPerMinute: 24,
};
