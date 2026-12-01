import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router";
import { FolderOpen, FolderX, ListRestart } from "lucide-react";
import { AddButton } from "../components/layout/actions/AddButton";
import { ToolbarButton } from "../components/layout/actions/ToolbarButton";
import { ViewModeSwitcher } from "../components/layout/actions/ViewModeSwitcher";
import { EmptyState } from "../components/layout/page/EmptyState";
import { EntryGrid } from "../components/layout/page/EntryGrid";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { SelectToggleButton } from "../components/layout/page/ListToolbar";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { SelectionBar } from "../components/layout/page/SelectionBar";
import { EntryPickList } from "../components/ui/EntryPickList";
import { FormDialog } from "../components/ui/FormDialog";
import { useAnimu, useReorderFranchiseEntries, useResetFranchiseOrder, useAddFranchiseEntries } from "../hooks/useAnime";
import { useEntrySelection } from "../hooks/useEntrySelection";
import { useViewMode } from "../hooks/useListControls";
import { asFranchiseId, type Entry, type EntryId, franchiseDisplayOrder, sortedSections } from "@animulog/shared";

// A franchise is always shown in its watch order, so there's no search, filter or sort here.
export const FranchiseView = () => {
	const { franchiseId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const { viewMode, setViewMode, deferredViewMode } = useViewMode();
	const [adding, setAdding] = useState(false);

	const franchise = franchiseId ? animu?.franchises[asFranchiseId(franchiseId)] : undefined;
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	// Its watch order, or the order the user set by hand
	const memberIds = useMemo(() => (franchise && animu ? franchiseDisplayOrder(franchise, animu) : []), [franchise, animu]);
	const entries = useMemo(() => {
		if (!animu) return [];
		return memberIds.map((entryId) => animu.entries[entryId]).filter((entry): entry is Entry => entry != null);
	}, [memberIds, animu]);
	const entryOrder = useMemo(() => new Map(memberIds.map((entryId, index) => [entryId, index])), [memberIds]);
	const selection = useEntrySelection(entries);
	const candidateEntries = useMemo(() => {
		if (!animu) return [];
		const memberIdSet = new Set(memberIds);
		return Object.values(animu.entries).filter((entry) => !memberIdSet.has(entry.id));
	}, [animu, memberIds]);

	const { mutate: addFranchiseEntries } = useAddFranchiseEntries();
	const { mutate: reorderFranchiseEntries } = useReorderFranchiseEntries();
	const { mutate: resetFranchiseOrder } = useResetFranchiseOrder();
	const handleReorder = useCallback(
		(entryId: EntryId, newIndex: number) => {
			if (!franchise) return;
			const currentIndex = memberIds.indexOf(entryId);
			if (currentIndex === -1) return;

			const clampedIndex = Math.max(0, Math.min(newIndex, memberIds.length - 1));
			if (clampedIndex === currentIndex) return;

			const reorderedIds = [...memberIds];
			reorderedIds.splice(currentIndex, 1);
			reorderedIds.splice(clampedIndex, 0, entryId);
			reorderFranchiseEntries({ franchiseId: franchise.id, entryIds: reorderedIds });
		},
		[franchise, memberIds, reorderFranchiseEntries],
	);

	if (!animu) {
		return (
			<PageScroll>
				<LibraryLoadState libraryQuery={libraryQuery} />
			</PageScroll>
		);
	}
	if (!franchise) {
		return (
			<PageScroll>
				<PageHeader icon={FolderX} title="Franchise not found" />
				<EmptyState title="This franchise doesn't exist" hint="It may have been deleted, or its last entry was removed from it." />
			</PageScroll>
		);
	}

	return (
		<PageScroll>
			<PageHeader
				icon={FolderOpen}
				title={franchise.title}
				color="var(--color-brand)"
				count={memberIds.length}
				description={
					franchise.customOrder
						? "In the order you set. Drag entries or change their numbers to reorder."
						: "In watch order: every sequel after what it follows, otherwise by air date. Drag entries or change their numbers to set your own order."
				}
				actions={
					<>
						{franchise.customOrder && (
							<ToolbarButton
								icon={ListRestart}
								label="Reset to watch order"
								onClick={() => resetFranchiseOrder(franchise.id)}
								title="Show this franchise in its watch order again"
							/>
						)}
						<SelectToggleButton selection={selection} />
						<ViewModeSwitcher viewMode={viewMode} onViewModeChange={setViewMode} />
						<AddButton onClick={() => setAdding(true)} />
					</>
				}
			/>

			{entries.length === 0 ? (
				<EmptyState title="No entries in this franchise" hint="Add entries above, or assign them to it from their own edit panel." />
			) : (
				<EntryGrid entries={entries} viewMode={deferredViewMode} sections={sections} entryOrder={entryOrder} onReorder={handleReorder} sortable selection={selection} />
			)}

			{adding && (
				<FormDialog title="Add Entries" confirmLabel="Done" cancelLabel="Close" wide onSubmit={() => setAdding(false)} onCancel={() => setAdding(false)}>
					<EntryPickList entries={candidateEntries} onPick={(entry) => addFranchiseEntries({ franchiseId: franchise.id, entryIds: [entry.id] })} />
				</FormDialog>
			)}
			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
