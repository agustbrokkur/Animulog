// hooks/useListControls.ts
import { useDeferredValue, useMemo, useState } from "react";
import type { Entry } from "../types/entry";
import { EMPTY_FILTERS, type EntryFilters } from "../types/filters";
import { DEFAULT_SORT, type EntrySort } from "../types/sort";
import type { ViewMode } from "../types/viewMode";
import { applyEntryFilters } from "../utils/applyEntryFilters";
import { sortEntries } from "../utils/sortEntries";
import { useDebouncedValue } from "./useDebouncedValue";
import { useEntrySearch, type SearchScope } from "./useEntrySearch";
import { useSettings } from "./useSettings";

const FALLBACK_VIEW_MODE: ViewMode = "grid";

/**
 * A page's view mode: the default from Settings until the user picks one on the page.
 * Only the user's choice is kept in state, so the default applies as soon as Settings load.
 */
export const useViewMode = () => {
	const { data: settings } = useSettings();
	const [chosenViewMode, setViewMode] = useState<ViewMode | null>(null);
	const viewMode = chosenViewMode ?? settings?.defaultViewMode ?? FALLBACK_VIEW_MODE;
	// The view to render with; it lags `viewMode` briefly so the switcher responds while a long list re-renders
	const deferredViewMode = useDeferredValue(viewMode);
	return { viewMode, setViewMode, deferredViewMode };
};

/**
 * The search, filters, sort and view mode of a list page, and the entries they leave visible.
 *
 * Sort and view start at the defaults from Settings. Only a choice made on the page is kept in
 * state, so the defaults apply as soon as Settings load, with no effect copying them in.
 */
export const useListControls = (entries: Entry[], searchScope: SearchScope = "quick") => {
	const { data: settings } = useSettings();

	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<EntryFilters>(EMPTY_FILTERS);
	const [chosenSort, setSort] = useState<EntrySort | null>(null);
	const sort = chosenSort ?? settings?.defaultSort ?? DEFAULT_SORT;
	const { viewMode, setViewMode, deferredViewMode } = useViewMode();

	const debouncedSearch = useDebouncedValue(search, 200);
	const searchedEntries = useEntrySearch(entries, debouncedSearch, searchScope);

	// Deferred so typing and clicking stay responsive while a long list re-sorts or re-renders
	const deferredFilters = useDeferredValue(filters);
	const deferredSort = useDeferredValue(sort);

	const visibleEntries = useMemo(() => sortEntries(applyEntryFilters(searchedEntries, deferredFilters), deferredSort), [searchedEntries, deferredFilters, deferredSort]);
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
