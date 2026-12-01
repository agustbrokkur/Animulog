import { useMemo } from "react";
import { Search } from "lucide-react";
import { EmptyState } from "../components/layout/page/EmptyState";
import { EntryGrid } from "../components/layout/page/EntryGrid";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { ListToolbar } from "../components/layout/page/ListToolbar";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { SelectionBar } from "../components/layout/page/SelectionBar";
import { useAnimu } from "../hooks/useAnime";
import { useEntrySelection } from "../hooks/useEntrySelection";
import { useListControls } from "../hooks/useListControls";
import { sortedSections } from "@animulog/shared";

export const SearchView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;

	const entries = useMemo(() => (animu ? Object.values(animu.entries) : []), [animu]);
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	// Searches notes, synopses, genres and studios too, not just titles
	const listControls = useListControls(entries, { searchScope: "full" });
	const selection = useEntrySelection(listControls.visibleEntries);

	return (
		<PageScroll>
			{/* The count here is the number of matches, not the library size */}
			<PageHeader icon={Search} title="Search" count={animu ? listControls.visibleEntries.length : undefined}>
				<ListToolbar listControls={listControls} filterableEntries={entries} searchPlaceholder="Search your entire library..." selection={selection} />
			</PageHeader>

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : listControls.visibleEntries.length === 0 ? (
				<EmptyState title="No entries found" hint="Try a different search term or adjust your filters." />
			) : (
				<EntryGrid entries={listControls.visibleEntries} viewMode={listControls.deferredViewMode} isStale={listControls.isStale} sections={sections} selection={selection} />
			)}
			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
