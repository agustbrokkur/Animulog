// utils/franchiseLinks.ts
// Where an entry's franchise lives: a saved franchise's page, or the page of a suggested one (worked out from
// the relations between entries, not saved yet).
import { type Animu, type EntryId, type Franchise, franchiseDisplayOrder, type FranchiseSuggestion, franchiseSuggestions } from "@animulog/shared";

// The library from the query cache is replaced, never changed in place, so suggestions are worked out once per library
const suggestionsByLibrary = new WeakMap<Animu, FranchiseSuggestion[]>();

/** The library's franchise suggestions, worked out once per library object. */
export const cachedFranchiseSuggestions = (library: Animu): FranchiseSuggestion[] => {
	let suggestions = suggestionsByLibrary.get(library);
	if (!suggestions) {
		suggestions = franchiseSuggestions(library);
		suggestionsByLibrary.set(library, suggestions);
	}
	return suggestions;
};

/** A suggested franchise's page. Any of its entries finds it; the first in watch order is used. */
export const suggestedFranchisePath = (suggestion: FranchiseSuggestion): string => `/franchises/suggested/${suggestion.entryIds[0]}`;

/** The suggestion an entry is part of, if any. */
export const suggestionForEntry = (library: Animu, entryId: EntryId): FranchiseSuggestion | undefined =>
	cachedFranchiseSuggestions(library).find((suggestion) => suggestion.entryIds.includes(entryId));

export interface EntryFranchiseLink {
	title: string;
	path: string;
	/** True for a suggestion that isn't saved as a franchise yet. */
	suggested: boolean;
	/** The other entries, in the franchise's order. */
	otherEntryIds: EntryId[];
}

/**
 * The franchise an entry belongs to: the saved one it's in, or else the suggestion it's part of. A suggestion to add
 * the entry to a saved franchise links to that franchise. Null when it's in neither.
 */
export const franchiseLinkForEntry = (library: Animu, entryId: EntryId): EntryFranchiseLink | null => {
	const savedOrder = (franchise: Franchise) => franchiseDisplayOrder(franchise, library);
	const savedFranchise = Object.values(library.franchises).find((franchise) => franchise.entryIds.includes(entryId));
	if (savedFranchise) {
		return {
			title: savedFranchise.title,
			path: `/franchises/${savedFranchise.id}`,
			suggested: false,
			otherEntryIds: savedOrder(savedFranchise).filter((memberId) => memberId !== entryId),
		};
	}
	const suggestion = suggestionForEntry(library, entryId);
	if (!suggestion) return null;
	if (suggestion.franchiseId && library.franchises[suggestion.franchiseId]) {
		const targetFranchise = library.franchises[suggestion.franchiseId];
		return { title: targetFranchise.title, path: `/franchises/${targetFranchise.id}`, suggested: true, otherEntryIds: savedOrder(targetFranchise) };
	}
	return { title: suggestion.title, path: suggestedFranchisePath(suggestion), suggested: true, otherEntryIds: suggestion.entryIds.filter((memberId) => memberId !== entryId) };
};
