import type { MediaType, Status } from "./constants.ts";

export interface NumberRange {
	min: number | null;
	max: number | null;
}

/**
 * Bounds are Unix milliseconds at midnight UTC of the chosen day, as a date input gives them.
 * Both days are included: `to` covers the whole of its day (see `applyEntryFilters`).
 */
export interface DateRange {
	from: number | null;
	to: number | null;
}

/**
 * Which entries a list shows. Used by the filter menu, a list page's URL and a smart section's rule.
 * An empty list or range means "don't filter on this"; a list matches entries that have any of its values.
 * New fields must default to "off", so links and smart sections saved before they existed keep working.
 */
export interface EntryFilters {
	mediaTypes: MediaType[];
	statuses: Status[];
	genres: string[];
	studios: string[];
	tags: string[];
	favoriteOnly: boolean;
	/** Only entries in no manual section, or only in Unsorted (which is where those show up). */
	unsectionedOnly: boolean;
	/** Only entries that are the sequel of an entry you've watched (from the library's own sequel relations). */
	followsWatchedOnly: boolean;

	/** Total episodes after any override (`totalEpisodesOverride ?? source.totalEpisodes`). */
	episodeRange: NumberRange;
	/** Your own score (`entry.score`). */
	scoreRange: NumberRange;
	/** AniList's score (`source.communityRating`). */
	communityScoreRange: NumberRange;
	/** Episodes you've seen: progress, or every episode of something finished with no progress set. */
	seenRange: NumberRange;

	/** `source.airedFrom` */
	airedRange: DateRange;
	/** `timestamps.lastStarted` */
	startedRange: DateRange;
	/** `timestamps.lastFinished` */
	finishedRange: DateRange;
	/** `timestamps.lastDropped` */
	droppedRange: DateRange;
}

export type NumberRangeKey = "episodeRange" | "scoreRange" | "communityScoreRange" | "seenRange";
export type DateRangeKey = "airedRange" | "startedRange" | "finishedRange" | "droppedRange";

export const EMPTY_RANGE: NumberRange = { min: null, max: null };
export const EMPTY_DATE_RANGE: DateRange = { from: null, to: null };

export const EMPTY_FILTERS: EntryFilters = {
	mediaTypes: [],
	statuses: [],
	genres: [],
	studios: [],
	tags: [],
	favoriteOnly: false,
	unsectionedOnly: false,
	followsWatchedOnly: false,
	episodeRange: EMPTY_RANGE,
	scoreRange: EMPTY_RANGE,
	communityScoreRange: EMPTY_RANGE,
	seenRange: EMPTY_RANGE,
	airedRange: EMPTY_DATE_RANGE,
	startedRange: EMPTY_DATE_RANGE,
	finishedRange: EMPTY_DATE_RANGE,
	droppedRange: EMPTY_DATE_RANGE,
};

/**
 * A stored filter with every field present. A smart section saved before a field existed doesn't have it,
 * and a missing field means that filter is off.
 */
export const withFilterDefaults = (filters: Partial<EntryFilters>): EntryFilters => ({ ...EMPTY_FILTERS, ...filters });

export const isRangeActive = (range: NumberRange): boolean => range.min != null || range.max != null;
export const isDateRangeActive = (range: DateRange): boolean => range.from != null || range.to != null;

export const isFiltersActive = (filters: EntryFilters): boolean =>
	filters.mediaTypes.length > 0 ||
	filters.statuses.length > 0 ||
	filters.genres.length > 0 ||
	filters.studios.length > 0 ||
	filters.tags.length > 0 ||
	filters.favoriteOnly ||
	filters.unsectionedOnly ||
	filters.followsWatchedOnly ||
	isRangeActive(filters.episodeRange) ||
	isRangeActive(filters.scoreRange) ||
	isRangeActive(filters.communityScoreRange) ||
	isRangeActive(filters.seenRange) ||
	isDateRangeActive(filters.airedRange) ||
	isDateRangeActive(filters.startedRange) ||
	isDateRangeActive(filters.finishedRange) ||
	isDateRangeActive(filters.droppedRange);
