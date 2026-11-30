import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router";
import { FolderOpen, FolderX } from "lucide-react";
import { AddButton } from "../components/layout/actions/AddButton";
import { ViewModeSwitcher } from "../components/layout/actions/ViewModeSwitcher";
import { EmptyState } from "../components/layout/page/EmptyState";
import { EntryGrid } from "../components/layout/page/EntryGrid";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { EntryPickList } from "../components/ui/EntryPickList";
import { FormDialog } from "../components/ui/FormDialog";
import { useAnimu, useReorderFranchiseEntries, useUpdateEntryFranchise } from "../hooks/useAnime";
import { useViewMode } from "../hooks/useListControls";
import { asFranchiseId, type Entry, type EntryId, sortedSections } from "@animulog/shared";

// A franchise is always shown in its watch order, so there's no search, filter or sort here.
export const FranchiseView = () => {
	const { franchiseId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const { viewMode, setViewMode, deferredViewMode } = useViewMode();
	const [adding, setAdding] = useState(false);

	const franchise = franchiseId ? animu?.franchises[asFranchiseId(franchiseId)] : undefined;
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	const memberIds = useMemo(() => franchise?.entryIds ?? [], [franchise]);
	const entries = useMemo(() => {
		if (!animu) return [];
		return memberIds.map((entryId) => animu.entries[entryId]).filter((entry): entry is Entry => entry != null);
	}, [memberIds, animu]);
	const entryOrder = useMemo(() => new Map(memberIds.map((entryId, index) => [entryId, index])), [memberIds]);
	const candidateEntries = useMemo(() => {
		if (!animu) return [];
		const memberIdSet = new Set(memberIds);
		return Object.values(animu.entries).filter((entry) => !memberIdSet.has(entry.id));
	}, [animu, memberIds]);

	const { mutate: assignEntryFranchise } = useUpdateEntryFranchise();
	const reorderMutation = useReorderFranchiseEntries();
	const handleReorder = useCallback(
		(entryId: EntryId, newIndex: number) => {
			if (!franchise) return;
			const currentIndex = memberIds.indexOf(entryId);
			if (currentIndex === -1) return;

			const clamped = Math.max(0, Math.min(newIndex, memberIds.length - 1));
			if (clamped === currentIndex) return;

			const next = [...memberIds];
			next.splice(currentIndex, 1);
			next.splice(clamped, 0, entryId);
			reorderMutation.mutate({ franchiseId: franchise.id, entryIds: next });
		},
		[franchise, memberIds, reorderMutation],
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
				actions={
					<>
						<ViewModeSwitcher viewMode={viewMode} onViewModeChange={setViewMode} />
						<AddButton onClick={() => setAdding(true)} />
					</>
				}
			/>

			{entries.length === 0 ? (
				<EmptyState title="No entries in this franchise" hint="Add entries above, or assign them to it from their own edit panel." />
			) : (
				<EntryGrid entries={entries} viewMode={deferredViewMode} sections={sections} entryOrder={entryOrder} onReorder={handleReorder} />
			)}

			{adding && (
				<FormDialog title="Add Entries" confirmLabel="Done" cancelLabel="Close" wide onSubmit={() => setAdding(false)} onCancel={() => setAdding(false)}>
					<EntryPickList entries={candidateEntries} onPick={(entry) => assignEntryFranchise({ entryId: entry.id, title: franchise.title })} />
				</FormDialog>
			)}
		</PageScroll>
	);
};
