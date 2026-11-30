import type { MediaType, Status } from "./constants.ts";
import type { EntryId } from "./ids.ts";

/** A cache of provider data, not user input. Deleting every `source` on every entry must lose nothing the user typed. */
export type EntrySource = {
	provider: "mal" | "anilist" | "legacy"; // "legacy" = migrated, no real provider id
	externalId: string;
	fetchedAt: number;

	englishTitle: string;
	japaneseTitle: string;
	synopsis: string;
	studios: string[];
	genres: string[];
	coverUrl: string | null;
	totalEpisodes: number | null;
	communityRating: number | null;
	airedFrom: number | null;
	airedTo: number | null;
};

/** All times are milliseconds since 1970 (UTC). The watch-history fields are filled in by the server from status changes. */
export type EntryTimestamps = {
	added: number;
	/** Set by the server on every write. */
	updated: number;

	firstStarted: number | null;
	lastStarted: number | null;

	firstFinished: number | null;
	lastFinished: number | null;
	/** 0 when never finished. Rewatch count is `finishedCount - 1`. */
	finishedCount: number;

	/** Most recent drop. Deliberately not counted — a drop is terminal. */
	lastDropped: number | null;
};

export type Entry = {
	id: EntryId;
	mediaType: MediaType;
	/** The title the user chose for this entry — used to search/match providers, not a fallback over `source`. Always set, even for custom entries with no `source` yet. */
	title: string;
	status: Status;
	favorite: boolean;
	note: string | null;
	/** Personal rating: null (unrated) or 1-10. */
	score: number | null;
	/** Episodes watched. Independent of `status`: changing one never changes the other. */
	progress: number | null;

	coverOverride: string | null;
	/** null = defer to source.totalEpisodes */
	totalEpisodesOverride: number | null;
	tags: string[];

	/** null for custom entries (VNs, western, unmatched) and ones not fetched yet. */
	source: EntrySource | null;

	timestamps: EntryTimestamps;
};

/** Fields a client may change on an entry. `id`, `source` and `timestamps` (as a whole) are never client-settable. */
export type EditableEntryField = Exclude<keyof Entry, "id" | "source" | "timestamps">;
/** `updated` is left out on purpose: the server sets it on every write. */
export type EditableTimestampField = Exclude<keyof EntryTimestamps, "updated">;

/** Body of PATCH /entries/:id. Every field is optional; only the fields sent are changed. */
export type EntryPatch = Partial<Pick<Entry, EditableEntryField>> & {
	timestamps?: Partial<Pick<EntryTimestamps, EditableTimestampField>>;
};

/** Body of POST /entries. A new entry always starts with `source: null`; status defaults to the one in Settings when left out. */
export type CreateEntry = Omit<Entry, "id" | "timestamps" | "source" | "status"> & { status?: Status };

/** True when `source` is either absent or a "legacy" placeholder with no real provider data — both cases a source fetch should treat as unfetched. */
export const needsSourceFetch = (entry: Pick<Entry, "source">): boolean => entry.source === null || entry.source.provider === "legacy";

export type ResolvedEntry = Entry & { displayTitle: string; displayCover: string | null; displayTotalEpisodes: number | null };

/** The values to display for an entry: the user's overrides first, then the source's. */
export const resolveEntry = (entry: Entry): ResolvedEntry => ({
	...entry,
	// `title` is always meant to be set — the fallback chain only protects entries written before this field existed.
	displayTitle: entry.title || entry.source?.englishTitle || entry.source?.japaneseTitle || "Untitled",
	displayCover: entry.coverOverride ?? entry.source?.coverUrl ?? null,
	displayTotalEpisodes: entry.totalEpisodesOverride ?? entry.source?.totalEpisodes ?? null,
});
