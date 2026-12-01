// utils/listUrlParams.ts
// How a list page's search, filters, sort and view are written in its URL, e.g.
//   /anime?q=bebop&status=watching&status=backlog&type=film&score=7..10&anilist-score=8..&aired=2020-01-01..&sort=score-desc&view=list
// Lists repeat their parameter, so values can hold any character. Ranges are `min..max`, either side optional.
// Values that aren't recognised are ignored, so an old or hand-edited link still opens.
import {
	type DateRange,
	type DateRangeKey,
	EMPTY_DATE_RANGE,
	EMPTY_FILTERS,
	EMPTY_RANGE,
	type EntryFilters,
	type EntrySort,
	MEDIA_TYPES,
	type NumberRange,
	type NumberRangeKey,
	SORT_KEYS,
	type SortDirection,
	STATUSES,
	VIEW_MODES,
	type ViewMode,
} from "@animulog/shared";

export const SEARCH_PARAM = "q";
export const SORT_PARAM = "sort";
export const VIEW_PARAM = "view";

const FAVORITE_PARAM = "favorite";
const UNSECTIONED_PARAM = "unsectioned";
const FOLLOWS_WATCHED_PARAM = "sequel-of-watched";
const RANGE_SEPARATOR = "..";
const SORT_SEPARATOR = "-";

type ListFilterKey = "statuses" | "mediaTypes" | "genres" | "studios" | "tags";

const LIST_PARAMS: Record<ListFilterKey, string> = {
	statuses: "status",
	mediaTypes: "type",
	genres: "genre",
	studios: "studio",
	tags: "tag",
};

const NUMBER_RANGE_PARAMS: Record<NumberRangeKey, string> = {
	episodeRange: "episodes",
	scoreRange: "score",
	communityScoreRange: "anilist-score",
	seenRange: "seen",
};

const DATE_RANGE_PARAMS: Record<DateRangeKey, string> = {
	airedRange: "aired",
	startedRange: "started",
	finishedRange: "finished",
	droppedRange: "dropped",
};

/** Every parameter that holds part of the filters, in the order they're written. */
const FILTER_PARAMS = [...Object.values(LIST_PARAMS), FAVORITE_PARAM, UNSECTIONED_PARAM, FOLLOWS_WATCHED_PARAM, ...Object.values(NUMBER_RANGE_PARAMS), ...Object.values(DATE_RANGE_PARAMS)];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ---- Single values ----

const parseNumber = (text: string): number | null => {
	if (text.trim() === "") return null;
	const value = Number(text);
	return Number.isFinite(value) && value >= 0 ? value : null;
};

/** `2024-05-10` → midnight UTC that day, the same value a date input gives. */
const parseDate = (text: string): number | null => {
	if (!DATE_PATTERN.test(text)) return null;
	const milliseconds = new Date(text).getTime();
	return Number.isFinite(milliseconds) ? milliseconds : null;
};

const formatDate = (milliseconds: number): string => new Date(milliseconds).toISOString().slice(0, 10);

const splitRange = (text: string | null): [string, string] | null => {
	if (text === null) return null;
	const separatorIndex = text.indexOf(RANGE_SEPARATOR);
	if (separatorIndex === -1) return null;
	return [text.slice(0, separatorIndex), text.slice(separatorIndex + RANGE_SEPARATOR.length)];
};

const formatRange = (lower: string, upper: string): string => `${lower}${RANGE_SEPARATOR}${upper}`;

const uniqueValues = <Value,>(values: Value[]): Value[] => Array.from(new Set(values));

// ---- Filters ----

const readNumberRange = (text: string | null): NumberRange => {
	const bounds = splitRange(text);
	if (!bounds) return EMPTY_RANGE;
	const range = { min: parseNumber(bounds[0]), max: parseNumber(bounds[1]) };
	return range.min === null && range.max === null ? EMPTY_RANGE : range;
};

const readDateRange = (text: string | null): DateRange => {
	const bounds = splitRange(text);
	if (!bounds) return EMPTY_DATE_RANGE;
	const range = { from: parseDate(bounds[0]), to: parseDate(bounds[1]) };
	return range.from === null && range.to === null ? EMPTY_DATE_RANGE : range;
};

export const readFilters = (params: URLSearchParams): EntryFilters => {
	const readList = (paramName: string) => uniqueValues(params.getAll(paramName).filter((value) => value !== ""));

	const filters: EntryFilters = {
		...EMPTY_FILTERS,
		statuses: readList(LIST_PARAMS.statuses).filter((value) => (STATUSES as readonly string[]).includes(value)) as EntryFilters["statuses"],
		mediaTypes: readList(LIST_PARAMS.mediaTypes).filter((value) => (MEDIA_TYPES as readonly string[]).includes(value)) as EntryFilters["mediaTypes"],
		genres: readList(LIST_PARAMS.genres),
		studios: readList(LIST_PARAMS.studios),
		tags: readList(LIST_PARAMS.tags),
		favoriteOnly: params.get(FAVORITE_PARAM) === "1",
		unsectionedOnly: params.get(UNSECTIONED_PARAM) === "1",
		followsWatchedOnly: params.get(FOLLOWS_WATCHED_PARAM) === "1",
	};
	for (const [rangeKey, paramName] of Object.entries(NUMBER_RANGE_PARAMS) as [NumberRangeKey, string][]) {
		filters[rangeKey] = readNumberRange(params.get(paramName));
	}
	for (const [rangeKey, paramName] of Object.entries(DATE_RANGE_PARAMS) as [DateRangeKey, string][]) {
		filters[rangeKey] = readDateRange(params.get(paramName));
	}
	return filters;
};

/** Replaces the filter parameters in `params` with `filters`; other parameters are kept. */
export const writeFilters = (params: URLSearchParams, filters: EntryFilters): void => {
	FILTER_PARAMS.forEach((paramName) => params.delete(paramName));

	for (const [filterKey, paramName] of Object.entries(LIST_PARAMS) as [ListFilterKey, string][]) {
		uniqueValues<string>(filters[filterKey]).forEach((value) => params.append(paramName, value));
	}
	if (filters.favoriteOnly) params.set(FAVORITE_PARAM, "1");
	if (filters.unsectionedOnly) params.set(UNSECTIONED_PARAM, "1");
	if (filters.followsWatchedOnly) params.set(FOLLOWS_WATCHED_PARAM, "1");
	for (const [rangeKey, paramName] of Object.entries(NUMBER_RANGE_PARAMS) as [NumberRangeKey, string][]) {
		const { min, max } = filters[rangeKey];
		if (min !== null || max !== null) params.set(paramName, formatRange(min === null ? "" : String(min), max === null ? "" : String(max)));
	}
	for (const [rangeKey, paramName] of Object.entries(DATE_RANGE_PARAMS) as [DateRangeKey, string][]) {
		const { from, to } = filters[rangeKey];
		if (from !== null || to !== null) params.set(paramName, formatRange(from === null ? "" : formatDate(from), to === null ? "" : formatDate(to)));
	}
};

/**
 * Only the filter parameters of `params`, as a query string. Two URLs with the same filters give the same string,
 * so it can key a memo that shouldn't rerun when only the search or sort changes.
 */
export const filterQueryOf = (params: URLSearchParams): string => {
	const filterParams = new URLSearchParams();
	FILTER_PARAMS.forEach((paramName) => params.getAll(paramName).forEach((value) => filterParams.append(paramName, value)));
	return filterParams.toString();
};

// ---- Sort and view ----

/** `score-desc` → `{ key: "score", direction: "desc" }`. */
export const parseSort = (text: string | null): EntrySort | null => {
	if (text === null) return null;
	const separatorIndex = text.lastIndexOf(SORT_SEPARATOR);
	if (separatorIndex === -1) return null;
	const key = text.slice(0, separatorIndex);
	const direction = text.slice(separatorIndex + SORT_SEPARATOR.length);
	if (!(SORT_KEYS as readonly string[]).includes(key) || (direction !== "asc" && direction !== "desc")) return null;
	return { key: key as EntrySort["key"], direction: direction satisfies SortDirection };
};

export const formatSort = (sort: EntrySort): string => `${sort.key}${SORT_SEPARATOR}${sort.direction}`;

export const parseViewMode = (text: string | null): ViewMode | null => (VIEW_MODES as readonly (string | null)[]).includes(text) ? (text as ViewMode) : null;
