import styled from "styled-components";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { FolderOpen, Pencil, Trash2, X } from "lucide-react";
import { useAnimu, useCreateFranchise, useDeleteFranchise, useUpdateFranchise } from "../hooks/useAnime";
import { type Entry, type Franchise, resolveEntry } from "@animulog/shared";
import { FranchiseSuggestions } from "../components/franchise/FranchiseSuggestions";
import { EditRow, EditLabel, Input, TagChip, TagChips } from "../components/entry/EntryDetailBody.styles";
import { MoreMenu } from "../components/ui/MoreMenu";
import { FormDialog } from "../components/ui/FormDialog";
import { EntryPickList } from "../components/ui/EntryPickList";
import { AddButton } from "../components/layout/actions/AddButton";
import { useConfirm } from "../hooks/useConfirm";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { cachedFranchiseSuggestions } from "../utils/franchiseLinks";

const CardsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
	gap: 14px;
	padding: 20px 24px 24px;
`;

const Card = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 14px 16px;
	background: var(--bg-3);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
`;

const CardLink = styled(Link)`
	display: flex;
	align-items: center;
	gap: 12px;
	flex: 1;
	min-width: 0;
	text-decoration: none;
`;

const Cover = styled.img`
	width: 44px;
	height: 44px;
	border-radius: var(--radius);
	object-fit: cover;
	flex-shrink: 0;
`;

const CoverFallback = styled.div`
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	border-radius: var(--radius);
	background: var(--bg-4);
	color: var(--color-brand);
	flex-shrink: 0;
`;

const CardBody = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
`;

const CardTitle = styled.span`
	font-size: var(--font-size-md);
	font-weight: 700;
	color: var(--text);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const CardCount = styled.span`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

export const FranchiseIndexView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const franchises = useMemo(() => (animu ? Object.values(animu.franchises).sort((a, b) => a.title.localeCompare(b.title)) : []), [animu]);
	const suggestions = useMemo(() => (animu ? cachedFranchiseSuggestions(animu) : []), [animu]);

	const [renaming, setRenaming] = useState<Franchise | null>(null);
	const [titleInput, setTitleInput] = useState("");
	const [coverInput, setCoverInput] = useState("");

	const [creating, setCreating] = useState(false);
	const [createTitleInput, setCreateTitleInput] = useState("");
	const [selectedEntries, setSelectedEntries] = useState<Entry[]>([]);

	const { mutate: updateFranchise } = useUpdateFranchise();
	const { mutate: deleteFranchise } = useDeleteFranchise();
	const { mutate: createFranchise } = useCreateFranchise();
	const { confirm, confirmUI } = useConfirm();

	const openRename = (franchise: Franchise) => {
		setTitleInput(franchise.title);
		setCoverInput(franchise.coverUrl ?? "");
		setRenaming(franchise);
	};

	const handleSubmit = () => {
		const title = titleInput.trim();
		if (!title || !renaming) return;

		updateFranchise({ franchiseId: renaming.id, patch: { title, coverUrl: coverInput.trim() ? coverInput.trim() : null } });
		setRenaming(null);
	};

	const openCreate = () => {
		setCreateTitleInput("");
		setSelectedEntries([]);
		setCreating(true);
	};

	const pickCandidate = (entry: Entry) => {
		setSelectedEntries((prev) => (prev.some((e) => e.id === entry.id) ? prev : [...prev, entry]));
	};

	const removeSelected = (entryId: string) => setSelectedEntries((prev) => prev.filter((e) => e.id !== entryId));

	const candidateEntries = useMemo(() => {
		if (!animu) return [];
		const selectedIds = new Set(selectedEntries.map((e) => e.id));
		return Object.values(animu.entries).filter((e) => !selectedIds.has(e.id));
	}, [animu, selectedEntries]);

	const handleCreateSubmit = () => {
		const title = createTitleInput.trim();
		if (!title || selectedEntries.length === 0) return;

		createFranchise({ title, entryIds: selectedEntries.map((entry) => entry.id) });
		setCreating(false);
	};

	const handleDelete = async (franchise: Franchise) => {
		const ok = await confirm({
			title: "Delete franchise?",
			message: `Are you sure you want to delete "${franchise.title}"? Entries in it won't be deleted, just unassigned.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (ok) deleteFranchise(franchise.id);
	};

	return (
		<PageScroll>
			<PageHeader
				icon={FolderOpen}
				title="Franchises"
				count={animu ? franchises.length : undefined}
				description={`Group entries into a franchise here, or set an entry's "Franchise / Series Group" field from its edit panel to add it to one.`}
				actions={<AddButton onClick={openCreate} />}
			/>

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : franchises.length === 0 ? (
				// Under a list of suggestions, there's nothing more to say
				suggestions.length === 0 && (
					<EmptyState title="No franchises yet" hint={`Create one from a group of entries, or set the "Franchise / Series Group" field on an entry's edit panel.`} />
				)
			) : (
				<CardsGrid>
					{franchises.map((franchise) => (
						<Card key={franchise.id}>
							<CardLink to={`/franchises/${franchise.id}`}>
								{franchise.coverUrl ? (
									<Cover src={franchise.coverUrl} alt="" loading="lazy" decoding="async" />
								) : (
									<CoverFallback>
										<FolderOpen size={18} />
									</CoverFallback>
								)}
								<CardBody>
									<CardTitle>{franchise.title}</CardTitle>
									<CardCount>{franchise.entryIds.length} entries</CardCount>
								</CardBody>
							</CardLink>
							<MoreMenu
								label={`Actions for ${franchise.title}`}
								items={[
									{ label: "Rename", icon: Pencil, onSelect: () => openRename(franchise) },
									{ label: "Delete", icon: Trash2, onSelect: () => handleDelete(franchise), danger: true },
								]}
							/>
						</Card>
					))}
				</CardsGrid>
			)}

			{/* Saved franchises first; suggestions to save follow */}
			{animu && <FranchiseSuggestions suggestions={suggestions} library={animu} />}

			{renaming && (
				<FormDialog title="Edit Franchise" confirmLabel="Save" onSubmit={handleSubmit} onCancel={() => setRenaming(null)} submitDisabled={!titleInput.trim()}>
					<EditRow>
						<EditLabel>Title</EditLabel>
						<Input type="text" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="e.g. Fate, Monogatari, Initial D..." autoFocus />
					</EditRow>
					<EditRow>
						<EditLabel>Cover URL</EditLabel>
						<Input type="text" value={coverInput} onChange={(e) => setCoverInput(e.target.value)} placeholder="https://..." />
					</EditRow>
				</FormDialog>
			)}

			{creating && (
				<FormDialog
					title="Create Franchise"
					confirmLabel="Create"
					wide
					onSubmit={handleCreateSubmit}
					onCancel={() => setCreating(false)}
					submitDisabled={!createTitleInput.trim() || selectedEntries.length === 0}
				>
					<EditRow>
						<EditLabel>Title</EditLabel>
						<Input
							type="text"
							value={createTitleInput}
							onChange={(e) => setCreateTitleInput(e.target.value)}
							placeholder="e.g. Fate, Monogatari, Initial D..."
							autoFocus
						/>
					</EditRow>
					<EditRow>
						<EditLabel>Entries</EditLabel>
						{selectedEntries.length > 0 && (
							<TagChips>
								{selectedEntries.map((entry) => (
									<TagChip key={entry.id}>
										{resolveEntry(entry).displayTitle}
										<button type="button" onClick={() => removeSelected(entry.id)}>
											<X size={11} />
										</button>
									</TagChip>
								))}
							</TagChips>
						)}
						<EntryPickList entries={candidateEntries} onPick={pickCandidate} />
					</EditRow>
				</FormDialog>
			)}

			{confirmUI}
		</PageScroll>
	);
};
