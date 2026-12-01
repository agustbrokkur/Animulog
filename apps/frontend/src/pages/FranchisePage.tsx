import { useCallback, useMemo } from "react";
import { useParams } from "react-router";
import { FolderX, ListRestart } from "lucide-react";
import { ToolbarButton } from "../components/layout/actions/ToolbarButton";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { SelectToggleButton } from "../components/layout/page/ListToolbar";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { SelectionBar } from "../components/layout/page/SelectionBar";
import { FranchiseDetail } from "../components/franchise/FranchiseDetail";
import { useAnimu, useReorderFranchiseEntries, useResetFranchiseOrder, useAddFranchiseEntries } from "../hooks/useAnime";
import { useEntrySelection } from "../hooks/useEntrySelection";
import { asFranchiseId, type Entry, type EntryId, franchiseDisplayOrder } from "@animulog/shared";

// A franchise is shown in its watch order (or the order set by hand), so there's no search, filter or sort here.
export const FranchiseView = () => {
	const { franchiseId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;

	const franchise = franchiseId ? animu?.franchises[asFranchiseId(franchiseId)] : undefined;
	// Its watch order, or the order the user set by hand
	const memberIds = useMemo(() => (franchise && animu ? franchiseDisplayOrder(franchise, animu) : []), [franchise, animu]);
	const entries = useMemo(() => {
		if (!animu) return [];
		return memberIds.map((entryId) => animu.entries[entryId]).filter((entry): entry is Entry => entry != null);
	}, [memberIds, animu]);
	const selection = useEntrySelection(entries);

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
			<FranchiseDetail
				library={animu}
				title={franchise.title}
				kindLabel="Franchise"
				orderedIds={memberIds}
				coverUrl={franchise.coverUrl}
				onReorder={handleReorder}
				selection={selection}
				onAddEntries={(entryIds) => addFranchiseEntries({ franchiseId: franchise.id, entryIds })}
				description={
					franchise.customOrder
						? "In the order you set."
						: "In watch order: every sequel after what it follows, otherwise by air date. Drag entries to set your own order."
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
					</>
				}
			/>

			{entries.length === 0 && <EmptyState title="No entries in this franchise" hint="Add entries above, or assign them to it from their own edit panel." />}

			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
