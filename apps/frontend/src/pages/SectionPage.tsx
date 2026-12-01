import { useCallback, useMemo, useState } from "react";
import styled from "styled-components";
import { useParams } from "react-router";
import { FolderX, SlidersHorizontal } from "lucide-react";
import { CreateEntryDialog } from "../components/entry/CreateEntryDialog";
import { AddButton } from "../components/layout/actions/AddButton";
import { ToolbarButton } from "../components/layout/actions/ToolbarButton";
import { EmptyState } from "../components/layout/page/EmptyState";
import { EntryGrid } from "../components/layout/page/EntryGrid";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { ListToolbar } from "../components/layout/page/ListToolbar";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { SelectionBar } from "../components/layout/page/SelectionBar";
import { SectionDialog } from "../components/section/SectionDialog";
import { SmartBadge } from "../components/section/SmartBadge";
import { useAnimu, useReorderSectionEntries } from "../hooks/useAnime";
import { useEntrySelection } from "../hooks/useEntrySelection";
import { useListControls } from "../hooks/useListControls";
import { asSectionId, type Entry, type EntryId, isFiltersActive, isManualSection, isSmartSection, sortedSections } from "@animulog/shared";
import { GROUP_COLOR_VARS, GROUP_ICONS } from "../types/groupType";
import { sectionEntryIds } from "../utils/sectionMembership";

const DragHint = styled.p`
	padding: 16px 24px 0;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

export const SectionView = () => {
	const { sectionId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const [showCreate, setShowCreate] = useState(false);
	const [showRuleEditor, setShowRuleEditor] = useState(false);

	const section = sectionId ? animu?.sections[asSectionId(sectionId)] : undefined;
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	const memberIds = useMemo(() => (section && animu ? sectionEntryIds(section, animu) : []), [section, animu]);
	const entries = useMemo(() => {
		if (!animu) return [];
		return memberIds.map((entryId) => animu.entries[entryId]).filter((entry): entry is Entry => entry != null);
	}, [memberIds, animu]);
	const smartSection = section && isSmartSection(section) ? section : null;
	// Only a manual section has an order of its own to show and edit; a smart section's entries come in its sort order
	const entryOrder = useMemo(() => (smartSection ? undefined : new Map(memberIds.map((entryId, index) => [entryId, index]))), [smartSection, memberIds]);
	const listControls = useListControls(entries, { defaultSort: smartSection?.sort });
	// Dragging only makes sense when the list on screen is the section's whole order, front to back
	const isShowingWholeOrder = listControls.sort.key === "custom" && listControls.sort.direction === "asc" && listControls.search === "" && !isFiltersActive(listControls.filters);
	const canReorder = !smartSection && entries.length > 1;
	const selection = useEntrySelection(listControls.visibleEntries);

	const reorderMutation = useReorderSectionEntries();
	const handleReorder = useCallback(
		(entryId: EntryId, newIndex: number) => {
			if (!section || !isManualSection(section)) return;
			const currentIndex = memberIds.indexOf(entryId);
			if (currentIndex === -1) return;

			const clamped = Math.max(0, Math.min(newIndex, memberIds.length - 1));
			if (clamped === currentIndex) return;

			const next = [...memberIds];
			next.splice(currentIndex, 1);
			next.splice(clamped, 0, entryId);
			reorderMutation.mutate({ sectionId: section.id, entryIds: next });
		},
		[section, memberIds, reorderMutation],
	);

	/** New entries created from within a manual section land in that section immediately; smart sections derive membership from their filter, so there's nothing to attach to. */
	const handleCreated = useCallback(
		(entryId: EntryId) => {
			setShowCreate(false);
			if (section && isManualSection(section)) {
				reorderMutation.mutate({ sectionId: section.id, entryIds: [...memberIds, entryId] });
			}
		},
		[section, memberIds, reorderMutation],
	);

	if (!animu) {
		return (
			<PageScroll>
				<LibraryLoadState libraryQuery={libraryQuery} />
			</PageScroll>
		);
	}
	if (!section) {
		return (
			<PageScroll>
				<PageHeader icon={FolderX} title="Section not found" />
				<EmptyState title="This section doesn't exist" hint="It may have been deleted. Pick another section from the sidebar." />
			</PageScroll>
		);
	}

	const groupColor = GROUP_COLOR_VARS[section.group];

	return (
		<PageScroll>
			<PageHeader
				icon={GROUP_ICONS[section.group]}
				title={
					<>
						{section.label}
						{smartSection && <SmartBadge />}
					</>
				}
				color={groupColor}
				count={memberIds.length}
				description={section.description}
			>
				<ListToolbar
					listControls={listControls}
					filterableEntries={entries}
					// A new entry can't be put into a smart section, so it gets its rule editor instead of Add
					actions={smartSection ? <ToolbarButton icon={SlidersHorizontal} label="Edit rules" onClick={() => setShowRuleEditor(true)} /> : <AddButton onClick={() => setShowCreate(true)} />}
					selection={selection}
				/>
			</PageHeader>

			{showCreate && <CreateEntryDialog onCancel={() => setShowCreate(false)} onCreated={handleCreated} />}
			{showRuleEditor && <SectionDialog section={section} onClose={() => setShowRuleEditor(false)} />}

			{entries.length === 0 ? (
				smartSection ? (
					<EmptyState title="No entries match this section's rules" hint="Use Edit rules to change what it shows." />
				) : (
					<EmptyState title="This section is empty" hint="Use the Add button to add an entry, or move entries here from their menu." />
				)
			) : listControls.visibleEntries.length === 0 ? (
				<EmptyState title="No entries found" hint="Try a different search term or adjust your filters." />
			) : (
				<>
					{canReorder && !isShowingWholeOrder && !selection.isSelecting && <DragHint>To drag entries into a new order, sort by Custom order and clear the search and filters.</DragHint>}
					<EntryGrid
						entries={listControls.visibleEntries}
						viewMode={listControls.deferredViewMode}
						isStale={listControls.isStale}
						sections={sections}
						entryOrder={entryOrder}
						onReorder={smartSection ? undefined : handleReorder}
						sortable={canReorder && isShowingWholeOrder}
						selection={selection}
					/>
				</>
			)}
			{selection.isSelecting && <SelectionBar selection={selection} />}
		</PageScroll>
	);
};
