// utils/selectionRange.ts

/**
 * The ids from `fromId` to `toId` in `orderedIds`, both ends included, in list order whichever way round
 * they're given. Just `[toId]` when `fromId` isn't in the list (e.g. it was filtered out since).
 */
export const idsBetween = <Id extends string,>(orderedIds: readonly Id[], fromId: Id, toId: Id): Id[] => {
	const fromIndex = orderedIds.indexOf(fromId);
	const toIndex = orderedIds.indexOf(toId);
	if (toIndex === -1) return [];
	if (fromIndex === -1) return [toId];
	return orderedIds.slice(Math.min(fromIndex, toIndex), Math.max(fromIndex, toIndex) + 1);
};
