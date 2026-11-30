// utils/pickRandomEntryId.ts
import type { EntryId } from "@animulog/shared";

/**
 * A random id from `entryIds`, other than `excludedEntryId` when there's anything else to pick,
 * so "Pick again" always shows a different entry. Null when `entryIds` is empty.
 */
export const pickRandomEntryId = (entryIds: readonly EntryId[], excludedEntryId: EntryId | null = null, random: () => number = Math.random): EntryId | null => {
	const otherEntryIds = entryIds.filter((entryId) => entryId !== excludedEntryId);
	const candidateEntryIds = otherEntryIds.length > 0 ? otherEntryIds : entryIds;
	if (candidateEntryIds.length === 0) return null;
	return candidateEntryIds[Math.floor(random() * candidateEntryIds.length)];
};
