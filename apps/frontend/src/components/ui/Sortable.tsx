// components/ui/Sortable.tsx
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { closestCenter, DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface SortableListProps<Id extends string> {
	/** The items' ids, in their current order. */
	itemIds: Id[];
	/** "grid" for items that wrap onto several rows, "vertical" for a single column. */
	layout: "grid" | "vertical";
	/** Called after a drop that changes an item's place. `newIndex` counts from 0 in `itemIds`. */
	onMove: (itemId: Id, newIndex: number) => void;
	children: ReactNode;
}

/**
 * dnd-kit stops the click that ends a drag from reaching React, but not the browser's own default action,
 * so a drop on a link would still follow it. This cancels that click. The click comes in the same task as
 * the drop, so the listener is gone again before anything else could be clicked.
 */
const cancelClickAfterDrop = () => {
	const cancelClick = (event: MouseEvent) => event.preventDefault();
	window.addEventListener("click", cancelClick, { capture: true });
	setTimeout(() => window.removeEventListener("click", cancelClick, { capture: true }), 0);
};

/**
 * Lets its `SortableItem`s be dragged into a new order. A drag starts only after the pointer moves a few
 * pixels, so clicks on an item, its buttons and its links still work, and the click that ends a drop does nothing.
 * There's no keyboard dragging: the order boxes do that job.
 */
export const SortableList = <Id extends string,>({ itemIds, layout, onMove, children }: SortableListProps<Id>) => {
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		cancelClickAfterDrop();
		if (!over || active.id === over.id) return;
		const newIndex = itemIds.indexOf(over.id as Id);
		if (newIndex !== -1) onMove(active.id as Id, newIndex);
	};

	return (
		<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} onDragCancel={cancelClickAfterDrop}>
			<SortableContext items={itemIds} strategy={layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>
				{children}
			</SortableContext>
		</DndContext>
	);
};

/** Typing in a field (e.g. an order box) or selecting its text must never start a drag. */
const startsInTextField = (event: ReactPointerEvent) => event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]") !== null;

/** One draggable item inside a `SortableList`. */
export const SortableItem = ({ itemId, children }: { itemId: string; children: ReactNode }) => {
	const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: itemId });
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
