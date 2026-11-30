// components/layout/page/EntryGrid.tsx
import styled from "styled-components";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { closestCenter, DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { EntryRenderer } from "../../entry/EntryRenderer";
import type { Entry, EntryId, Section, ViewMode } from "@animulog/shared";

/**
 * `content-visibility: auto` lets the browser skip layout/paint for offscreen
 * children. `contain-intrinsic-size` gives it a placeholder height so the
 * scrollbar stays stable. This is cheap virtualization without a dependency.
 */
const Container = styled.div<{ $viewMode: ViewMode; $isStale: boolean }>`
	display: ${({ $viewMode }) => ($viewMode === "grid" ? "grid" : "flex")};
	${({ $viewMode }) =>
		$viewMode === "grid"
			? `
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 14px;
      `
			: `
        flex-direction: column;
        gap: 12px;
      `}
	padding: 16px 24px 24px;
	opacity: ${({ $isStale }) => ($isStale ? 0.6 : 1)};

	> * {
		content-visibility: auto;
		contain-intrinsic-size: auto ${({ $viewMode }) => ($viewMode === "grid" ? "320px" : "150px")};
	}
`;

interface EntryGridProps {
	entries: Entry[];
	viewMode: ViewMode;
	sections: Section[];
	/** Dims the list while a new search, filter, sort or view is still being worked out. */
	isStale?: boolean;
	/** Each entry's position in a custom order (a section or franchise), shown in its order box. */
	entryOrder?: Map<string, number>;
	onReorder?: (entryId: EntryId, newIndex: number) => void;
	/** Lets entries be dragged into a new order, which goes to `onReorder`. Only for a list shown in its custom order, unfiltered. */
	sortable?: boolean;
}

/** Entries laid out as a grid, list or detail rows. */
export const EntryGrid = ({ entries, viewMode, sections, isStale = false, entryOrder, onReorder, sortable = false }: EntryGridProps) => {
	const renderEntry = (entry: Entry) => (
		<EntryRenderer key={entry.id} entry={entry} viewMode={viewMode} order={entryOrder?.get(entry.id)} sections={sections} onReorder={onReorder} />
	);

	if (!sortable || !onReorder) {
		return (
			<Container $viewMode={viewMode} $isStale={isStale}>
				{entries.map(renderEntry)}
			</Container>
		);
	}

	return (
		<SortableEntries entryIds={entries.map((entry) => entry.id)} viewMode={viewMode} onReorder={onReorder}>
			<Container $viewMode={viewMode} $isStale={isStale}>
				{entries.map((entry) => (
					<SortableItem key={entry.id} entryId={entry.id}>
						{renderEntry(entry)}
					</SortableItem>
				))}
			</Container>
		</SortableEntries>
	);
};

interface SortableEntriesProps {
	entryIds: EntryId[];
	viewMode: ViewMode;
	onReorder: (entryId: EntryId, newIndex: number) => void;
	children: ReactNode;
}

const SortableEntries = ({ entryIds, viewMode, onReorder, children }: SortableEntriesProps) => {
	// A drag starts only after the pointer moves a few pixels, so clicks on a card and its buttons still work.
	// There's no keyboard dragging: the order boxes do that job.
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		if (!over || active.id === over.id) return;
		const newIndex = entryIds.indexOf(over.id as EntryId);
		if (newIndex !== -1) onReorder(active.id as EntryId, newIndex);
	};

	return (
		<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
			<SortableContext items={entryIds} strategy={viewMode === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>
				{children}
			</SortableContext>
		</DndContext>
	);
};

/** Typing in a field (e.g. an order box) or selecting its text must never start a drag. */
const startsInTextField = (event: ReactPointerEvent) => event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]") !== null;

const SortableItem = ({ entryId, children }: { entryId: EntryId; children: ReactNode }) => {
	const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entryId });
	const style: CSSProperties = {
		transform: CSS.Translate.toString(transform),
		transition,
		position: "relative",
		zIndex: isDragging ? 2 : undefined,
		opacity: isDragging ? 0.85 : undefined,
		cursor: isDragging ? "grabbing" : "grab",
		touchAction: "manipulation",
	};

	return (
		<div
			ref={setNodeRef}
			style={style}
			{...listeners}
			onPointerDown={(event) => {
				if (!startsInTextField(event)) listeners?.onPointerDown?.(event);
			}}
		>
			{children}
		</div>
	);
};
