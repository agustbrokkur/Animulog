import { useMemo, useState } from "react";
import { Library } from "lucide-react";
import { CreateEntryDialog } from "../components/entry/CreateEntryDialog";
import { AddButton } from "../components/layout/actions/AddButton";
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

export const EntriesIndexView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const [showCreate, setShowCreate] = useState(false);

	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	const entries = useMemo(() => (animu ? Object.values(animu.entries) : []), [animu]);
	const listControls = useListControls(entries);
	const selection = useEntrySelection(listControls.visibleEntries);

	return (
		<PageScroll>
			<PageHeader icon={Library} title="Library" count={animu ? entries.length : undefined}>
				<ListToolbar listControls={listControls} filterableEntries={entries} actions={<AddButton onClick={() => setShowCreate(true)} />} selection={selection} />
			</PageHeader>

			{showCreate && <CreateEntryDialog onCancel={() => setShowCreate(false)} onCreated={() => setShowCreate(false)} />}

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : entries.length === 0 ? (
				<EmptyState title="No entries yet" hint="Use the Add button to add your first entry." />
			) : listControls.visibleEntries.length === 0 ? (
				<EmptyState title="No entries found" hint="Try a different search term or adjust your filters." />
			) : (
				<EntryGrid entries={listControls.visibleEntries} viewMode={listControls.deferredViewMode} isStale={listControls.isStale} sections={sections} selection={selection} />
			)}
			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
