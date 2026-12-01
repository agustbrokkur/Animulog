// utils/applyEntryFilters.ts
import {
	type Animu,
	type DateRange,
	type Entry,
	type EntryFilters,
	type EntryId,
	isFiltersActive,
	type NumberRange,
	resolveEntry,
	sectionedEntryIds,
	withFilterDefaults,
} from "@animulog/shared";
import { episodesSeen } from "./episodes";

/** What filtering reads from the library besides the entries themselves. */
export type FilterLibrary = Pick<Animu, "entries" | "sections" | "relations">;

const inRange = (value: number | null, range: NumberRange) => {
	if (value == null) return !(range.min != null || range.max != null); // exclude unknowns if range is active
	if (range.min != null && value < range.min) return false;
	if (range.max != null && value > range.max) return false;
	return true;
};

/**
 * How a date range's days are laid out in time. A range's bounds are the chosen days (midnight UTC, see `DateRange`).
 * - `"utc"`: for calendar dates stored as midnight UTC, like AniList's air dates.
 * - `"local"`: for moments in time, like when you finished something, so a day means the day on your own clock.
 */
type DayKind = "utc" | "local";

/** The start of `chosenDay` (midnight UTC that day), or of a day `dayOffset` days after it, laid out as `dayKind`. */
const startOfDay = (chosenDay: number, dayKind: DayKind, dayOffset = 0): number => {
	const chosenDate = new Date(chosenDay);
	const [year, month, day] = [chosenDate.getUTCFullYear(), chosenDate.getUTCMonth(), chosenDate.getUTCDate() + dayOffset];
	return dayKind === "utc" ? Date.UTC(year, month, day) : new Date(year, month, day).getTime();
};

/** Both days are included: the range runs from the start of `from` to the start of the day after `to`. */
const inDateRange = (value: number | null, range: DateRange, dayKind: DayKind) => {
	if (value == null) return !(range.from != null || range.to != null);
	if (range.from != null && value < startOfDay(range.from, dayKind)) return false;
	if (range.to != null && value >= startOfDay(range.to, dayKind, 1)) return false;
	return true;
};

/** Entries that are the sequel (in the library's own relations) of an entry you've watched. */
export const sequelsOfWatchedIds = (library: Pick<Animu, "entries" | "relations">): Set<EntryId> => {
	const sequelIds = new Set<EntryId>();
	for (const relation of library.relations) {
		if (relation.kind === "sequel" && library.entries[relation.from]?.status === "watched" && library.entries[relation.to]) sequelIds.add(relation.to);
	}
	return sequelIds;
};

/**
 * The entries that match `filters`. The library is only read for "Not in a section" (`unsectionedOnly`), where
 * an entry counts as in a section when a manual section other than Unsorted holds it, and for "Sequel to
 * something watched" (`followsWatchedOnly`). A filter stored before some of its fields existed works too.
 */
export const applyEntryFilters = (entries: Entry[], storedFilters: EntryFilters, library: FilterLibrary): Entry[] => {
	const filters = withFilterDefaults(storedFilters);
	if (!isFiltersActive(filters)) return entries;

	const sectionedIds = filters.unsectionedOnly ? sectionedEntryIds(library.sections) : null;
	const followsWatchedIds = filters.followsWatchedOnly ? sequelsOfWatchedIds(library) : null;

	return entries.filter((entry) => {
		if (filters.mediaTypes.length > 0 && !filters.mediaTypes.includes(entry.mediaType)) return false;
		if (filters.statuses.length > 0 && !filters.statuses.includes(entry.status)) return false;
		if (filters.favoriteOnly && !entry.favorite) return false;
		if (sectionedIds?.has(entry.id)) return false;
		if (followsWatchedIds && !followsWatchedIds.has(entry.id)) return false;
		if (filters.genres.length > 0 && !filters.genres.some((genre) => entry.source?.genres.includes(genre))) return false;
		if (filters.studios.length > 0 && !filters.studios.some((studio) => entry.source?.studios.includes(studio))) return false;
		if (filters.tags.length > 0 && !filters.tags.some((tag) => entry.tags?.includes(tag))) return false;

		if (!inRange(resolveEntry(entry).displayTotalEpisodes, filters.episodeRange)) return false;
		if (!inRange(entry.score, filters.scoreRange)) return false;
		if (!inRange(entry.source?.communityRating ?? null, filters.communityScoreRange)) return false;
		if (!inRange(episodesSeen(entry), filters.seenRange)) return false;

		if (!inDateRange(entry.source?.airedFrom ?? null, filters.airedRange, "utc")) return false;
		if (!inDateRange(entry.timestamps.lastStarted, filters.startedRange, "local")) return false;
		if (!inDateRange(entry.timestamps.lastFinished, filters.finishedRange, "local")) return false;
		if (!inDateRange(entry.timestamps.lastDropped, filters.droppedRange, "local")) return false;

		return true;
	});
};
