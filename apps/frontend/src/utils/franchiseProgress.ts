// utils/franchiseProgress.ts
// How far along a franchise is, and what to watch next in it. Works the same for a saved franchise and a
// suggested one: both are a list of entries in watch order.
import { type Animu, type Entry, type EntryId, franchiseDisplayOrder, type FranchiseSuggestion, MEDIA_TYPE_LABELS, MEDIA_TYPES, type MediaType } from "@animulog/shared";
import { episodesSeen } from "./episodes";
import { airedYearOf, hoursFor, sumOf, totalEpisodesOf, totalHoursOf } from "./statistics/common";

export type UpNextReason = "continue" | "next" | "start";

export interface FranchiseUpNext {
	entry: Entry;
	/** "continue": started (watching or on hold); "next": follows what you've watched; "start": nothing watched yet. */
	reason: UpNextReason;
}

export interface FranchiseProgress {
	entries: Entry[];
	watchedCount: number;
	droppedCount: number;
	/** Entries counted as done: watched, plus dropped ones, which won't be watched. */
	doneCount: number;
	typeCounts: { mediaType: MediaType; label: string; count: number }[];
	firstAiredYear: number | null;
	lastAiredYear: number | null;
	totalEpisodes: number;
	episodesSeen: number;
	totalHours: number;
	hoursSeen: number;
	/** What to watch now, or null when everything is watched or dropped. */
	upNext: FranchiseUpNext | null;
	/** Other entries you could also go on to, where the story branches (e.g. a side story next to the sequel). */
	alsoReady: Entry[];
	/** Each entry's 1-based place in the watch order. */
	positionOf: Map<EntryId, number>;
}

const isDone = (entry: Entry) => entry.status === "watched" || entry.status === "dropped";
const isStarted = (entry: Entry) => entry.status === "watching" || entry.status === "on_hold";

/**
 * Progress through `orderedIds` (a franchise in watch order). Up next is something you've started, or else the
 * first entry whose prequels in the franchise are all done, so a sequel never comes before what it follows.
 */
export const franchiseProgress = (orderedIds: EntryId[], library: Pick<Animu, "entries" | "relations">): FranchiseProgress => {
	const entries = orderedIds.map((entryId) => library.entries[entryId]).filter((entry): entry is Entry => entry !== undefined);
	const memberIds = new Set(entries.map((entry) => entry.id));
	const prequelsOf = (entryId: EntryId) =>
		library.relations
			.filter((relation) => relation.kind === "sequel" && relation.to === entryId && memberIds.has(relation.from))
			.map((relation) => library.entries[relation.from]);

	const started = entries.filter(isStarted);
	const ready = entries.filter((entry) => !isDone(entry) && !isStarted(entry) && prequelsOf(entry.id).every(isDone));
	const anyWatched = entries.some((entry) => entry.status === "watched");
	const upNext: FranchiseUpNext | null = started[0] ? { entry: started[0], reason: "continue" } : ready[0] ? { entry: ready[0], reason: anyWatched ? "next" : "start" } : null;
	const alsoReady = [...started, ...ready].filter((entry) => entry.id !== upNext?.entry.id);

	const airedYears = entries.map(airedYearOf).filter((year): year is number => year !== null);
	return {
		entries,
		watchedCount: entries.filter((entry) => entry.status === "watched").length,
		droppedCount: entries.filter((entry) => entry.status === "dropped").length,
		doneCount: entries.filter(isDone).length,
		typeCounts: MEDIA_TYPES.map((mediaType) => ({
			mediaType,
			label: MEDIA_TYPE_LABELS[mediaType],
			count: entries.filter((entry) => entry.mediaType === mediaType).length,
		})).filter((typeCount) => typeCount.count > 0),
		firstAiredYear: airedYears.length > 0 ? Math.min(...airedYears) : null,
		lastAiredYear: airedYears.length > 0 ? Math.max(...airedYears) : null,
		totalEpisodes: sumOf(entries, totalEpisodesOf),
		episodesSeen: sumOf(entries, episodesSeen),
		totalHours: sumOf(entries, totalHoursOf),
		hoursSeen: sumOf(entries, (entry) => hoursFor(entry, episodesSeen(entry))),
		upNext,
		alsoReady,
		positionOf: new Map(entries.map((entry, index) => [entry.id, index + 1])),
	};
};

export const UP_NEXT_LABELS: Record<UpNextReason, string> = {
	continue: "Continue",
	next: "Up next",
	start: "Start here",
};

export interface FranchiseUpNextEntry {
	entry: Entry;
	franchiseTitle: string;
}

/**
 * For every franchise (saved, or suggested and not yet saved) where you've watched something, the entry that comes
 * next. Entries you've already started are left out: they're in Continue watching.
 */
export const franchiseUpNextEntries = (library: Animu, suggestions: FranchiseSuggestion[]): FranchiseUpNextEntry[] => {
	const franchises = [
		...Object.values(library.franchises).map((franchise) => ({ title: franchise.title, orderedIds: franchiseDisplayOrder(franchise, library) })),
		...suggestions.filter((suggestion) => suggestion.franchiseId === null).map((suggestion) => ({ title: suggestion.title, orderedIds: suggestion.entryIds })),
	];
	const upNextEntries = new Map<EntryId, FranchiseUpNextEntry>();
	for (const franchise of franchises) {
		const upNext = franchiseProgress(franchise.orderedIds, library).upNext;
		if (upNext?.reason === "next" && !upNextEntries.has(upNext.entry.id)) upNextEntries.set(upNext.entry.id, { entry: upNext.entry, franchiseTitle: franchise.title });
	}
	return [...upNextEntries.values()];
};
