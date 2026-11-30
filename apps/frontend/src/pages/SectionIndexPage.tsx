import styled from "styled-components";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { FolderCog, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { useAnimu, useDeleteSection, useReorderSections } from "../hooks/useAnime";
import { GROUP_TYPE_LABELS, GROUP_TYPES, type GroupType, isSmartSection, type Section, type SectionId, sortedSections } from "@animulog/shared";
import { GROUP_ICONS, GROUP_COLOR_VARS } from "../types/groupType";
import { ActionButton } from "../components/entry/EntryDetailBody.styles";
import { AddButton } from "../components/layout/actions/AddButton";
import { SectionDialog } from "../components/section/SectionDialog";
import { SmartBadge } from "../components/section/SmartBadge";
import { SortableItem, SortableList } from "../components/ui/Sortable";
import { useConfirm } from "../hooks/useConfirm";
import { sectionEntryIds } from "../utils/sectionMembership";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";

const Container = styled.div`
	display: flex;
	flex-direction: column;
	gap: 32px;
	padding: 20px 24px 24px;
`;

const Group = styled.div`
	display: flex;
	flex-direction: column;
	gap: 16px;
`;

const GroupHeading = styled.h2<{ $color: string }>`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 15px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	color: ${({ $color }) => $color};
`;

const CardsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
	gap: 18px;
`;

const Card = styled.div<{ $color: string }>`
	display: flex;
	height: 100%;
	align-items: stretch;
	background: var(--bg-3);
	border: 1px solid color-mix(in srgb, ${({ $color }) => $color} 18%, var(--border));
	border-radius: var(--radius-lg);
	overflow: hidden;
`;

const OrderBox = styled.div`
	display: flex;
	align-items: center;
	justify-content: center;
	width: 40px;
	flex-shrink: 0;
	background: var(--bg-2);
	border-right: 1px solid var(--border);
`;

const OrderInput = styled.input<{ $color: string }>`
	width: 100%;
	height: 100%;
	padding: 0;
	text-align: center;
	font-size: 13px;
	font-weight: 700;
	font-family: inherit;
	color: var(--text-dim);
	background: transparent;
	border: none;
	transition:
		color 150ms,
		background 150ms;

	&:hover {
		color: var(--text);
		background: var(--bg-4);
	}

	&:focus {
		outline: none;
		color: var(--text);
		background: color-mix(in srgb, ${({ $color }) => $color} 22%, var(--bg-2));
	}
`;

const CardMain = styled.div`
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 16px 18px;
`;

const CardLink = styled(Link)`
	display: flex;
	flex-direction: column;
	gap: 8px;
	text-decoration: none;
`;

const CardLabel = styled.span<{ $color: string }>`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 15px;
	font-weight: 700;
	line-height: 1.3;
	color: ${({ $color }) => $color};

	svg {
		flex-shrink: 0;
	}
`;

const CardCount = styled.span<{ $color: string }>`
	font-size: 24px;
	font-weight: 800;
	color: ${({ $color }) => $color};
`;

const CardDescription = styled.p`
	font-size: 13px;
	line-height: 1.4;
	color: var(--text-dim);
	overflow: hidden;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
`;

const CardActions = styled.div`
	display: flex;
	gap: 10px;

	> button {
		flex: 1;
		justify-content: center;
	}
`;

type DialogState = { mode: "create" } | { mode: "edit"; section: Section };

interface SectionCardProps {
	section: Section;
	entryCount: number;
	color: string;
	Icon: LucideIcon;
	index: number;
	groupSize: number;
	onReorder: (newIndex: number) => void;
	onEdit: () => void;
	onDelete: () => void;
}

/** A section's place within its group can be dragged, or typed into the order box (committed on blur or Enter) like an entry's. */
const SectionCard = ({ section, entryCount, color, Icon, index, groupSize, onReorder, onEdit, onDelete }: SectionCardProps) => {
	// What's typed in the order box; null when not editing, so the box shows the section's real position.
	const [orderDraft, setOrderDraft] = useState<string | null>(null);

	// The box shows positions from 1; `index` and `onReorder` count from 0.
	const commitOrder = () => {
		if (orderDraft === null) return;
		const typedPosition = Number.parseInt(orderDraft, 10);
		setOrderDraft(null);
		if (Number.isNaN(typedPosition)) return;
		const newIndex = Math.max(0, Math.min(typedPosition - 1, groupSize - 1));
		if (newIndex !== index) onReorder(newIndex);
	};

	return (
		<Card $color={color}>
			<OrderBox>
				<OrderInput
					$color={color}
					type="text"
					inputMode="numeric"
					value={orderDraft ?? String(index + 1)}
					onChange={(event) => setOrderDraft(event.target.value.replace(/[^0-9]/g, ""))}
					onBlur={commitOrder}
					onKeyDown={(event) => {
						if (event.key === "Enter") event.currentTarget.blur();
						if (event.key === "Escape") setOrderDraft(null);
					}}
				/>
			</OrderBox>
			<CardMain>
				{/* Not draggable as a link, so dragging the card reorders it instead */}
				<CardLink to={`/sections/${section.id}`} draggable={false}>
					<CardLabel $color={color}>
						<Icon size={14} />
						{section.label}
						{isSmartSection(section) && <SmartBadge />}
					</CardLabel>
					<CardCount $color={color}>{entryCount}</CardCount>
					{section.description && <CardDescription>{section.description}</CardDescription>}
				</CardLink>
				<CardActions>
					<ActionButton onClick={onEdit}>
						<Pencil size={13} /> Edit
					</ActionButton>
					{/* System sections can be renamed but not deleted */}
					{!section.system && (
						<ActionButton $danger onClick={onDelete}>
							<Trash2 size={13} /> Delete
						</ActionButton>
					)}
				</CardActions>
			</CardMain>
		</Card>
	);
};

export const SectionsIndexView = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);

	const [dialog, setDialog] = useState<DialogState | null>(null);

	const { mutate: deleteSection } = useDeleteSection();
	const { mutate: reorderSectionsMutate } = useReorderSections();
	const { confirm, confirmUI } = useConfirm();

	const handleReorder = (groupType: GroupType, sectionId: SectionId, newIndex: number) => {
		const groupSections = sections.filter((section) => section.group === groupType);
		const currentIndex = groupSections.findIndex((section) => section.id === sectionId);
		if (currentIndex === -1) return;

		const clampedIndex = Math.max(0, Math.min(newIndex, groupSections.length - 1));
		if (clampedIndex === currentIndex) return;

		const reorderedGroup = [...groupSections];
		const [movedSection] = reorderedGroup.splice(currentIndex, 1);
		reorderedGroup.splice(clampedIndex, 0, movedSection);

		const allSectionIds = GROUP_TYPES.flatMap((otherGroupType) =>
			otherGroupType === groupType ? reorderedGroup : sections.filter((section) => section.group === otherGroupType),
		).map((section) => section.id);
		reorderSectionsMutate(allSectionIds);
	};

	const openCreate = () => setDialog({ mode: "create" });
	const openEdit = (section: Section) => setDialog({ mode: "edit", section });

	const handleDelete = async (section: Section) => {
		const confirmed = await confirm({
			title: "Delete section?",
			message: `Are you sure you want to delete "${section.label}"? Entries in it won't be deleted, just unassigned.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (confirmed) deleteSection(section.id);
	};

	return (
		<PageScroll>
			<PageHeader icon={FolderCog} title="Sections" count={animu ? sections.length : undefined} actions={<AddButton onClick={openCreate} />} />

			{!animu ? (
				<LibraryLoadState libraryQuery={libraryQuery} />
			) : sections.length === 0 ? (
				<EmptyState title="No sections yet" hint="Create a section to start organizing your entries." />
			) : (
				<Container>
					{GROUP_TYPES.map((groupType) => {
						const groupSections = sections.filter((section) => section.group === groupType);
						if (groupSections.length === 0) return null;

						const Icon = GROUP_ICONS[groupType];
						const color = GROUP_COLOR_VARS[groupType];

						return (
							<Group key={groupType}>
								<GroupHeading $color={color}>
									<Icon size={16} />
									{GROUP_TYPE_LABELS[groupType]}
								</GroupHeading>

								{/* One list per group, so a section can't be dragged into another group; Edit changes its group */}
								<SortableList
									itemIds={groupSections.map((section) => section.id)}
									layout="grid"
									onMove={(sectionId, newIndex) => handleReorder(groupType, sectionId, newIndex)}
								>
									<CardsGrid>
										{groupSections.map((section, index) => (
											<SortableItem key={section.id} itemId={section.id}>
												<SectionCard
													section={section}
													entryCount={sectionEntryIds(section, animu).length}
													color={color}
													Icon={Icon}
													index={index}
													groupSize={groupSections.length}
													onReorder={(newIndex) => handleReorder(groupType, section.id, newIndex)}
													onEdit={() => openEdit(section)}
													onDelete={() => handleDelete(section)}
												/>
											</SortableItem>
										))}
									</CardsGrid>
								</SortableList>
							</Group>
						);
					})}
				</Container>
			)}

			{dialog && <SectionDialog section={dialog.mode === "edit" ? dialog.section : undefined} onClose={() => setDialog(null)} />}

			{confirmUI}
		</PageScroll>
	);
};
