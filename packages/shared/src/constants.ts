// The fixed lists the data model is built from, with the labels both apps show for them.
// Colours and icons are frontend-only and live in the frontend's types/ folder.

/** Single source of truth for watch state. */
export type Status = "unsorted" | "backlog" | "watching" | "on_hold" | "watched" | "dropped";
export const STATUSES: readonly Status[] = ["unsorted", "backlog", "watching", "on_hold", "watched", "dropped"];
export const STATUS_LABELS: Record<Status, string> = {
	unsorted: "Unsorted",
	backlog: "Backlog",
	watching: "Watching",
	on_hold: "On Hold",
	watched: "Watched",
	dropped: "Dropped",
};

export type MediaType = "film" | "tv" | "ova" | "special" | "other";
export const MEDIA_TYPES: readonly MediaType[] = ["film", "tv", "ova", "special", "other"];
export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
	film: "Film",
	tv: "TV",
	ova: "OVA",
	special: "Special",
	other: "Other",
};

/** Where a section appears in the sidebar, and its colour. Purely presentational; `Status` is the watch state. */
export type GroupType = "watching" | "watched" | "backlog" | "other";
/** In sidebar order. */
export const GROUP_TYPES: readonly GroupType[] = ["watching", "backlog", "watched", "other"];
export const GROUP_TYPE_LABELS: Record<GroupType, string> = {
	watching: "In Progress",
	backlog: "Backlog",
	watched: "Watched",
	other: "Other",
};

/** What a list can be sorted by. "custom" is the order stored in a section or franchise. */
export type SortKey = "custom" | "title" | "score" | "communityRating" | "episodesWatched" | "totalEpisodes" | "addedAt" | "startedAt" | "finishedAt" | "aired";
export const SORT_KEYS: readonly SortKey[] = ["custom", "title", "score", "communityRating", "episodesWatched", "totalEpisodes", "addedAt", "startedAt", "finishedAt", "aired"];
export type SortDirection = "asc" | "desc";
export type EntrySort = { key: SortKey; direction: SortDirection };
export const DEFAULT_SORT: EntrySort = { key: "custom", direction: "asc" };

export type ViewMode = "detail" | "list" | "grid";
export const VIEW_MODES: readonly ViewMode[] = ["detail", "list", "grid"];
