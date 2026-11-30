import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router";
import { FolderX } from "lucide-react";
import { CreateEntryDialog } from "../components/entry/CreateEntryDialog";
import { AddButton } from "../components/layout/actions/AddButton";
import { EmptyState } from "../components/layout/page/EmptyState";
import { EntryGrid } from "../components/layout/page/EntryGrid";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { ListToolbar } from "../components/layout/page/ListToolbar";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { useAnimu, useReorderSectionEntries } from "../hooks/useAnime";
import { useListControls } from "../hooks/useListControls";
import { asSectionId, type Entry, type EntryId, isManualSection, sectionEntryIds, sortedSections } from "@animulog/shared";
import { GROUP_COLOR_VARS, GROUP_ICONS } from "../types/groupType";

export const SectionView = () => {
	const { sectionId } = useParams();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const [showCreate, setShowCreate] = useState(false);

	const section = sectionId ? animu?.sections[asSectionId(sectionId)] : undefined;
	const sections = useMemo(() => (animu ? sortedSections(animu.sections) : []), [animu]);
	const memberIds = useMemo(() => (section ? sectionEntryIds(section) : []), [section]);
	const entries = useMemo(() => {
		if (!animu) return [];
		return memberIds.map((entryId) => animu.entries[entryId]).filter((entry): entry is Entry => entry != null);
	}, [memberIds, animu]);
	const entryOrder = useMemo(() => new Map(memberIds.map((entryId, index) => [entryId, index])), [memberIds]);
	const listControls = useListControls(entries);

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
			<PageHeader icon={GROUP_ICONS[section.group]} title={section.label} color={groupColor} count={memberIds.length} description={section.description}>
				<ListToolbar listControls={listControls} filterableEntries={entries} actions={<AddButton onClick={() => setShowCreate(true)} />} />
			</PageHeader>

			{showCreate && <CreateEntryDialog onCancel={() => setShowCreate(false)} onCreated={handleCreated} />}

			{entries.length === 0 ? (
				<EmptyState title="This section is empty" hint="Use the Add button to add an entry, or move entries here from their menu." />
			) : listControls.visibleEntries.length === 0 ? (
				<EmptyState title="No entries found" hint="Try a different search term or adjust your filters." />
			) : (
				<EntryGrid
					entries={listControls.visibleEntries}
					viewMode={listControls.deferredViewMode}
					isStale={listControls.isStale}
					sections={sections}
					entryOrder={entryOrder}
					onReorder={handleReorder}
				/>
			)}
		</PageScroll>
	);
};
