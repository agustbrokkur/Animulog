// components/layout/page/SelectionBar.tsx
import { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import styled from "styled-components";
import { toast } from "sonner";
import { CloudDownload, Disc, FolderInput, FolderOpen, Layers, ListChecks, Star, StarOff, Trash2, X } from "lucide-react";
import {
	type BulkEntryAction,
	type EntryId,
	isManualSection,
	MEDIA_TYPE_LABELS,
	MEDIA_TYPES,
	type MediaType,
	type SectionId,
	sortedSections,
	type Status,
	STATUS_LABELS,
	STATUSES,
} from "@animulog/shared";
import { useAddFranchiseEntries, useAnimu, useBulkEntryAction, useCreateFranchise } from "../../../hooks/useAnime";
import { useConfirm } from "../../../hooks/useConfirm";
import type { EntrySelection } from "../../../hooks/useEntrySelection";
import { useStartBatchFetch } from "../../../hooks/useSources";
import { MEDIA_ICONS, MEDIA_TYPE_COLORS } from "../../../types/mediaType";
import { STATUS_COLORS } from "../../../types/status";
import { EditLabel, EditRow, Input } from "../../entry/EntryDetailBody.styles";
import { FormDialog } from "../../ui/FormDialog";
import { ActionMenu, type ActionMenuOption } from "../actions/ActionMenu";
import { ToolbarButton } from "../actions/ToolbarButton";

const Bar = styled.div`
	position: sticky;
	bottom: 16px;
	z-index: 5;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin: 0 24px 16px;
	padding: 10px 12px;
	background: var(--bg-3);
	border: 1px solid var(--border-bright);
	border-radius: var(--radius-lg);
	box-shadow: var(--shadow-menu);

	/* A little smaller than the page toolbar's buttons, so the whole bar fits on one line more often */
	button {
		height: 34px;
		padding: 0 10px;
		font-size: var(--font-size-sm);
	}
`;

const SelectedCount = styled.span`
	padding: 0 8px;
	font-size: var(--font-size-sm);
	font-weight: 700;
	color: var(--text);
	white-space: nowrap;
`;

const Divider = styled.span`
	align-self: stretch;
	width: 1px;
	margin: 0 4px;
	background: var(--border);
`;

const DialogHint = styled.p`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const STATUS_OPTIONS: ActionMenuOption<Status>[] = STATUSES.map((status) => ({ id: status, label: STATUS_LABELS[status], color: STATUS_COLORS[status] }));
const MEDIA_TYPE_OPTIONS: ActionMenuOption<MediaType>[] = MEDIA_TYPES.map((mediaType) => ({
	id: mediaType,
	label: MEDIA_TYPE_LABELS[mediaType],
	icon: MEDIA_ICONS[mediaType],
	color: MEDIA_TYPE_COLORS[mediaType],
}));

/** "1 entry" or "5 entries". */
const entryCountText = (count: number) => (count === 1 ? "1 entry" : `${count} entries`);

/**
 * The actions for the entries picked in Select mode, in a bar that stays at the bottom of the page while
 * the list scrolls. Every action applies to the selected entries that are shown, in list order.
 */
export const SelectionBar = ({ selection }: { selection: EntrySelection }) => {
	const navigate = useNavigate();
	const { data: animu } = useAnimu();
	const { mutate: applyBulkAction } = useBulkEntryAction();
	const { mutate: startBatchFetch } = useStartBatchFetch();
	const { confirm, confirmUI } = useConfirm();
	const [isAddingToFranchise, setIsAddingToFranchise] = useState(false);

	const { selectedEntryIds } = selection;
	const selectedCount = selectedEntryIds.length;
	const hasSelection = selectedCount > 0;

	const moveOptions = useMemo<ActionMenuOption<SectionId>[]>(
		() => (animu ? sortedSections(animu.sections).filter(isManualSection).map((section) => ({ id: section.id, label: section.label })) : []),
		[animu],
	);
	const allFavorites = hasSelection && animu != null && selectedEntryIds.every((entryId) => animu.entries[entryId]?.favorite);

	const runBulkAction = (action: BulkEntryAction, successMessage: string) =>
		applyBulkAction({ entryIds: selectedEntryIds, action }, { onSuccess: () => toast(successMessage) });

	const handleMove = (targetSectionId: SectionId) => {
		const sectionLabel = animu?.sections[targetSectionId]?.label ?? "the section";
		runBulkAction({ type: "move", targetSectionId }, `Moved ${entryCountText(selectedCount)} to ${sectionLabel}`);
	};

	const handleFetchSources = () => {
		const entryCount = selectedCount;
		startBatchFetch(
			{ mode: "all", entryIds: selectedEntryIds },
			{
				onSuccess: ({ jobId }) =>
					toast(`Fetching sources for ${entryCountText(entryCount)}`, {
						action: { label: "View progress", onClick: () => navigate(`/source-manager?job=${encodeURIComponent(jobId)}`) },
					}),
			},
		);
	};

	const handleDelete = async () => {
		const entryCount = selectedCount;
		const confirmed = await confirm({
			title: `Delete ${entryCountText(entryCount)}?`,
			message: `This removes ${entryCount === 1 ? "it" : "them"} from your library, with notes, watch history and relations. It can't be undone.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (confirmed) runBulkAction({ type: "delete" }, `Deleted ${entryCountText(entryCount)}`);
	};

	return (
		<Bar role="toolbar" aria-label="Actions for the selected entries">
			<SelectedCount aria-live="polite">{selectedCount} selected</SelectedCount>
			<ToolbarButton icon={ListChecks} label={`Select all (${selection.visibleCount})`} onClick={selection.selectAll} disabled={selection.visibleCount === 0} />
			<ToolbarButton icon={X} label="Clear" onClick={selection.clear} disabled={!hasSelection} />
			<Divider />
			<ActionMenu icon={FolderInput} label="Move to section" options={moveOptions} onPick={handleMove} disabled={!hasSelection || moveOptions.length === 0} />
			<ActionMenu
				icon={Layers}
				label="Set status"
				options={STATUS_OPTIONS}
				onPick={(status) => runBulkAction({ type: "setStatus", status }, `Set ${entryCountText(selectedCount)} to ${STATUS_LABELS[status]}`)}
				disabled={!hasSelection}
			/>
			<ActionMenu
				icon={Disc}
				label="Set type"
				options={MEDIA_TYPE_OPTIONS}
				onPick={(mediaType) => runBulkAction({ type: "setMediaType", mediaType }, `Set ${entryCountText(selectedCount)} to ${MEDIA_TYPE_LABELS[mediaType]}`)}
				disabled={!hasSelection}
			/>
			<ToolbarButton icon={FolderOpen} label="Add to franchise" onClick={() => setIsAddingToFranchise(true)} disabled={!hasSelection} />
			<ToolbarButton
				icon={allFavorites ? StarOff : Star}
				label={allFavorites ? "Unfavorite" : "Favorite"}
				onClick={() =>
					runBulkAction(
						{ type: "setFavorite", favorite: !allFavorites },
						allFavorites ? `Removed ${entryCountText(selectedCount)} from favorites` : `Added ${entryCountText(selectedCount)} to favorites`,
					)
				}
				disabled={!hasSelection}
			/>
			<ToolbarButton icon={CloudDownload} label="Fetch source" onClick={handleFetchSources} disabled={!hasSelection} title="Refresh matched entries from AniList and look up the rest" />
			<ToolbarButton icon={Trash2} label="Delete" onClick={handleDelete} disabled={!hasSelection} />

			{isAddingToFranchise && <AddToFranchiseDialog entryIds={selectedEntryIds} onClose={() => setIsAddingToFranchise(false)} />}
			{confirmUI}
		</Bar>
	);
};

interface AddToFranchiseDialogProps {
	entryIds: EntryId[];
	onClose: () => void;
}

/**
 * Puts the entries in the franchise with the typed title (ignoring case), or in a new one with that title,
 * the same rule as an entry's own franchise field. They leave any franchise they were in.
 */
const AddToFranchiseDialog = ({ entryIds, onClose }: AddToFranchiseDialogProps) => {
	const { data: animu } = useAnimu();
	const { mutate: addFranchiseEntries } = useAddFranchiseEntries();
	const { mutate: createFranchise } = useCreateFranchise();
	const [titleInput, setTitleInput] = useState("");
	const suggestionListId = useId();

	const franchises = useMemo(() => (animu ? Object.values(animu.franchises).sort((earlier, later) => earlier.title.localeCompare(later.title)) : []), [animu]);
	const trimmedTitle = titleInput.trim();
	const matchingFranchise = franchises.find((franchise) => franchise.title.toLowerCase() === trimmedTitle.toLowerCase());

	const handleSubmit = () => {
		if (!trimmedTitle) return;
		if (matchingFranchise) {
			addFranchiseEntries(
				{ franchiseId: matchingFranchise.id, entryIds },
				{ onSuccess: () => toast(`Added ${entryCountText(entryIds.length)} to ${matchingFranchise.title}`) },
			);
		} else {
			createFranchise({ title: trimmedTitle, entryIds }, { onSuccess: () => toast(`Created ${trimmedTitle} with ${entryCountText(entryIds.length)}`) });
		}
		onClose();
	};

	return (
		<FormDialog title="Add to Franchise" confirmLabel={matchingFranchise ? "Add" : "Create"} submitDisabled={!trimmedTitle} onSubmit={handleSubmit} onCancel={onClose}>
			<EditRow>
				<EditLabel>Franchise</EditLabel>
				<Input type="text" list={suggestionListId} value={titleInput} onChange={(event) => setTitleInput(event.target.value)} placeholder="e.g. Fate, Monogatari, Initial D..." autoFocus />
				<datalist id={suggestionListId}>
					{franchises.map((franchise) => (
						<option key={franchise.id} value={franchise.title} />
					))}
				</datalist>
				<DialogHint>
					{!trimmedTitle
						? `Pick a franchise or type a new name. The ${entryCountText(entryIds.length)} leave any franchise they're in now.`
						: matchingFranchise
							? `Adds ${entryCountText(entryIds.length)} to ${matchingFranchise.title}.`
							: `Creates a new franchise, "${trimmedTitle}", with ${entryCountText(entryIds.length)}.`}
				</DialogHint>
			</EditRow>
		</FormDialog>
	);
};
