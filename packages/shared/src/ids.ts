// Ids are strings at runtime, but "branded" in TypeScript, so an entry id can't be passed where a
// section id is expected. Ids read from outside the typed data (a URL, a request body) are converted
// with the `as…Id` helpers below once they've been checked.

export type EntryId = string & { readonly __brand: "Entry" };
export type SectionId = string & { readonly __brand: "Section" };
export type FranchiseId = string & { readonly __brand: "Franchise" };

export const asEntryId = (rawId: string): EntryId => rawId as EntryId;
export const asSectionId = (rawId: string): SectionId => rawId as SectionId;
export const asFranchiseId = (rawId: string): FranchiseId => rawId as FranchiseId;

/** The fixed id of a section the app itself relies on, e.g. `sec_sys_unsorted`. */
export const systemSectionId = (slug: string): SectionId => asSectionId(`sec_sys_${slug}`);

/** Entries that aren't in any manual section show up in this section. */
export const UNSORTED_SECTION_ID = systemSectionId("unsorted");
