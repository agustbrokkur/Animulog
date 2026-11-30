// utils/sectionMembership.ts
// Which entries a section holds. A manual section lists them; a smart section's are worked out from its rule.
import { type Animu, type EntryId, isManualSection, type Section, type SmartSection, type SmartSectionRule } from "@animulog/shared";
import { applyEntryFilters } from "./applyEntryFilters";
import { sortEntries } from "./sortEntries";

/** The entries that match a smart section's rule, in its sort order. */
export const smartSectionEntryIds = (rule: SmartSectionRule, library: Animu): EntryId[] =>
	sortEntries(applyEntryFilters(Object.values(library.entries), rule.filter, library.sections), rule.sort).map((entry) => entry.id);

// The sidebar, Overview and section pages all ask for the same smart sections on every render. The library
// from the query cache is replaced (never changed in place) when anything changes, so results are kept per
// library object and per section object, and a new library starts fresh.
const smartEntryIdsByLibrary = new WeakMap<Animu, WeakMap<SmartSection, EntryId[]>>();

/** A section's entries, in its order. `library` must be the one `section` came from. */
export const sectionEntryIds = (section: Section, library: Animu): EntryId[] => {
	if (isManualSection(section)) return section.entryIds;

	let entryIdsBySection = smartEntryIdsByLibrary.get(library);
	if (!entryIdsBySection) {
		entryIdsBySection = new WeakMap();
		smartEntryIdsByLibrary.set(library, entryIdsBySection);
	}
	let entryIds = entryIdsBySection.get(section);
	if (!entryIds) {
		entryIds = smartSectionEntryIds(section, library);
		entryIdsBySection.set(section, entryIds);
	}
	return entryIds;
};
