// utils/libraryLinks.ts
// Links to the Library with filters and a sort already applied, written the same way the list page writes its URL.
import { type DateRange, EMPTY_FILTERS, type EntryFilters, type EntrySort, type NumberRange } from "@animulog/shared";
import { formatSort, SORT_PARAM, writeFilters } from "./listUrlParams";

/** `/anime?…` showing the entries that match `filters`, sorted by `sort` when given. */
export const libraryLink = (filters: Partial<EntryFilters>, sort?: EntrySort): string => {
	const params = new URLSearchParams();
	writeFilters(params, { ...EMPTY_FILTERS, ...filters });
	if (sort) params.set(SORT_PARAM, formatSort(sort));
	const query = params.toString();
	return query ? `/anime?${query}` : "/anime";
};

/** Every day of the given years, for the Aired filter (air dates are calendar days at midnight UTC). */
export const airedYearsRange = (firstYear: number, lastYear = firstYear): DateRange => ({ from: Date.UTC(firstYear, 0, 1), to: Date.UTC(lastYear, 11, 31) });

/** Every day of the given months of a year. `firstMonthIndex` counts from 0. */
export const airedMonthsRange = (year: number, firstMonthIndex: number, lastMonthIndex: number): DateRange => ({
	from: Date.UTC(year, firstMonthIndex, 1),
	to: Date.UTC(year, lastMonthIndex + 1, 0),
});

/** A whole-number range from `min` to `max`; either end can be left open. */
export const numberRange = (min: number | null, max: number | null): NumberRange => ({ min, max });
