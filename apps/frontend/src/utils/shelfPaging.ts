// utils/shelfPaging.ts
// Which entries a shelf on the Overview shows. A shelf shows one row at a time from an order: its own order
// ("Top": best first, or a section's order) or a shuffled one ("Random"). "Next" moves on by a row in whichever
// order is showing, so in Random it shows more random picks without repeating any until all have been shown.
import type { EntryId } from "@animulog/shared";

export type ShelfMode = "top" | "random";

export interface ShelfPosition {
	mode: ShelfMode;
	/** The shuffled order, kept so "Next" walks through it. Unused in Top. */
	shuffledIds: EntryId[];
	/** Where the shown row starts in the order. */
	offset: number;
}

/** A new random order of `entryIds` (Fisher–Yates). */
export const shuffleIds = (entryIds: EntryId[], random: () => number = Math.random): EntryId[] => {
	const shuffled = [...entryIds];
	for (let index = shuffled.length - 1; index > 0; index--) {
		const swapIndex = Math.floor(random() * (index + 1));
		[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
	}
	return shuffled;
};

/**
 * The order a shelf is shown in. A shuffled order keeps up with the shelf's entries: ones that left it are dropped,
 * and new ones go at the end, so a +1 episode doesn't reshuffle the row.
 */
export const shelfOrder = (rankedIds: EntryId[], position: ShelfPosition): EntryId[] => {
	if (position.mode === "top") return rankedIds;
	const rankedIdSet = new Set(rankedIds);
	const shuffledIdSet = new Set(position.shuffledIds);
	return [...position.shuffledIds.filter((entryId) => rankedIdSet.has(entryId)), ...rankedIds.filter((entryId) => !shuffledIdSet.has(entryId))];
};

/** The row to show: `rowLength` entries from the offset, wrapping round to the start when the order runs out. */
export const shelfRow = (orderedIds: EntryId[], offset: number, rowLength: number): EntryId[] => {
	if (orderedIds.length <= rowLength) return orderedIds;
	const start = offset % orderedIds.length;
	return Array.from({ length: rowLength }, (_, rowIndex) => orderedIds[(start + rowIndex) % orderedIds.length]);
};

/** The offset after "Next": a row further on, back to the start once every entry has been shown. */
export const nextOffset = (offset: number, rowLength: number, entryCount: number): number => {
	if (entryCount <= rowLength) return 0;
	const movedOffset = offset + rowLength;
	return movedOffset >= entryCount ? 0 : movedOffset;
};
