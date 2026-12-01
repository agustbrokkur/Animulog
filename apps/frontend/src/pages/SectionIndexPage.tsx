import styled from "styled-components";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, FolderCog, GripVertical, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { useAnimu, useDeleteSection, useReorderSections } from "../hooks/useAnime";
import { GROUP_TYPE_LABELS, GROUP_TYPES, type GroupType, isSmartSection, type Section, type SectionId, sortedSections } from "@animulog/shared";
import { GROUP_ICONS, GROUP_COLOR_VARS } from "../types/groupType";
import { MoreMenu, type MoreMenuItem } from "../components/ui/MoreMenu";
import { PHONE_LAYOUT } from "../styles/breakpoints";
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
	gap: 28px;
	padding: 20px 24px 24px;

	@media ${PHONE_LAYOUT} {
		padding: 16px;
	}
`;

const Group = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
`;

const GroupHeading = styled.h2`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: var(--font-size-xs);
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	color: var(--text-dim);
`;

const RowsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
	gap: 8px;

	@media ${PHONE_LAYOUT} {
		grid-template-columns: 1fr;
	}
`;

const Row = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
	min-height: 48px;
	padding: 6px 6px 6px 12px;
	background: var(--bg-3);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
	transition: border-color 150ms;

	&:hover {
		border-color: var(--border-bright);
	}
`;

const RowLink = styled(Link)`
	display: flex;
	align-items: center;
	gap: 10px;
	flex: 1;
	min-width: 0;
	text-decoration: none;
	color: var(--text);
`;

const RowText = styled.span`
	display: flex;
	flex-direction: column;
	min-width: 0;
	flex: 1;
`;

const RowLabel = styled.span`
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: var(--font-size-sm);
	font-weight: 600;
	line-height: 1.3;

	${RowLink}:hover & {
		text-decoration: underline;
	}
`;

const RowDescription = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const RowCount = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	font-variant-numeric: tabular-nums;
	color: var(--text-dim);
`;

const DragHandle = styled(GripVertical)`
	flex-shrink: 0;
	color: var(--text-dimmer);
	cursor: grab;
`;

type DialogState = { mode: "create" } | { mode: "edit"; section: Section };

interface SectionRowProps {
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

/** A section's place within its group can be dragged, or changed with Move up / Move down in its menu. */
const SectionRow = ({ section, entryCount, color, Icon, index, groupSize, onReorder, onEdit, onDelete }: SectionRowProps) => {
	const menuItems: MoreMenuItem[] = [
		{ label: "Edit", icon: Pencil, onSelect: onEdit },
		{ label: "Move up", icon: ArrowUp, onSelect: () => onReorder(index - 1), disabled: index === 0 },
		{ label: "Move down", icon: ArrowDown, onSelect: () => onReorder(index + 1), disabled: index === groupSize - 1 },
		// System sections can be renamed but not deleted
		...(section.system ? [] : [{ label: "Delete", icon: Trash2, onSelect: onDelete, danger: true }]),
	];

	return (
		<Row>
			<DragHandle size={14} aria-hidden="true" />
			{/* Not draggable as a link, so dragging the row reorders it instead */}
			<RowLink to={`/sections/${section.id}`} draggable={false}>
				<Icon size={16} color={color} />
				<RowText>
					<RowLabel>
						{section.label}
						{isSmartSection(section) && <SmartBadge iconOnly />}
					</RowLabel>
					{section.description && <RowDescription title={section.description}>{section.description}</RowDescription>}
				</RowText>
				<RowCount>{entryCount}</RowCount>
			</RowLink>
			<MoreMenu label={`Actions for ${section.label}`} items={menuItems} />
		</Row>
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
								<GroupHeading>
									<Icon size={14} color={color} />
									{GROUP_TYPE_LABELS[groupType]}
								</GroupHeading>

								{/* One list per group, so a section can't be dragged into another group; Edit changes its group */}
								<SortableList
									itemIds={groupSections.map((section) => section.id)}
									layout="grid"
									onMove={(sectionId, newIndex) => handleReorder(groupType, sectionId, newIndex)}
								>
									<RowsGrid>
										{groupSections.map((section, index) => (
											<SortableItem key={section.id} itemId={section.id}>
												<SectionRow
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
									</RowsGrid>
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
