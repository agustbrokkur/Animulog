// Changes to the library that both the single-entry routes and the bulk route make, so the two can't drift apart.
import { type Animu, type EntryId, isManualSection, type ManualSection } from "@animulog/shared";
import { removeFromOtherFranchises } from "./franchiseMembership.ts";
import { forgetRecentStatusChange } from "./statusHistory.ts";

/**
 * Deletes an entry, and everything that points at it: section and franchise lists, relations, and the
 * dismissed relations and suggestions. A franchise left with no entries is deleted, the same as when an
 * entry's franchise changes. Changes `library` in place.
 */
export const removeEntryFromLibrary = (library: Animu, deletedEntryId: EntryId): void => {
	delete library.entries[deletedEntryId];
	forgetRecentStatusChange(deletedEntryId);

	for (const section of Object.values(library.sections)) {
		if (isManualSection(section)) section.entryIds = section.entryIds.filter((memberId) => memberId !== deletedEntryId);
	}
	removeFromOtherFranchises(library, [deletedEntryId]);
	library.relations = library.relations.filter((relation) => relation.from !== deletedEntryId && relation.to !== deletedEntryId);
	library.dismissedRelations = library.dismissedRelations.filter((dismissedPair) => dismissedPair.from !== deletedEntryId && dismissedPair.to !== deletedEntryId);
	library.dismissedFranchiseSuggestions = library.dismissedFranchiseSuggestions
		.map((dismissedIds) => dismissedIds.filter((memberId) => memberId !== deletedEntryId))
		.filter((dismissedIds) => dismissedIds.length > 0);
};

/**
 * Puts an entry at the end of `targetSection` and takes it out of every other manual section. An entry
 * already in the target keeps its place. Reads the stored data, not the Unsorted fallback, so an entry that
 * only appears in Unsorted has nothing to be removed from. Changes `library` in place.
 */
export const moveEntryIntoSection = (library: Animu, entryId: EntryId, targetSection: ManualSection): void => {
	for (const section of Object.values(library.sections)) {
		if (!isManualSection(section) || section.id === targetSection.id) continue;
		section.entryIds = section.entryIds.filter((memberId) => memberId !== entryId);
	}
	if (!targetSection.entryIds.includes(entryId)) targetSection.entryIds.push(entryId);
};
