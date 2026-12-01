// hooks/useShelf.ts
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { EntryId } from "@animulog/shared";
import { nextOffset, shelfOrder, shelfRow, type ShelfMode, type ShelfPosition, shuffleIds } from "../utils/shelfPaging";

/** How many items of `itemMinWidth` fit side by side in the element, with `gap` between them. Updates as it resizes. */
const useFittingCount = (itemMinWidth: number, gap: number) => {
	const rowRef = useRef<HTMLOListElement>(null);
	const [fittingCount, setFittingCount] = useState(6);

	useLayoutEffect(() => {
		const row = rowRef.current;
		if (!row) return;
		const measure = () => setFittingCount(Math.max(1, Math.floor((row.clientWidth + gap) / (itemMinWidth + gap))));
		measure();
		const resizeObserver = new ResizeObserver(measure);
		resizeObserver.observe(row);
		return () => resizeObserver.disconnect();
	}, [itemMinWidth, gap]);

	return { rowRef, fittingCount };
};

/**
 * A shelf's row of entries and its Top / Next / Random controls. `rankedIds` is the shelf's own order (best first, or
 * a section's order). It starts in `initialMode`; Random starts with a new shuffle each time the shelf is shown.
 */
export const useShelf = (rankedIds: EntryId[], initialMode: ShelfMode, itemMinWidth: number, gap: number) => {
	const { rowRef, fittingCount } = useFittingCount(itemMinWidth, gap);
	const [position, setPosition] = useState<ShelfPosition>(() => ({ mode: initialMode, shuffledIds: initialMode === "random" ? shuffleIds(rankedIds) : [], offset: 0 }));

	const orderedIds = useMemo(() => shelfOrder(rankedIds, position), [rankedIds, position]);
	const rowIds = useMemo(() => shelfRow(orderedIds, position.offset, fittingCount), [orderedIds, position.offset, fittingCount]);

	return {
		rowRef,
		rowIds,
		rowLength: fittingCount,
		mode: position.mode,
		/** True when there's more than one row's worth, so Next and Random do something. */
		canPage: orderedIds.length > fittingCount,
		/** 1-based position of the first shown entry, for "9–16 of 120". */
		firstShown: orderedIds.length === 0 ? 0 : (position.offset % orderedIds.length) + 1,
		total: orderedIds.length,
		showTop: () => setPosition({ mode: "top", shuffledIds: [], offset: 0 }),
		showNext: () => setPosition((current) => ({ ...current, offset: nextOffset(current.offset, fittingCount, orderedIds.length) })),
		showRandom: () => setPosition({ mode: "random", shuffledIds: shuffleIds(rankedIds), offset: 0 }),
	};
};

export type Shelf = ReturnType<typeof useShelf>;
