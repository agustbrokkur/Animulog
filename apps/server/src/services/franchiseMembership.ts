// Keeping "an entry is in at most one franchise" true when entries are added to a franchise.
import type { Animu, EntryId, FranchiseId } from "@animulog/shared";

/**
 * Takes `entryIds` out of every franchise except `keptFranchiseId`, and deletes any franchise left with no
 * entries. Changes `library.franchises` in place.
 */
export const removeFromOtherFranchises = (library: Animu, entryIds: Iterable<EntryId>, keptFranchiseId: FranchiseId | null = null): void => {
	const removedIds = new Set(entryIds);
	for (const franchise of Object.values(library.franchises)) {
		if (franchise.id === keptFranchiseId || !franchise.entryIds.some((entryId) => removedIds.has(entryId))) continue;
		franchise.entryIds = franchise.entryIds.filter((entryId) => !removedIds.has(entryId));
		if (franchise.entryIds.length === 0) delete library.franchises[franchise.id];
	}
};

/** The ids in `entryIds` that aren't entries in the library. */
export const unknownEntryIds = (library: Animu, entryIds: string[]): string[] => entryIds.filter((entryId) => !library.entries[entryId as EntryId]);
