// hooks/useListControls.ts
import { useCallback, useDeferredValue, useMemo } from "react";
import { useSearchParams } from "react-router";
import { DEFAULT_SORT, type Entry, type EntryFilters, type EntrySort, type ViewMode } from "@animulog/shared";
import { applyEntryFilters, type FilterLibrary } from "../utils/applyEntryFilters";
import { useAnimu } from "./useAnime";
import { filterQueryOf, formatSort, parseSort, parseViewMode, readFilters, SEARCH_PARAM, SORT_PARAM, VIEW_PARAM, writeFilters } from "../utils/listUrlParams";
import { sortEntries } from "../utils/sortEntries";
import { useDebouncedValue } from "./useDebouncedValue";
import { useEntrySearch, type SearchScope } from "./useEntrySearch";
import { useSettings } from "./useSettings";

const FALLBACK_VIEW_MODE: ViewMode = "grid";
const EMPTY_LIBRARY: FilterLibrary = { entries: {}, sections: {}, relations: [] };

/**
 * Changes the current URL's query parameters in place. Uses `replace`, so typing a search or
 * toggling a filter doesn't add history entries: Back still goes to the previous page.
 */
const useUpdateSearchParams = () => {
	const [, setSearchParams] = useSearchParams();
	return useCallback(
		(changeParams: (params: URLSearchParams) => void) => {
			setSearchParams(
				(currentParams) => {
					const nextParams = new URLSearchParams(currentParams);
					changeParams(nextParams);
					return nextParams;
				},
				{ replace: true },
			);
		},
		[setSearchParams],
	);
};

/**
 * A page's view mode: the `view` URL parameter if there is one, otherwise the default from Settings.
 * Picking the default removes the parameter, so the URL only records a choice that differs from it.
 */
export const useViewMode = () => {
	const { data: settings } = useSettings();
	const [searchParams] = useSearchParams();
	const updateSearchParams = useUpdateSearchParams();

	const defaultViewMode = settings?.defaultViewMode ?? FALLBACK_VIEW_MODE;
	const viewMode = parseViewMode(searchParams.get(VIEW_PARAM)) ?? defaultViewMode;
	// The view to render with; it lags `viewMode` briefly so the switcher responds while a long list re-renders
	const deferredViewMode = useDeferredValue(viewMode);

	const setViewMode = useCallback(
		(chosenViewMode: ViewMode) =>
			updateSearchParams((params) => {
				if (chosenViewMode === defaultViewMode) params.delete(VIEW_PARAM);
				else params.set(VIEW_PARAM, chosenViewMode);
			}),
		[updateSearchParams, defaultViewMode],
	);

	return { viewMode, setViewMode, deferredViewMode };
};

const isSameSort = (sort: EntrySort, otherSort: EntrySort) => sort.key === otherSort.key && sort.direction === otherSort.direction;

/**
 * The search, filters, sort and view mode of a list page, and the entries they leave visible.
 *
 * All four live in the URL (see `utils/listUrlParams.ts`), so a reload, Back, or a saved link brings the
 * same view back. Sort and view fall back to the defaults from Settings when the URL doesn't set them.
 *
 * URL changes render in a transition, so a text input showing one of these values must keep what was
 * typed in its own state while it has focus (see `useTypingDraft`), or fast typing drops characters.
 *
 * `defaultSort` replaces the Settings default on this page, e.g. a smart section's own sort.
 */
export const useListControls = (entries: Entry[], { searchScope = "quick", defaultSort: pageDefaultSort }: { searchScope?: SearchScope; defaultSort?: EntrySort } = {}) => {
	const { data: settings } = useSettings();
	// Only read for the "Not in a section" and "Sequel to something watched" filters
	const filterLibrary = useAnimu().data ?? EMPTY_LIBRARY;
	const [searchParams] = useSearchParams();
	const updateSearchParams = useUpdateSearchParams();

	const search = searchParams.get(SEARCH_PARAM) ?? "";
	// Keyed on the filter parameters alone, so typing a search doesn't produce a new filters object
	const filterQuery = filterQueryOf(searchParams);
	const filters = useMemo(() => readFilters(new URLSearchParams(filterQuery)), [filterQuery]);
	const sortParam = searchParams.get(SORT_PARAM);
	const chosenSort = useMemo(() => parseSort(sortParam), [sortParam]);
	const defaultSort = pageDefaultSort ?? settings?.defaultSort ?? DEFAULT_SORT;
	const sort = chosenSort ?? defaultSort;
	const { viewMode, setViewMode, deferredViewMode } = useViewMode();

	const setSearch = useCallback(
		(searchText: string) =>
			updateSearchParams((params) => {
				if (searchText === "") params.delete(SEARCH_PARAM);
				else params.set(SEARCH_PARAM, searchText);
			}),
		[updateSearchParams],
	);
	const setFilters = useCallback((nextFilters: EntryFilters) => updateSearchParams((params) => writeFilters(params, nextFilters)), [updateSearchParams]);
	const setSort = useCallback(
		(chosen: EntrySort) =>
			updateSearchParams((params) => {
				if (isSameSort(chosen, defaultSort)) params.delete(SORT_PARAM);
				else params.set(SORT_PARAM, formatSort(chosen));
			}),
		[updateSearchParams, defaultSort],
	);

	const debouncedSearch = useDebouncedValue(search, 200);
	const searchedEntries = useEntrySearch(entries, debouncedSearch, searchScope);

	// Deferred so typing and clicking stay responsive while a long list re-sorts or re-renders
	const deferredFilters = useDeferredValue(filters);
	const deferredSort = useDeferredValue(sort);

	const visibleEntries = useMemo(() => sortEntries(applyEntryFilters(searchedEntries, deferredFilters, filterLibrary), deferredSort), [searchedEntries, deferredFilters, filterLibrary, deferredSort]);
	const isStale = filters !== deferredFilters || sort !== deferredSort || viewMode !== deferredViewMode;

	return {
		search,
		setSearch,
		filters,
		setFilters,
		sort,
		setSort,
		viewMode,
		setViewMode,
		/** The view mode to render with; it lags `viewMode` briefly while a switch renders. */
		deferredViewMode,
		/** The entries left after search, filters and sort. */
		visibleEntries,
		isStale,
	};
};

export type ListControls = ReturnType<typeof useListControls>;
