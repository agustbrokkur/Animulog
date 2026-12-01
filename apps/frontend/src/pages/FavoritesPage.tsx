import { useMemo } from "react";
import { Star } from "lucide-react";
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

export const FavoritesView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;

	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	const favoriteEntries = useMemo(() => (animu ? Object.values(animu.entries).filter((entry) => entry.favorite) : []), [animu]);
	const listControls = useListControls(favoriteEntries);
	const selection = useEntrySelection(listControls.visibleEntries);

	return (
		<PageScroll>
			<PageHeader icon={Star} title="Favorites" color="var(--color-brand)" count={animu ? favoriteEntries.length : undefined}>
				<ListToolbar listControls={listControls} filterableEntries={favoriteEntries} selection={selection} />
			</PageHeader>

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : favoriteEntries.length === 0 ? (
				<EmptyState title="No favorites yet" hint="Use the star on any entry to add it here." />
			) : listControls.visibleEntries.length === 0 ? (
				<EmptyState title="No favorites found" hint="Try a different search term or adjust your filters." />
			) : (
				<EntryGrid entries={listControls.visibleEntries} viewMode={listControls.deferredViewMode} isStale={listControls.isStale} sections={sections} selection={selection} />
			)}
			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
